import { Schema, model, Document } from 'mongoose';

export interface IDeviceToken {
  token: string;
  platform: 'android' | 'ios' | 'web';
  deviceId?: string;
  updatedAt: Date;
}

export interface IUser extends Document {
  name?: string;
  email?: string;
  passwordHash?: string;
  gender?: 'Male' | 'Female' | 'Other';
  age?: number;
  height?: number; // in cm
  weight?: number; // in kg
  activityLevel?: 'Sedentary' | 'Lightly active' | 'Moderately active' | 'Very active';
  goal?: 'Lose weight' | 'Maintain weight' | 'Gain weight';
  dailyCalorieTarget?: number;
  fcmToken?: string;
  fcmTokens?: IDeviceToken[];
  spikeThreshold: number; // default: 90 mg/dL
  currency?: 'INR' | 'USD';
  lastGlucoseAlertSentAt?: Date;
  lastLoginAlertSentAt?: Date;
  mobile?: string;
  mobileNumber: string;
  isPhoneVerified: boolean;
  libreEmail?: string;
  librePassword?: string;
  libreRegion?: string;
  libreActive?: boolean;
  libreLastSyncAt?: Date;
  isBlocked: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletionScheduledFor?: Date | null;
  deletionReason?: string;
  cancerJourney?: 'PREVENTION' | 'TREATMENT' | 'SECONDARY_PREVENTION' | 'AGEING' | 'PCOD' | 'DIABETES' | 'HYPERTENSION' | 'PARKINSON' | 'CARDIAC';
  cancerDisclaimerAccepted?: boolean;
  cancerDisclaimerAcceptedAt?: Date;
  termsAccepted?: boolean;
  termsAcceptedAt?: Date;
  acceptedTermsVersion?: string;
  pendingProfileEdits?: any;
  addressLine1?: string;
  addressCity?: string;
  addressState?: string;
  addressPinCode?: string;
  notificationPreferences?: any;
  checkinReminderTime?: string;
  lastCheckinReminderSentAt?: Date;
  dailyMotivationTime?: string;
  dailyMotivationEnabled?: boolean;
  habitsReminderTime?: string;
  biomarkersReminderTime?: string;
  reportUploadReminderTime?: string;
  lastDailyMotivationSentAt?: Date;
  lastDailyMotivationViewedAt?: Date;
  dailyMotivationDayOffset?: number;
  dailyMotivationStartDate?: Date;
  language?: 'en' | 'ta' | 'kn' | 'hi' | 'te';
  lastActiveAt?: Date;
  lastPlatform?: 'android' | 'ios' | 'web';
  lastAppVersion?: string;
  lastBuildNumber?: string;
  lastOsVersion?: string;
  lastDeviceModel?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, trim: true },
    email: { type: String, unique: true, sparse: true, index: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    mobileNumber: { type: String, required: true, unique: true, index: true, trim: true },
    isPhoneVerified: { type: Boolean, default: false },
    gender: { type: String, enum: ['Male', 'Female', 'Other'] },
    age: { type: Number },
    height: { type: Number },
    weight: { type: Number },
    activityLevel: { 
      type: String, 
      enum: ['Sedentary', 'Lightly active', 'Moderately active', 'Very active'] 
    },
    goal: { 
      type: String, 
      enum: ['Lose weight', 'Maintain weight', 'Gain weight'] 
    },
    dailyCalorieTarget: { type: Number },
    fcmToken: { type: String },
    fcmTokens: [{
      token: { type: String, required: true },
      platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
      deviceId: { type: String },
      updatedAt: { type: Date, default: Date.now }
    }],
    spikeThreshold: { type: Number, default: 90 },
    currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
    lastGlucoseAlertSentAt: { type: Date },
    lastLoginAlertSentAt: { type: Date },
    mobile: { type: String, unique: true, sparse: true, trim: true },
    libreEmail: { type: String, trim: true },
    librePassword: { type: String },
    libreRegion: { type: String, default: 'ap' },
    libreActive: { type: Boolean, default: false },
    libreLastSyncAt: { type: Date },
    isBlocked: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletionScheduledFor: { type: Date, default: null },
    deletionReason: { type: String, default: '' },
    cancerJourney: { 
      type: String, 
      enum: ['PREVENTION', 'TREATMENT', 'SECONDARY_PREVENTION', 'AGEING', 'PCOD', 'DIABETES', 'HYPERTENSION', 'PARKINSON', 'CARDIAC'], 
      default: 'PREVENTION' 
    },
    cancerDisclaimerAccepted: { type: Boolean, default: false },
    cancerDisclaimerAcceptedAt: { type: Date },
    termsAccepted: { type: Boolean, default: false },
    termsAcceptedAt: { type: Date, default: null },
    acceptedTermsVersion: { type: String, default: null },
    pendingProfileEdits: { type: Schema.Types.Mixed, default: null },
    addressLine1: { type: String, default: '' },
    addressCity: { type: String, default: '' },
    addressState: { type: String, default: '' },
    addressPinCode: { type: String, default: '' },
    notificationPreferences: { type: Object, default: {} },
    checkinReminderTime: { type: String, default: '20:00' },
    lastCheckinReminderSentAt: { type: Date },
    dailyMotivationTime: { type: String, default: '08:00' },
    dailyMotivationEnabled: { type: Boolean, default: true },
    habitsReminderTime: { type: String, default: '07:30' },
    biomarkersReminderTime: { type: String, default: '14:00' },
    reportUploadReminderTime: { type: String, default: '10:00' },
    lastDailyMotivationSentAt: { type: Date },
    lastDailyMotivationViewedAt: { type: Date },
    dailyMotivationDayOffset: { type: Number, default: 0 },
    dailyMotivationStartDate: { type: Date },
    language: { type: String, enum: ['en', 'ta', 'kn', 'hi', 'te'], default: 'en' },
    lastActiveAt: { type: Date, index: true },
    lastPlatform: { type: String, enum: ['android', 'ios', 'web'] },
    lastAppVersion: { type: String },
    lastBuildNumber: { type: String },
    lastOsVersion: { type: String },
    lastDeviceModel: { type: String }
  },
  {
    timestamps: true
  }
);

// Background LibreLinkUp sync: User.find({ libreActive: true, isDeleted: false, ... })
userSchema.index({ libreActive: 1, isDeleted: 1 });

// Query middleware to filter out soft deleted records unless includeDeleted is explicitly passed
userSchema.pre('find', function () {
  const opts = this.getOptions();
  if (!opts || !opts.includeDeleted) {
    this.where({ isDeleted: false });
  }
});
userSchema.pre('findOne', function () {
  const opts = this.getOptions();
  if (!opts || !opts.includeDeleted) {
    this.where({ isDeleted: false });
  }
});

// Never send the (encrypted) LibreLinkUp password to any client; expose only whether one is saved
const hideLibrePassword = (_doc: any, ret: any) => {
  if (ret && Object.prototype.hasOwnProperty.call(ret, 'librePassword')) {
    ret.hasLibrePassword = Boolean(ret.librePassword);
    delete ret.librePassword;
  }
  return ret;
};
userSchema.set('toJSON', { transform: hideLibrePassword });

export const User = model<IUser>('User', userSchema);
