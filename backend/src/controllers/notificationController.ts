import mongoose from 'mongoose';
import { Request, Response } from 'express';
import { Notification } from '../models/Notification';
import { User } from '../models/User';
import { AuthRequest } from '../middlewares/authMiddleware';

// Broadcasts (no userId) are one shared document, so per-user read/dismissed state lives in
// readBy/dismissedBy on that document instead of the shared isRead/isDeleted flags.
const BROADCAST = { $or: [{ userId: null }, { userId: { $exists: false } }] };
const visibleTo = (userId: string) => ({
  $or: [
    { userId },
    { $and: [BROADCAST, { dismissedBy: { $ne: userId } }] }
  ],
  isDeleted: false
});
const asObjectId = (id: string) => new mongoose.Types.ObjectId(id);

export class NotificationController {
  /** Get count of unread notifications for the logged‑in user */
  public static async getUnreadCount(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      const count = await Notification.countDocuments({
        isDeleted: false,
        $or: [
          { userId, isRead: false },
          { $and: [BROADCAST, { readBy: { $ne: asObjectId(userId) } }, { dismissedBy: { $ne: asObjectId(userId) } }] }
        ]
      });
      return res.status(200).json({ unreadCount: count });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to get unread count' });
    }
  }

  /** List recent notifications (latest 10) */
  public static async listRecent(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      const notifications = await Notification.find(visibleTo(asObjectId(userId) as any))
        .select('+readBy')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();
      // Same shape as before; isRead is per user for broadcasts, and readBy is never sent out
      const result = notifications.map((n: any) => {
        const { readBy, dismissedBy, ...rest } = n;
        if (!n.userId) {
          rest.isRead = Array.isArray(readBy) && readBy.some((r: any) => String(r) === String(userId));
        }
        return rest;
      });
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to list notifications' });
    }
  }

  /** Mark a notification as read */
  public static async markAsRead(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid notification id' });
      const userId = req.user!.id;
      await Notification.updateOne({ _id: id, userId, isDeleted: false }, { $set: { isRead: true } });
      await Notification.updateOne(
        { $and: [{ _id: id, isDeleted: false }, BROADCAST] },
        { $addToSet: { readBy: asObjectId(userId) } }
      );
      return res.status(200).json({ message: 'Notification marked as read' });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to mark as read' });
    }
  }

  /** Mark all notifications as read */
  public static async markAllAsRead(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      await Notification.updateMany({ userId, isRead: false, isDeleted: false }, { $set: { isRead: true } });
      await Notification.updateMany(
        { $and: [BROADCAST, { isDeleted: false, readBy: { $ne: asObjectId(userId) } }] },
        { $addToSet: { readBy: asObjectId(userId) } }
      );
      return res.status(200).json({ message: 'All notifications marked as read' });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to mark notifications as read' });
    }
  }

  /** Delete a notification */
  public static async deleteNotification(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      if (id === 'clear-all') {
        return NotificationController.clearAll(req, res);
      }
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ message: 'Invalid notification id' });
      }
      const userId = req.user!.id;
      await Notification.updateOne({ _id: id, userId }, { $set: { isDeleted: true } });
      await Notification.updateOne(
        { $and: [{ _id: id }, BROADCAST] },
        { $addToSet: { dismissedBy: asObjectId(userId) } }
      );
      return res.status(200).json({ message: 'Notification deleted' });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to delete notification' });
    }
  }

  /** Clear all notifications for the user */
  public static async clearAll(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      await Notification.updateMany({ userId, isDeleted: false }, { $set: { isDeleted: true } });
      await Notification.updateMany(
        { $and: [BROADCAST, { isDeleted: false, dismissedBy: { $ne: asObjectId(userId) } }] },
        { $addToSet: { dismissedBy: asObjectId(userId) } }
      );
      return res.status(200).json({ message: 'All notifications cleared' });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to clear notifications' });
    }
  }

  /**
   * Register or update an FCM device token for the authenticated user
   */
  public static async registerFCMToken(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      const { token, platform = 'android', deviceId } = req.body;

      if (!token || typeof token !== 'string' || !token.trim()) {
        return res.status(400).json({ message: 'A valid FCM token is required.' });
      }

      const trimmedToken = token.trim();
      const validPlatform = ['android', 'ios', 'web'].includes(platform) ? platform : 'android';

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      user.fcmTokens = user.fcmTokens || [];

      // Check if this token already exists for this user
      const existingIdx = user.fcmTokens.findIndex((t) => t.token === trimmedToken);
      if (existingIdx >= 0) {
        user.fcmTokens[existingIdx].platform = validPlatform as any;
        if (deviceId) user.fcmTokens[existingIdx].deviceId = deviceId;
        user.fcmTokens[existingIdx].updatedAt = new Date();
      } else {
        user.fcmTokens.push({
          token: trimmedToken,
          platform: validPlatform as any,
          deviceId: deviceId || undefined,
          updatedAt: new Date()
        });
      }

      // Also maintain legacy single fcmToken field for backward compatibility
      user.fcmToken = trimmedToken;

      await user.save();

      return res.status(200).json({
        success: true,
        message: 'FCM token registered successfully.',
        activeTokensCount: user.fcmTokens.length
      });
    } catch (error: any) {
      console.error('Error registering FCM token:', error);
      return res.status(500).json({ message: error.message || 'Failed to register device token.' });
    }
  }

  /**
   * Remove/disassociate an FCM device token on user logout
   */
  public static async removeFCMToken(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      const { token } = req.body;

      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: 'Device token is required.' });
      }

      const trimmedToken = token.trim();

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      if (Array.isArray(user.fcmTokens)) {
        user.fcmTokens = user.fcmTokens.filter((t) => t.token !== trimmedToken);
      }

      // If legacy fcmToken matched the removed token, update it to another remaining token or clear it
      if (user.fcmToken === trimmedToken) {
        user.fcmToken = user.fcmTokens && user.fcmTokens.length > 0
          ? user.fcmTokens[user.fcmTokens.length - 1].token
          : undefined;
      }

      await user.save();

      return res.status(200).json({
        success: true,
        message: 'FCM token removed successfully.'
      });
    } catch (error: any) {
      console.error('Error removing FCM token:', error);
      return res.status(500).json({ message: error.message || 'Failed to remove device token.' });
    }
  }
}
