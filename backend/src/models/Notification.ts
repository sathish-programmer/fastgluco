import { Schema, model, Document } from 'mongoose';

export type NotificationType = 
  | 'General'
  | 'SpikeAlert'
  | 'LogReminder'
  | 'ReportProcessed'
  | 'SubscriptionActivated'
  | 'SubscriptionExpired'
  | 'RefundProcessed'
  | 'AppointmentBooked'
  | 'AppointmentConfirmed'
  | 'AppointmentRescheduled'
  | 'AppointmentCancelled'
  | 'AppointmentReminder'
  | 'OrderPlaced'
  | 'OrderPaid'
  | 'OrderProcessing'
  | 'OrderShipped'
  | 'OrderDelivered'
  | 'OrderCancelled'
  | 'DoctorConsultation'
  | 'DailyMotivation';

export interface INotificationMetadata {
  appointmentId?: string;
  orderId?: string;
  route?: string;
  status?: string;
  [key: string]: any;
}

export interface INotification extends Document {
  userId?: Schema.Types.ObjectId; // Reference to specific user, or null/undefined for broadcast to all users
  title: string;
  body: string;
  type: NotificationType;
  metadata?: INotificationMetadata;
  isRead: boolean;
  scheduledFor?: Date;
  sentAt?: Date;
  isSent: boolean;
  isDeleted: boolean;
  /** Broadcasts only: users who have read / dismissed this broadcast */
  readBy?: Schema.Types.ObjectId[];
  dismissedBy?: Schema.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    type: { 
      type: String, 
      enum: [
        'General', 'SpikeAlert', 'LogReminder', 'ReportProcessed', 
        'SubscriptionActivated', 'SubscriptionExpired', 'RefundProcessed',
        'AppointmentBooked', 'AppointmentConfirmed', 'AppointmentRescheduled', 
        'AppointmentCancelled', 'AppointmentReminder',
        'OrderPlaced', 'OrderPaid', 'OrderProcessing', 'OrderShipped', 
        'OrderDelivered', 'OrderCancelled', 'DoctorConsultation', 'DailyMotivation'
      ], 
      required: true 
    },
    metadata: { type: Schema.Types.Mixed },
    isRead: { type: Boolean, default: false },
    scheduledFor: { type: Date },
    sentAt: { type: Date },
    isSent: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    readBy: { type: [Schema.Types.ObjectId], default: undefined, select: false },
    dismissedBy: { type: [Schema.Types.ObjectId], default: undefined, select: false }
  },
  {
    timestamps: true
  }
);

// High speed indexes for user notification bell & scheduled pushes
notificationSchema.index({ userId: 1, createdAt: -1, isRead: 1 });
notificationSchema.index({ isSent: 1, scheduledFor: 1 });
// TTL: auto-delete notifications 180 days after creation
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

notificationSchema.pre('find', function () {
  this.where({ isDeleted: false });
});
notificationSchema.pre('findOne', function () {
  this.where({ isDeleted: false });
});

export const Notification = model<INotification>('Notification', notificationSchema);
