import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Laboratory from '../models/Laboratory';
import LabTest from '../models/LabTest';
import LabStaff from '../models/LabStaff';
import LabBooking from '../models/LabBooking';
import BookingTimeline from '../models/BookingTimeline';
import LabReport from '../models/LabReport';
import CancerScreeningTest from '../models/CancerScreeningTest';
import { AdminUser } from '../models/AdminUser';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { EmailService } from '../services/emailService';
import { InvoiceService } from '../services/invoiceService';
import Razorpay from 'razorpay';
import { PaymentGatewayConfig } from '../models/PaymentGatewayConfig';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_12345!';

// --- Security helpers ---
const BCRYPT_HASH_RE = /^\$2[aby]\$\d{2}\$/;

const hashLabPassword = async (password: string) => bcrypt.hash(password, await bcrypt.genSalt(10));

const timingSafeStringEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare against itself to keep timing roughly constant, then fail
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

// Strip password hash from any LabStaff document/object before responding
const sanitizeLabStaff = (staff: any) => {
  if (!staff) return staff;
  const obj = typeof staff.toObject === 'function' ? staff.toObject() : { ...staff };
  delete obj.passwordHash;
  delete obj.password;
  return obj;
};

const refId = (v: any): string => (v && v._id ? String(v._id) : String(v ?? ''));

/**
 * Who may view a lab booking:
 *  - SuperAdmin / Admin: any booking
 *  - User: only their own booking
 *  - LabPartner: only bookings of their laboratory
 *  - Doctor: only bookings assigned to them
 */
const canAccessLabBooking = (user: any, booking: any): boolean => {
  if (!user || !booking) return false;
  if (user.role === 'SuperAdmin' || user.role === 'Admin') return true;
  if (user.role === 'User') return refId(booking.userId) === String(user.id);
  if (user.role === 'LabPartner') return !!user.laboratoryId && refId(booking.laboratoryId) === String(user.laboratoryId);
  if (user.role === 'Doctor') return !!booking.assignedDoctorId && refId(booking.assignedDoctorId) === String(user.id);
  return false;
};

const isLabStaffForBooking = (user: any, booking: any): boolean =>
  !!user && user.role === 'LabPartner' && !!user.laboratoryId && refId(booking?.laboratoryId) === String(user.laboratoryId);

const removeUploadedFile = (req: Request) => {
  if (req.file?.path) {
    fs.promises.unlink(req.file.path).catch(() => {});
  }
};

// --- USER FACING APIs ---

export const getCancerScreeningTests = async (req: Request, res: Response) => {
  try {
    const tests = await CancerScreeningTest.find({ isActive: true });
    res.status(200).json(tests);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tests' });
  }
};

export const getLabsForTest = async (req: Request, res: Response) => {
  try {
    const { testId } = req.params;
    const labTests = await LabTest.find({ cancerScreeningTestId: testId, isActive: true })
      .populate('laboratoryId');
    res.status(200).json(labTests);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch labs for test' });
  }
};

export const createBooking = async (req: Request, res: Response) => {
  try {
    const { laboratoryId, labTestId, collectionType, collectionAddress, preferredDate, preferredTime, specialInstructions } = req.body;
    const userId = (req as any).user?.id;

    const labTest = await LabTest.findById(labTestId);
    const lab = await Laboratory.findById(laboratoryId);
    
    if (!labTest || !lab) {
      return res.status(404).json({ error: 'Lab or Test not found' });
    }

    const testPrice = labTest.price;
    const homeCollectionFee = (collectionType === 'HOME') ? 200 : 0; // Fixed fee for demo, could be in Laboratory model
    const totalAmount = testPrice + homeCollectionFee;

    // Calculate commission
    let platformShare = 0;
    let labShare = totalAmount;
    if (lab.commissionType === 'PERCENTAGE') {
      platformShare = (totalAmount * lab.commissionValue) / 100;
      labShare = totalAmount - platformShare;
    } else {
      platformShare = lab.commissionValue;
      labShare = totalAmount - platformShare;
    }
    const newBooking = new LabBooking({
      userId,
      laboratoryId,
      labTestId,
      collectionType,
      collectionAddress,
      preferredDate,
      preferredTime,
      specialInstructions,
      testPrice,
      homeCollectionFee,
      totalAmount,
      commissionCalculated: true,
      platformShare,
      labShare,
      status: 'PENDING',
      paymentStatus: totalAmount === 0 ? 'COMPLETED' : 'PENDING'
    });

    await newBooking.save();

    const timeline = new BookingTimeline({
      bookingId: newBooking._id,
      status: 'PENDING',
      note: 'Booking initiated'
    });
    await timeline.save();

    if (totalAmount > 0) {
      const config = await PaymentGatewayConfig.findOne();
      if (config && config.enablePayments && config.razorpayKeyId && config.razorpayKeySecret) {
        const instance = new Razorpay({
          key_id: config.razorpayKeyId,
          key_secret: config.razorpayKeySecret
        });

        const orderOptions = {
          amount: Math.round(totalAmount * 100),
          currency: 'INR',
          receipt: `booking_${newBooking._id}`
        };

        const razorpayOrder = await instance.orders.create(orderOptions);

        // Persist the order id so verify-payment can bind the signature to this booking
        newBooking.razorpayOrderId = razorpayOrder.id;
        await newBooking.save();

        return res.status(201).json({ 
          message: 'Booking created', 
          bookingId: newBooking._id, 
          amount: totalAmount,
          razorpayOrderId: razorpayOrder.id,
          razorpayKeyId: config.razorpayKeyId
        });
      }
    }

    res.status(201).json({ message: 'Booking created', bookingId: newBooking._id, amount: totalAmount });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create booking' });
  }
};

export const verifyPayment = async (req: Request, res: Response) => {
  try {
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const userId = (req as any).user?.id;

    if (!bookingId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification fields' });
    }
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking id' });
    }

    const booking = await LabBooking.findById(bookingId);
    if (!booking || String(booking.userId) !== String(userId)) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const config = await PaymentGatewayConfig.findOne();
    if (!config || !config.razorpayKeySecret) {
      return res.status(500).json({ error: 'Payment gateway configuration missing' });
    }

    // Bind the order to this booking
    if (booking.razorpayOrderId) {
      if (booking.razorpayOrderId !== String(razorpay_order_id)) {
        return res.status(400).json({ error: 'Order does not match this booking' });
      }
    } else {
      // Legacy bookings created before the order id was persisted: confirm with Razorpay
      // that this order was created for this booking (receipt) and for its amount.
      try {
        const instance = new Razorpay({ key_id: config.razorpayKeyId, key_secret: config.razorpayKeySecret });
        const order: any = await instance.orders.fetch(String(razorpay_order_id));
        const expectedAmount = Math.round(booking.totalAmount * 100);
        if (!order || order.receipt !== `booking_${booking._id}` || Number(order.amount) !== expectedAmount) {
          return res.status(400).json({ error: 'Order does not match this booking' });
        }
      } catch (e) {
        return res.status(400).json({ error: 'Unable to validate payment order' });
      }
    }

    const expected = crypto
      .createHmac('sha256', config.razorpayKeySecret)
      .update(String(razorpay_order_id) + '|' + String(razorpay_payment_id))
      .digest('hex');

    if (!timingSafeStringEqual(expected, String(razorpay_signature))) {
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    // Idempotent: already paid
    if (booking.paymentStatus === 'COMPLETED') {
      return res.status(200).json({ message: 'Payment verified successfully' });
    }

    booking.razorpayOrderId = String(razorpay_order_id);
    booking.razorpayPaymentId = String(razorpay_payment_id);
    booking.paymentStatus = 'COMPLETED';
    await booking.save();

    res.status(200).json({ message: 'Payment verified successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify payment' });
  }
};

export const getUserBookings = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const bookings = await LabBooking.find({ userId })
      .populate('laboratoryId')
      .populate({
        path: 'labTestId',
        populate: {
          path: 'cancerScreeningTestId',
          select: 'name'
        }
      })
      .sort({ createdAt: -1 });
    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user bookings' });
  }
};

export const getBookingTimelines = async (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) return res.status(404).json({ error: 'Booking not found' });
    const booking = await LabBooking.findById(bookingId).select('userId laboratoryId assignedDoctorId');
    if (!booking || !canAccessLabBooking((req as any).user, booking)) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    const timelines = await BookingTimeline.find({ bookingId }).sort({ createdAt: 1 });
    res.status(200).json(timelines);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch timelines' });
  }
};

export const getBookingReport = async (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) return res.status(404).json({ error: 'Booking not found' });
    const booking = await LabBooking.findById(bookingId).select('userId laboratoryId assignedDoctorId');
    if (!booking || !canAccessLabBooking((req as any).user, booking)) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    const report = await LabReport.findOne({ bookingId });
    res.status(200).json(report);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch report' });
  }
};

// --- LAB PORTAL APIs ---
export const labLogin = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const staff = await LabStaff.findOne({ email, isActive: true });
    if (!staff || !staff.passwordHash) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    let passwordOk = false;
    if (BCRYPT_HASH_RE.test(staff.passwordHash)) {
      passwordOk = await bcrypt.compare(password, staff.passwordHash);
    } else {
      // Legacy plaintext password: compare timing-safely, then migrate to bcrypt
      passwordOk = timingSafeStringEqual(staff.passwordHash, password);
      if (passwordOk) {
        staff.passwordHash = await hashLabPassword(password);
        await staff.save();
      }
    }
    if (!passwordOk) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const token = jwt.sign(
      { id: staff._id, email: staff.email, role: 'LabPartner', laboratoryId: staff.laboratoryId },
      JWT_SECRET,
      { expiresIn: '30d' }
    );
    
    res.status(200).json({ token, ...sanitizeLabStaff(staff) });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
};

export const updateBookingStatus = async (req: Request, res: Response) => {
  try {
    const { bookingId, status, note } = req.body;

    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    const existing = await LabBooking.findById(bookingId).select('laboratoryId');
    if (!existing || !isLabStaffForBooking((req as any).user, existing)) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = await LabBooking.findByIdAndUpdate(bookingId, { status }, { new: true, runValidators: true });
    
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const timeline = new BookingTimeline({
      bookingId,
      status,
      note
    });
    await timeline.save();

    if (status === 'REPORT_READY') {
      const user = await User.findById(booking.userId);
      if (user && user.email) {
        await EmailService.sendReportReadyEmail(user.email, user.name || 'User');
      }
    }

    res.status(200).json({ message: 'Status updated successfully' });
  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({ error: 'Failed to update status' });
  }
};

export const uploadReport = async (req: Request, res: Response) => {
  try {
    const { bookingId, imageUrls, structuredData } = req.body;
    let pdfUrl = req.body.pdfUrl;

    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      removeUploadedFile(req);
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (req.file) {
      const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
      pdfUrl = `${baseUrl}/uploads/${req.file.filename}`;
    }
    
    const booking = await LabBooking.findById(bookingId);
    if (!booking || !isLabStaffForBooking((req as any).user, booking)) {
      removeUploadedFile(req);
      return res.status(404).json({ error: 'Booking not found' });
    }

    const newReport = new LabReport({
      bookingId,
      userId: booking.userId,
      laboratoryId: booking.laboratoryId,
      pdfUrl,
      imageUrls,
      structuredData
    });
    
    await newReport.save();

    // Mark as REPORT_READY
    await LabBooking.findByIdAndUpdate(bookingId, { status: 'REPORT_READY' });
    await new BookingTimeline({ bookingId, status: 'REPORT_READY', note: 'Report uploaded by lab' }).save();

    const user = await User.findById(booking.userId);
    if (user && user.email) {
      // Fire and forget email to prevent blocking the response if SMTP hangs
      EmailService.sendReportReadyEmail(user.email, user.name || 'User', pdfUrl).catch(console.error);
    }

    res.status(201).json({ message: 'Report uploaded successfully' });
  } catch (error) {
    removeUploadedFile(req);
    res.status(500).json({ error: 'Failed to upload report' });
  }
};

// --- ADMIN APIs ---
export const createLaboratory = async (req: Request, res: Response) => {
  try {
    const lab = new Laboratory(req.body);
    await lab.save();
    res.status(201).json(lab);
  } catch (error) {
    console.error('Error creating lab:', error);
    res.status(500).json({ error: 'Failed to create lab' });
  }
};

export const createLabTest = async (req: Request, res: Response) => {
  try {
    const test = new LabTest(req.body);
    await test.save();
    res.status(201).json(test);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create lab test' });
  }
};

export const createLabStaff = async (req: Request, res: Response) => {
  try {
    const { password, role, passwordHash: _ignored, ...rest } = req.body;
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    let mappedRole = 'ADMIN';
    if (role === 'Technician' || role === 'TECHNICIAN') mappedRole = 'TECHNICIAN';
    if (role === 'Collector' || role === 'COLLECTOR') mappedRole = 'COLLECTOR';

    const staff = new LabStaff({
      ...rest,
      passwordHash: await hashLabPassword(password),
      role: mappedRole
    });
    await staff.save();
    res.status(201).json(sanitizeLabStaff(staff));
  } catch (error) {
    console.error('Error creating lab staff:', error);
    res.status(500).json({ error: 'Failed to create lab staff' });
  }
};

export const getLabStaff = async (req: Request, res: Response) => {
  try {
    const { labId } = req.params;
    const staff = await LabStaff.find({ laboratoryId: labId }).select('-passwordHash');
    res.status(200).json(staff);
  } catch (error) {
    console.error('Error fetching lab staff:', error);
    res.status(500).json({ error: 'Failed to fetch lab staff' });
  }
};

export const getAllLabs = async (req: Request, res: Response) => {
  try {
    const labs = await Laboratory.find();
    res.status(200).json(labs);
  } catch (error) {
    console.error('Error fetching labs:', error);
    res.status(500).json({ error: 'Failed to fetch labs' });
  }
};

export const getLabTests = async (req: Request, res: Response) => {
  try {
    const { labId } = req.params;
    const tests = await LabTest.find({ laboratoryId: labId }).populate('cancerScreeningTestId');
    res.status(200).json(tests);
  } catch (error) {
    console.error('Error fetching lab tests:', error);
    res.status(500).json({ error: 'Failed to fetch lab tests' });
  }
};

// --- LAB ADMIN PORTAL APIs ---
export const getPortalAvailability = async (req: Request, res: Response) => {
  try {
    const laboratoryId = (req as any).user?.laboratoryId;
    const lab = await Laboratory.findById(laboratoryId);
    if (!lab) return res.status(404).json({ error: 'Lab not found', user: (req as any).user, labIdSearched: laboratoryId });
    res.status(200).json({ 
      availableSlots: lab.availableSlots, 
      isHomeCollectionAvailable: lab.isHomeCollectionAvailable,
      holidays: lab.holidays || []
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
};

export const updatePortalAvailability = async (req: Request, res: Response) => {
  try {
    const laboratoryId = (req as any).user?.laboratoryId;
    const { availableSlots, isHomeCollectionAvailable, holidays } = req.body;
    
    const updateData: any = {};
    if (availableSlots !== undefined) updateData.availableSlots = availableSlots;
    if (isHomeCollectionAvailable !== undefined) updateData.isHomeCollectionAvailable = isHomeCollectionAvailable;
    if (holidays !== undefined) updateData.holidays = holidays;

    const lab = await Laboratory.findByIdAndUpdate(
      laboratoryId,
      updateData,
      { new: true }
    );
    if (!lab) return res.status(404).json({ error: 'Lab not found' });
    res.status(200).json({ message: 'Availability updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update availability' });
  }
};

export const getPortalTests = async (req: Request, res: Response) => {
  try {
    const laboratoryId = (req as any).user?.laboratoryId;
    const tests = await LabTest.find({ laboratoryId }).populate('cancerScreeningTestId');
    res.status(200).json(tests);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch portal tests' });
  }
};

export const addPortalTest = async (req: Request, res: Response) => {
  try {
    const laboratoryId = (req as any).user?.laboratoryId;
    const test = new LabTest({ ...req.body, laboratoryId });
    await test.save();
    res.status(201).json(test);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create portal test' });
  }
};

export const getPortalStaff = async (req: Request, res: Response) => {
  try {
    const labId = (req as any).user?.laboratoryId;
    if (!labId) return res.status(400).json({ error: 'Laboratory context missing' });

    const staff = await AdminUser.find({ laboratoryId: labId }).select('-password');
    res.status(200).json(staff);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch portal staff' });
  }
};

export const getPortalBookings = async (req: Request, res: Response) => {
  try {
    const labId = (req as any).user?.laboratoryId;
    if (!labId) return res.status(400).json({ error: 'Laboratory context missing' });

    const bookings = await LabBooking.find({ laboratoryId: labId })
      .populate('userId', 'name email phone')
      .populate({
        path: 'labTestId',
        populate: {
          path: 'cancerScreeningTestId',
          select: 'name'
        }
      })
      .sort({ createdAt: -1 });

    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch portal bookings' });
  }
};

export const addPortalStaff = async (req: Request, res: Response) => {
  try {
    const laboratoryId = (req as any).user?.laboratoryId;
    const { password, role, passwordHash: _ignored, laboratoryId: _ignoredLab, ...rest } = req.body;
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    let mappedRole = 'TECHNICIAN';
    if (role === 'LabAdmin' || role === 'ADMIN') mappedRole = 'ADMIN';
    if (role === 'Collector' || role === 'COLLECTOR') mappedRole = 'COLLECTOR';

    const staff = new LabStaff({
      ...rest,
      passwordHash: await hashLabPassword(password),
      role: mappedRole,
      laboratoryId
    });
    await staff.save();
    res.status(201).json(sanitizeLabStaff(staff));
  } catch (error) {
    res.status(500).json({ error: 'Failed to create portal staff' });
  }
};

export const assignLabBookingDoctor = async (req: Request, res: Response) => {
  try {
    const adminId = (req as any).user?.id;
    const { bookingId } = req.params;
    const { laboratoryId, doctorId } = req.body;

    const booking = await LabBooking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Lab booking not found' });
    }

    if (laboratoryId !== undefined) {
      booking.laboratoryId = laboratoryId ? new mongoose.Types.ObjectId(laboratoryId) : booking.laboratoryId;
    }
    if (doctorId !== undefined) {
      booking.assignedDoctorId = doctorId ? new mongoose.Types.ObjectId(doctorId) : undefined;
    }
    await booking.save();

    res.json({ message: 'Lab booking updated successfully', booking });
  } catch (error) {
    console.error('Error updating lab booking:', error);
    res.status(500).json({ error: 'Failed to update lab booking' });
  }
};

export const downloadLabBookingInvoice = async (req: Request, res: Response) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(404).json({ error: 'Lab booking not found' });
    }
    const owner = await LabBooking.findById(bookingId).select('userId laboratoryId assignedDoctorId');
    if (!owner || !canAccessLabBooking((req as any).user, owner)) {
      return res.status(404).json({ error: 'Lab booking not found' });
    }
    const booking = await LabBooking.findById(bookingId)
      .populate('userId', 'name email mobileNumber')
      .populate('laboratoryId')
      .populate('labTestId');
      
    if (!booking) {
      return res.status(404).json({ error: 'Lab booking not found' });
    }

    const relPath = await InvoiceService.generateLabBookingInvoicePDF(booking);
    const fullPath = path.join(__dirname, '../../', relPath);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Invoice file could not be found.' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Lab-Invoice-${booking._id}.pdf"`);
    return res.sendFile(fullPath);
  } catch (error) {
    console.error('Error downloading lab invoice PDF:', error);
    return res.status(500).json({ error: 'Failed to generate invoice PDF' });
  }
};

