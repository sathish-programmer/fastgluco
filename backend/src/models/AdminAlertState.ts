import { Schema, model, Document, Types } from 'mongoose';

/**
 * Per-admin read marker for the admin console's alerts bell.
 * Anything created after `lastSeenAt` counts as unread for that admin.
 */
export interface IAdminAlertState extends Document {
  adminId: Types.ObjectId;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const adminAlertStateSchema = new Schema<IAdminAlertState>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'AdminUser', required: true, unique: true, index: true },
    lastSeenAt: { type: Date, default: () => new Date(0) },
  },
  { timestamps: true }
);

export const AdminAlertState = model<IAdminAlertState>('AdminAlertState', adminAlertStateSchema);
