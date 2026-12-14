import { Schema, model, Document } from 'mongoose';

export interface IVersionRule {
  latestReleasedVersion: string;
  latestBuildNumber: string;
  minSupportedVersion: string;
  recommendedVersion: string;
  forceUpdate: boolean;
  updateUrl: string;
  releaseNotes?: string;
  lastReleaseDate?: Date;
}

export interface IAppHealthConfig extends Document {
  // Google Play Console / Reporting API credentials
  googlePackageName: string;
  googleServiceAccountEmail?: string;
  googlePrivateKey?: string; // Stored securely on backend
  googleKeyFileUploaded: boolean;
  googleReportingEnabled: boolean;
  googleStatus: 'NOT_CONFIGURED' | 'CONFIGURED' | 'AUTHENTICATED' | 'ERROR';
  googleLastSyncAt?: Date;
  googleLastError?: string;

  // Apple App Store Connect API credentials
  appleBundleId: string;
  appleAppId?: string; // Numerical App ID
  appleIssuerId?: string; // UUID from Apple API Keys
  appleKeyId?: string; // 10-char Key ID
  applePrivateKey?: string; // .p8 private key content
  appleReportingEnabled: boolean;
  appleStatus: 'NOT_CONFIGURED' | 'CONFIGURED' | 'AUTHENTICATED' | 'ERROR';
  appleLastSyncAt?: Date;
  appleLastError?: string;

  // Platform Version Rules
  androidVersionRules: IVersionRule;
  iosVersionRules: IVersionRule;

  // Synchronization settings
  syncIntervalHours: number;
  autoSyncEnabled: boolean;
  telemetryRetentionDays: number;

  updatedBy?: Schema.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const versionRuleSchema = new Schema<IVersionRule>(
  {
    latestReleasedVersion: { type: String, default: '5.28.0' },
    latestBuildNumber: { type: String, default: '92' },
    minSupportedVersion: { type: String, default: '5.20.0' },
    recommendedVersion: { type: String, default: '5.28.0' },
    forceUpdate: { type: Boolean, default: false },
    updateUrl: { type: String, default: 'https://play.google.com/store/apps/details?id=com.mitoreboot.app' },
    releaseNotes: { type: String, default: 'Gentle reminder alerts, customizable check-in timings, habit notification enhancements, and performance optimizations.' },
    lastReleaseDate: { type: Date, default: Date.now }
  },
  { _id: false }
);

const appHealthConfigSchema = new Schema<IAppHealthConfig>(
  {
    // Google Play Reporting
    googlePackageName: { type: String, default: 'com.mitoreboot.app' },
    googleServiceAccountEmail: { type: String, default: '' },
    googlePrivateKey: { type: String, default: '' },
    googleKeyFileUploaded: { type: Boolean, default: false },
    googleReportingEnabled: { type: Boolean, default: false },
    googleStatus: {
      type: String,
      enum: ['NOT_CONFIGURED', 'CONFIGURED', 'AUTHENTICATED', 'ERROR'],
      default: 'NOT_CONFIGURED'
    },
    googleLastSyncAt: { type: Date, default: null },
    googleLastError: { type: String, default: '' },

    // Apple App Store Connect
    appleBundleId: { type: String, default: 'com.mitoreboot.app' },
    appleAppId: { type: String, default: '' },
    appleIssuerId: { type: String, default: '' },
    appleKeyId: { type: String, default: '' },
    applePrivateKey: { type: String, default: '' },
    appleReportingEnabled: { type: Boolean, default: false },
    appleStatus: {
      type: String,
      enum: ['NOT_CONFIGURED', 'CONFIGURED', 'AUTHENTICATED', 'ERROR'],
      default: 'NOT_CONFIGURED'
    },
    appleLastSyncAt: { type: Date, default: null },
    appleLastError: { type: String, default: '' },

    // Version Rules
    androidVersionRules: {
      type: versionRuleSchema,
      default: () => ({
        latestReleasedVersion: '6.4.4',
        latestBuildNumber: '136',
        minSupportedVersion: '5.20.0',
        recommendedVersion: '6.4.4',
        forceUpdate: false,
        updateUrl: 'https://play.google.com/store/apps/details?id=com.mitoreboot.app',
        releaseNotes: 'Refreshed Shop, Profile, Reports & Booking UI, slimmer header, reliable hardware back navigation, instant appointment slot release on cancelled payments, continuous AI voice speed switching, and security upgrades.'
      })
    },
    iosVersionRules: {
      type: versionRuleSchema,
      default: () => ({
        latestReleasedVersion: '6.4.4',
        latestBuildNumber: '136',
        minSupportedVersion: '5.20.0',
        recommendedVersion: '6.4.4',
        forceUpdate: false,
        updateUrl: 'https://apps.apple.com/app/mitoreboot/id6783705985',
        releaseNotes: 'Refreshed Shop, Profile, Reports & Booking UI, slimmer header for compact iPhones, smoother back navigation, instant appointment slot release on cancelled payments, continuous AI voice playback, and security upgrades.'
      })
    },

    // Sync settings
    syncIntervalHours: { type: Number, default: 6 },
    autoSyncEnabled: { type: Boolean, default: true },
    telemetryRetentionDays: { type: Number, default: 90 },

    updatedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' }
  },
  {
    timestamps: true
  }
);

export const AppHealthConfig = model<IAppHealthConfig>('AppHealthConfig', appHealthConfigSchema);
