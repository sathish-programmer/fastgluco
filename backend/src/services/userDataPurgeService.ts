import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { StorageService, UPLOADS_ROOT, sanitizeKey } from './storageService';

/**
 * Permanent erasure of a user's personal and health data (DPDP Act / privacy policy section 5).
 *
 * Erased: the account, health and lifestyle logs, reports and their files, Ask Mito questions,
 * notifications, support tickets, feedback, telemetry and email copies.
 *
 * Kept, because the law requires them (tax/accounting and medical-practice records):
 * payment transactions, invoices, subscriptions, AutoPay audit logs, shop orders, appointments and
 * lab bookings. These keep only the user id, which no longer resolves to a person once the account is gone.
 */

// Collections erased entirely for the user: [model name, field holding the user id]
const ERASE: Array<[string, string]> = [
  ['FoodLog', 'userId'],
  ['GlucoseReading', 'userId'],
  ['CGMReport', 'userId'],
  ['LabReport', 'userId'],
  ['HabitLog', 'userId'],
  ['ActivityLog', 'userId'],
  ['AskMitoQuery', 'userId'],
  ['CoachingSession', 'userId'],
  ['ConsultationRecommendation', 'userId'],
  ['DoctorRecommendation', 'patientId'],
  ['Notification', 'userId'],
  ['SupportTicket', 'userId'],
  ['UserFeedback', 'userId'],
  ['ProductReview', 'userId'],
  ['AppTelemetrySession', 'userId'],
  ['SentEmailLog', 'userId']
];

// Fields that may reference uploaded files, per collection
const FILE_FIELDS: Record<string, string[]> = {
  CGMReport: ['fileUrl'],
  LabReport: ['imageUrls', 'fileUrl'],
  FoodLog: ['imageUrl'],
  AskMitoQuery: ['patientImageUrl']
};

const loadModel = async (name: string): Promise<mongoose.Model<any> | null> => {
  if (mongoose.models[name]) return mongoose.models[name];
  try {
    await import(`../models/${name}`);
  } catch {
    return null;
  }
  return mongoose.models[name] || null;
};

/** Upload key from a stored URL such as "/uploads/report-123.pdf" or "https://.../uploads/x.jpg?sig=..". */
const uploadKeyFromUrl = (value: unknown): string | null => {
  if (typeof value !== 'string' || !value) return null;
  if (value.startsWith('data:')) return null; // inline base64, removed with the document
  const idx = value.indexOf('/uploads/');
  if (idx === -1) return null;
  const raw = value.slice(idx + '/uploads/'.length).split(/[?#]/)[0];
  try {
    return sanitizeKey(decodeURIComponent(raw));
  } catch {
    return null;
  }
};

/** Collect upload keys from every string nested anywhere in a value (HabitLog.value is free-form). */
const collectUploadKeysDeep = (value: unknown, out: Set<string>, depth = 0): void => {
  if (depth > 6 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    const key = uploadKeyFromUrl(value);
    if (key) out.add(key);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach(v => collectUploadKeysDeep(v, out, depth + 1));
    return;
  }
  if (typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) collectUploadKeysDeep(v, out, depth + 1);
  }
};

/** Phone variants as OTP / telemetry rows may store them (as stored, digits only, +digits). */
const phoneVariants = (phone: unknown): { exact: string[] } => {
  if (typeof phone !== 'string' || !phone.trim()) return { exact: [] };
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  const exact = Array.from(new Set([trimmed, digits, digits ? `+${digits}` : ''].filter(Boolean)));
  return { exact };
};

const deleteUploadedFile = async (key: string): Promise<void> => {
  const localPath = path.join(UPLOADS_ROOT, key);
  if (localPath.startsWith(UPLOADS_ROOT + path.sep)) {
    await fs.promises.unlink(localPath).catch(() => {});
  }
  if (StorageService.isEnabled()) {
    await StorageService.deleteObject(key).catch((err: any) =>
      console.error(`[Purge] R2 delete failed for ${key}:`, err?.message || err)
    );
  }
};

export class UserDataPurgeService {
  /** Erase one user's personal data. Safe to run more than once. */
  static async purgeUser(userId: string | mongoose.Types.ObjectId): Promise<{ deleted: Record<string, number>; files: number }> {
    const id = new mongoose.Types.ObjectId(String(userId));
    const deleted: Record<string, number> = {};
    const fileKeys = new Set<string>();

    // Identity needed to erase OTP records / OTP telemetry (keyed by phone/email, not user id)
    const userDoc: any = await User.findOne({ _id: id })
      .setOptions({ includeDeleted: true })
      .select('email mobileNumber mobile')
      .lean();

    // HabitLog.value is free-form (e.g. TobaccoStainTracker stores value.imageUrl = '/uploads/<file>')
    const HabitLogModel = await loadModel('HabitLog');
    if (HabitLogModel) {
      const habitDocs = await HabitLogModel.find({ userId: id }).select('value').lean();
      for (const doc of habitDocs as any[]) collectUploadKeysDeep(doc.value, fileKeys);
    }

    for (const [modelName, field] of ERASE) {
      const Model = await loadModel(modelName);
      if (!Model) continue;

      const fileFields = FILE_FIELDS[modelName];
      if (fileFields) {
        const docs = await Model.find({ [field]: id }).select(fileFields.join(' ')).lean();
        for (const doc of docs as any[]) {
          for (const f of fileFields) {
            const values = Array.isArray(doc[f]) ? doc[f] : [doc[f]];
            values.forEach((v: unknown) => {
              const key = uploadKeyFromUrl(v);
              if (key) fileKeys.add(key);
            });
          }
        }
      }

      const res = await Model.deleteMany({ [field]: id });
      deleted[modelName] = res.deletedCount || 0;
    }

    for (const key of fileKeys) await deleteUploadedFile(key);

    // OTP records and OTP telemetry for the user's phone / email
    if (userDoc) {
      const email = typeof userDoc.email === 'string' ? userDoc.email.trim().toLowerCase() : '';
      const phones = [phoneVariants(userDoc.mobileNumber), phoneVariants(userDoc.mobile)];
      const exactPhones = Array.from(new Set(phones.flatMap(p => p.exact)));

      const buildOr = (phoneField: string, emailField: string): any[] => {
        const or: any[] = [];
        if (exactPhones.length) or.push({ [phoneField]: { $in: exactPhones } });
        if (email) or.push({ [emailField]: email });
        return or;
      };

      const OtpModel = await loadModel('Otp');
      if (OtpModel) {
        const or = buildOr('mobileNumber', 'email');
        if (or.length) deleted.Otp = (await OtpModel.deleteMany({ $or: or })).deletedCount || 0;
      }
      const TelemetryModel = await loadModel('AppOtpTelemetry');
      if (TelemetryModel) {
        const or = buildOr('phoneNumber', 'email');
        if (or.length) deleted.AppOtpTelemetry = (await TelemetryModel.deleteMany({ $or: or })).deletedCount || 0;
      }
    }

    const userRes = await User.deleteOne({ _id: id });
    deleted.User = userRes.deletedCount || 0;
    return { deleted, files: fileKeys.size };
  }

  /** Erase every account whose 30-day recovery period has ended. */
  static async purgeDueAccounts(limit = 50): Promise<number> {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const due = await User.find({
      isDeleted: true,
      $or: [
        { deletionScheduledFor: { $lte: new Date() } },
        { deletionScheduledFor: null, deletedAt: { $lte: cutoff } }
      ]
    })
      .setOptions({ includeDeleted: true })
      .select('_id')
      .limit(limit)
      .lean();

    let purged = 0;
    for (const u of due as any[]) {
      try {
        const { deleted, files } = await UserDataPurgeService.purgeUser(u._id);
        purged++;
        const total = Object.values(deleted).reduce((a, b) => a + b, 0);
        console.log(`[Purge] Erased account ${u._id}: ${total} records, ${files} files.`);
      } catch (err: any) {
        console.error(`[Purge] Failed to erase account ${u._id}:`, err?.message || err);
      }
    }
    return purged;
  }
}
