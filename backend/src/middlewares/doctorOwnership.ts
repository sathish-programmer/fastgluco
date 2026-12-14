import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Appointment } from '../models/Appointment';
import HabitLog from '../models/HabitLog';
import LabBooking from '../models/LabBooking';
import { AuthRequest } from './authMiddleware';

/**
 * A patient is "linked" to a doctor when any of these exist:
 *  - an Appointment with that doctor,
 *  - a HabitLog (e.g. tobacco-stain review) assigned to that doctor,
 *  - a LabBooking assigned to that doctor.
 */
export const getDoctorPatientIds = async (doctorId: string): Promise<mongoose.Types.ObjectId[]> => {
  if (!mongoose.isValidObjectId(doctorId)) return [];
  const [fromAppointments, fromHabitLogs, fromLabBookings] = await Promise.all([
    Appointment.distinct('userId', { doctorId }),
    HabitLog.distinct('userId', { assignedDoctorId: doctorId }),
    LabBooking.distinct('userId', { assignedDoctorId: doctorId })
  ]);
  const seen = new Set<string>();
  const ids: mongoose.Types.ObjectId[] = [];
  for (const id of [...fromAppointments, ...fromHabitLogs, ...fromLabBookings]) {
    if (!id) continue;
    const key = String(id);
    if (seen.has(key)) continue;
    seen.add(key);
    ids.push(new mongoose.Types.ObjectId(key));
  }
  return ids;
};

export const doctorHasPatient = async (doctorId: string, patientId: string): Promise<boolean> => {
  if (!mongoose.isValidObjectId(doctorId) || !mongoose.isValidObjectId(patientId)) return false;
  const [appt, habit, lab] = await Promise.all([
    Appointment.exists({ userId: patientId, doctorId }),
    HabitLog.exists({ userId: patientId, assignedDoctorId: doctorId }),
    LabBooking.exists({ userId: patientId, assignedDoctorId: doctorId })
  ]);
  return Boolean(appt || habit || lab);
};

/**
 * Doctors may act only on their own appointments (and message only their own patients).
 * Admin roles pass through unchanged.
 */
export const requireDoctorOwnsAppointment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'Doctor') return next();
  const { appointmentId } = req.params;
  if (!mongoose.isValidObjectId(appointmentId)) return res.status(400).json({ message: 'Invalid appointment id.' });
  const owns = await Appointment.exists({ _id: appointmentId, doctorId: req.user.id });
  if (!owns) return res.status(404).json({ message: 'Appointment not found.' });
  return next();
};

export const requireDoctorOwnsPatient = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'Doctor') return next();
  const { patientId } = req.params;
  if (!mongoose.isValidObjectId(patientId)) return res.status(400).json({ message: 'Invalid patient id.' });
  try {
    if (!(await doctorHasPatient(req.user.id, patientId))) return res.status(404).json({ message: 'Patient not found.' });
  } catch (err) {
    console.error('requireDoctorOwnsPatient error:', err);
    return res.status(500).json({ message: 'Unable to verify patient access.' });
  }
  return next();
};
