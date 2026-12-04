import { Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import { User } from '../models/User';
import { AuthController } from './authController';
import { LibreSyncService } from '../services/libreSyncService';
import { EmailService } from '../services/emailService';

export class ProfileController {
  /**
   * Get Profile Details
   */
  public static async getProfile(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const user = await User.findById(userId).select('-passwordHash');

      if (!user) {
        return res.status(404).json({ message: 'User profile not found.' });
      }

      return res.status(200).json(user);
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error fetching profile.' });
    }
  }

  /**
   * Update Profile Details and Recalculate Calorie Target
   */
  public static async updateProfile(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { 
        name, email, mobile, mobileNumber, gender, age, height, weight, activityLevel, goal, fcmToken, spikeThreshold, currency,
        libreEmail, librePassword, libreRegion, libreActive,
        cancerJourney, cancerDisclaimerAccepted, cancerDisclaimerAcceptedAt,
        addressLine1, addressCity, addressState, addressPinCode,
        notificationPreferences, checkinReminderTime,
        dailyMotivationTime, dailyMotivationEnabled,
        habitsReminderTime, biomarkersReminderTime, reportUploadReminderTime
      } = req.body;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: 'User profile not found.' });
      }

      // Update fields if provided
      if (name !== undefined) user.name = name;
      if (email !== undefined) {
        const cleanEmail = String(email || '').toLowerCase().trim();
        if (cleanEmail && cleanEmail !== (user.email || '').toLowerCase().trim()) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({ message: 'Invalid email address.' });
          }
          const emailOwner = await User.findOne({ email: cleanEmail, _id: { $ne: userId } }).setOptions({ includeDeleted: true });
          if (emailOwner) {
            return res.status(409).json({ message: 'This email address is already registered to another account.' });
          }
        }
        user.email = cleanEmail;
      }
      if (mobile !== undefined) user.mobile = mobile;
      if (mobileNumber !== undefined) {
        const cleanPhone = mobileNumber.replace(/[\s\-\(\)]/g, '');
        if (!/^\+[1-9]\d{1,14}$/.test(cleanPhone)) {
          return res.status(400).json({ message: 'Invalid mobile number format. Must be E.164 (e.g., +919876543210).' });
        }
        
        const existing = await User.findOne({ mobileNumber: cleanPhone, _id: { $ne: userId } });
        if (existing) {
          return res.status(409).json({ message: 'This mobile number is already registered to another account.' });
        }
        user.mobileNumber = cleanPhone;
      }
      if (gender !== undefined) user.gender = gender;
      if (age !== undefined) user.age = age;
      if (height !== undefined) user.height = height;
      if (weight !== undefined) user.weight = weight;
      if (activityLevel !== undefined) user.activityLevel = activityLevel;
      if (goal !== undefined) user.goal = goal;
      if (fcmToken !== undefined) user.fcmToken = fcmToken;
      if (spikeThreshold !== undefined) user.spikeThreshold = spikeThreshold;
      if (currency !== undefined) user.currency = 'INR';

      if (cancerJourney !== undefined) {
        if ((cancerJourney === 'TREATMENT' || cancerJourney === 'SECONDARY_PREVENTION') && !cancerDisclaimerAccepted && !user.cancerDisclaimerAccepted) {
          return res.status(400).json({ message: 'You must accept the medical disclaimer to select this cancer care journey.' });
        }
        user.cancerJourney = cancerJourney;
      }
      if (cancerDisclaimerAccepted !== undefined) user.cancerDisclaimerAccepted = cancerDisclaimerAccepted;
      if (cancerDisclaimerAcceptedAt !== undefined) user.cancerDisclaimerAcceptedAt = cancerDisclaimerAcceptedAt ? new Date(cancerDisclaimerAcceptedAt) : undefined;

      if (addressLine1 !== undefined) user.addressLine1 = addressLine1;
      if (addressCity !== undefined) user.addressCity = addressCity;
      if (addressState !== undefined) user.addressState = addressState;
      if (checkinReminderTime !== undefined) user.checkinReminderTime = checkinReminderTime;
      if (dailyMotivationTime !== undefined) user.dailyMotivationTime = dailyMotivationTime;
      if (dailyMotivationEnabled !== undefined) user.dailyMotivationEnabled = dailyMotivationEnabled;
      if (habitsReminderTime !== undefined) (user as any).habitsReminderTime = habitsReminderTime;
      if (biomarkersReminderTime !== undefined) (user as any).biomarkersReminderTime = biomarkersReminderTime;
      if (reportUploadReminderTime !== undefined) (user as any).reportUploadReminderTime = reportUploadReminderTime;

      if (notificationPreferences !== undefined) {
        user.notificationPreferences = notificationPreferences;
        if (notificationPreferences.checkinReminderTime) {
          user.checkinReminderTime = notificationPreferences.checkinReminderTime;
        }
        if (notificationPreferences.dailyMotivationTime) {
          user.dailyMotivationTime = notificationPreferences.dailyMotivationTime;
        }
        if (notificationPreferences.dailyMotivationEnabled !== undefined) {
          user.dailyMotivationEnabled = notificationPreferences.dailyMotivationEnabled;
        }
        user.markModified('notificationPreferences');
      }

      if (libreEmail !== undefined) user.libreEmail = libreEmail;
      if (librePassword !== undefined) user.librePassword = librePassword;
      if (libreRegion !== undefined) user.libreRegion = libreRegion;
      if (libreActive !== undefined) user.libreActive = libreActive;

      // If active and credentials changed, verify them
      if (user.libreActive && user.libreEmail && user.librePassword) {
        const isValid = await LibreSyncService.verifyCredentials(
          user.libreEmail,
          user.librePassword,
          user.libreRegion || 'ap'
        );
        if (!isValid) {
          return res.status(400).json({ message: 'Failed to authenticate with LibreLinkUp. Please check your email, password, and region settings.' });
        }
      }

      // Recalculate caloric targets if demographics are set
      if (user.age && user.height && user.weight && user.activityLevel && user.goal) {
        user.dailyCalorieTarget = AuthController.calculateTDEE(
          user.gender || 'Male',
          user.age,
          user.height,
          user.weight,
          user.activityLevel,
          user.goal
        );
      }

      await user.save();

      // Trigger immediate sync in background if active
      if (user.libreActive) {
        LibreSyncService.syncUserReadings(user).catch(err => {
          console.error('Initial background sync on profile update failed:', err);
        });
      }

      const updatedUser = await User.findById(userId).select('-passwordHash');

      return res.status(200).json({
        message: 'Profile updated successfully.',
        user: updatedUser
      });
    } catch (error: any) {
      if (error.code === 11000 && error.keyPattern && error.keyPattern.email) {
        return res.status(400).json({ message: 'This email address is already in use by another account.' });
      }
      return res.status(500).json({ message: error.message || 'Error updating profile.' });
    }
  }

  /**
   * Request Profile Edit (Admin Approval Workflow)
   */
  public static async requestProfileEdit(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const edits = req.body;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: 'User profile not found.' });
      }

      // Check for mobile uniqueness if mobile is changing
      if (edits.mobileNumber !== undefined && edits.mobileNumber !== user.mobileNumber) {
        const cleanPhone = edits.mobileNumber.replace(/[\s\-\(\)]/g, '');
        if (!/^\+[1-9]\d{1,14}$/.test(cleanPhone)) {
          return res.status(400).json({ message: 'Invalid mobile number format.' });
        }
        const existing = await User.findOne({ mobileNumber: cleanPhone, _id: { $ne: userId } });
        if (existing) {
          return res.status(409).json({ message: 'This mobile number is already registered to another account.' });
        }
        edits.mobileNumber = cleanPhone;
      }

      // Instead of applying directly, store them in pendingProfileEdits
      user.pendingProfileEdits = edits;
      await user.save();

      const updatedUser = await User.findById(userId).select('-passwordHash');

      return res.status(200).json({
        message: 'Profile edits submitted for review.',
        user: updatedUser
      });
    } catch (error: any) {
      if (error.code === 11000 && error.keyPattern && error.keyPattern.email) {
        return res.status(400).json({ message: 'This email address is already in use by another account.' });
      }
      return res.status(500).json({ message: error.message || 'Error submitting profile edit request.' });
    }
  }

  /**
   * Manual trigger sync
   */
  public static async triggerSync(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }
      if (!user.libreActive || !user.libreEmail || !user.librePassword) {
        return res.status(400).json({ message: 'LibreLinkUp is not configured or active for your profile.' });
      }

      const syncResult = await LibreSyncService.syncUserReadings(user);
      if (syncResult.success) {
        return res.status(200).json({
          message: `Sync completed successfully. Retrieved ${syncResult.count} readings.`,
          count: syncResult.count
        });
      } else {
        return res.status(400).json({
          message: syncResult.error || 'Failed to sync measurements from LibreLinkUp.'
        });
      }
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error triggering sync.' });
    }
  }

  /**
   * Delete Own Account (30-Day Recovery Period with Rollback Capability)
   */
  public static async deleteOwnAccount(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      const scheduledPurge = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      user.isDeleted = true;
      user.deletedAt = new Date();
      user.deletionScheduledFor = scheduledPurge;
      user.deletionReason = req.body?.reason || 'User initiated account deletion';
      user.fcmTokens = [];
      user.fcmToken = undefined;
      await user.save();

      // Send deletion notice email with rollback instructions
      if (user.email) {
        const dateOptions: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
        const scheduledDateStr = scheduledPurge.toLocaleDateString('en-US', dateOptions);
        EmailService.sendAccountDeletionNoticeEmail(user.email, user.name || 'User', scheduledDateStr).catch((e) => {
          console.error('[ProfileController] Failed to send account deletion email:', e);
        });
      }

      return res.status(200).json({
        message: 'Account scheduled for deletion. You have a 30-day grace period to rollback your account by emailing support@mitoreboot.in.',
        deletionScheduledFor: scheduledPurge
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Error deleting account.' });
    }
  }
}
