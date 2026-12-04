import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { labLoginLimiter } from '../middlewares/rateLimiters';
import path from 'path';
import fs from 'fs';
import { authenticateToken, requireRole } from '../middlewares/authMiddleware';
import { storeUpload } from '../middlewares/storeUpload';
import {
  getCancerScreeningTests,
  getLabsForTest,
  createBooking,
  getUserBookings,
  getBookingTimelines,
  getBookingReport,
  labLogin,
  updateBookingStatus,
  uploadReport,
  createLaboratory,
  createLabTest,
  createLabStaff,
  getLabStaff,
  getAllLabs,
  getLabTests,
  getPortalAvailability,
  updatePortalAvailability,
  getPortalTests,
  addPortalTest,
  getPortalStaff,
  addPortalStaff,
  getPortalBookings,
  verifyPayment,
  downloadLabBookingInvoice
} from '../controllers/labController';

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Whitelisted report file types: mimetype -> extension used on disk
const ALLOWED_REPORT_TYPES: Record<string, { ext: string; exts: string[] }> = {
  'application/pdf': { ext: '.pdf', exts: ['.pdf'] },
  'image/jpeg': { ext: '.jpg', exts: ['.jpg', '.jpeg'] },
  'image/jpg': { ext: '.jpg', exts: ['.jpg', '.jpeg'] },
  'image/png': { ext: '.png', exts: ['.png'] },
  'image/webp': { ext: '.webp', exts: ['.webp'] }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    // Extension derived from the whitelisted mimetype, never from the raw original name
    const ext = ALLOWED_REPORT_TYPES[(file.mimetype || '').toLowerCase()]?.ext || '.bin';
    cb(null, 'reportFile-' + uniqueSuffix + ext);
  }
});

const uploadReportFile = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 1 }, // 15MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ALLOWED_REPORT_TYPES[(file.mimetype || '').toLowerCase()];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!allowed || !allowed.exts.includes(ext)) {
      return cb(new Error('Only PDF, JPG, PNG or WEBP report files are allowed.'));
    }
    cb(null, true);
  }
});

const handleReportUpload = (req: Request, res: Response, next: NextFunction) => {
  uploadReportFile.single('reportFile')(req, res, (err: any) => {
    if (err) {
      const message = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
        ? 'Report file exceeds the 15MB limit.'
        : (err.message || 'Invalid report file.');
      return res.status(400).json({ error: message });
    }
    next();
  });
};

const router = Router();

// --- USER FACING ---
// Get all cancer screening tests
router.get('/tests', getCancerScreeningTests);

// Get all labs that offer a specific test
router.get('/tests/:testId/labs', getLabsForTest);

// Create a new booking
router.post('/booking', authenticateToken, createBooking);
router.post('/booking/verify-payment', authenticateToken, verifyPayment);

// Get user's bookings
router.get('/booking/history', authenticateToken, getUserBookings);

// Get timeline for a specific booking
router.get('/booking/:bookingId/timeline', authenticateToken, getBookingTimelines);

// Get report for a specific booking
router.get('/booking/:bookingId/report', authenticateToken, getBookingReport);

// Download invoice PDF for booking
router.get('/booking/:bookingId/invoice', authenticateToken, downloadLabBookingInvoice);


// --- LAB PORTAL FACING ---
// Brute-force protection for lab staff logins
router.post('/auth/login', labLoginLimiter, labLogin);
router.put('/portal/booking/status', authenticateToken, requireRole(['LabPartner']), updateBookingStatus);
// Auth runs before multer so unauthenticated requests never write to disk
router.post('/portal/booking/report', authenticateToken, requireRole(['LabPartner']), handleReportUpload, storeUpload, uploadReport);

router.get('/portal/availability', authenticateToken, requireRole(['LabPartner']), getPortalAvailability);
router.put('/portal/availability', authenticateToken, requireRole(['LabPartner']), updatePortalAvailability);
router.get('/portal/tests', authenticateToken, requireRole(['LabPartner']), getPortalTests);
router.post('/portal/tests', authenticateToken, requireRole(['LabPartner']), addPortalTest);
router.get('/portal/staff', authenticateToken, requireRole(['LabPartner']), getPortalStaff);
router.post('/portal/staff', authenticateToken, requireRole(['LabPartner']), addPortalStaff);
router.get('/portal/bookings', authenticateToken, requireRole(['LabPartner']), getPortalBookings);


// --- ADMIN FACING ---
router.post('/admin/labs', authenticateToken, requireRole(['SuperAdmin', 'Admin']), createLaboratory);
router.get('/admin/labs', authenticateToken, requireRole(['SuperAdmin', 'Admin']), getAllLabs);
router.post('/admin/lab-tests', authenticateToken, requireRole(['SuperAdmin', 'Admin']), createLabTest);
router.get('/admin/labs/:labId/tests', authenticateToken, requireRole(['SuperAdmin', 'Admin']), getLabTests);
router.post('/admin/lab-staff', authenticateToken, requireRole(['SuperAdmin', 'Admin']), createLabStaff);
router.get('/admin/labs/:labId/staff', authenticateToken, requireRole(['SuperAdmin', 'Admin']), getLabStaff);

export default router;
