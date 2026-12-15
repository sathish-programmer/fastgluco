import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: 'User' | 'SuperAdmin' | 'Admin' | 'Editor' | 'Doctor' | 'Vendor' | 'LabPartner';
    laboratoryId?: string;
  };
}

import mongoose from 'mongoose';
import { User } from '../models/User';
import { AdminUser } from '../models/AdminUser';
import { Doctor } from '../models/Doctor';
import { Vendor } from '../models/Vendor';
import LabStaff from '../models/LabStaff';
import { getJwtSecret } from '../utils/jwtSecret';
import { AppTelemetrySession } from '../models/AppTelemetrySession';
import { AppHealthSyncService } from '../services/appHealthSyncService';
import { AppHealthController } from '../controllers/appHealthController';

const STAFF_TOKEN_REJECTED = { message: 'Invalid or expired token.', tokenExpired: true };

/**
 * Re-check a non-User (staff) token against its backing record so that deleted, blocked,
 * deactivated or role-changed accounts lose access immediately instead of when the token expires.
 * Returns true if the token's account is still valid. DB errors propagate to the caller.
 */
const isStaffTokenStillValid = async (id: string, role: string): Promise<boolean> => {
  if (!id || !mongoose.isValidObjectId(id)) return false;

  if (role === 'Doctor') {
    const doc: any = await Doctor.findById(id).select('_id isActive isDeleted').lean();
    return !!doc && !doc.isDeleted && doc.isActive !== false;
  }

  if (role === 'Vendor') {
    const vendor: any = await Vendor.findById(id).select('_id isActive isDeleted').lean();
    return !!vendor && !vendor.isDeleted && vendor.isActive !== false;
  }

  if (role === 'LabPartner') {
    // Lab portal logins (labController.labLogin) are LabStaff records; admin-panel lab partners
    // (adminController.login) are AdminUser records with role 'LabPartner'.
    const staff: any = await LabStaff.findById(id).select('_id isActive').lean();
    if (staff) return staff.isActive !== false;
    const labAdmin: any = await AdminUser.findById(id).select('_id role isBlocked isDeleted').lean();
    return !!labAdmin && !labAdmin.isBlocked && !labAdmin.isDeleted && labAdmin.role === role;
  }

  // SuperAdmin / Admin / Editor and any other AdminUser role (adminController.login/register)
  const adminUser: any = await AdminUser.findById(id).select('_id role isBlocked isDeleted').lean();
  return !!adminUser && !adminUser.isBlocked && !adminUser.isDeleted && adminUser.role === role;
};

// Throttling map to update DB at most once every 5 minutes per user/device
const userActivityThrottle = new Map<string, number>();

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.split(' ')[1]; // Authorization: Bearer <token>

  // Fallback to query parameter. Still needed by the admin panel for links that cannot send an
  // Authorization header: <img> stain images, window.open invoice PDFs, CSV/report exports.
  if (!token && req.query.token) {
    token = req.query.token as string;
  }

  if (!token) {
    return res.status(401).json({ message: 'Authentication token is required.' });
  }

  let decoded: any;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch (err: any) {
    return res.status(401).json({ message: 'Invalid or expired token.', tokenExpired: true });
  }

  try {
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role || 'User',
      laboratoryId: decoded.laboratoryId
    };

    // Staff tokens (admin/doctor/vendor/lab): re-check the backing record on every request
    if (req.user.role !== 'User') {
      let staffOk: boolean;
      try {
        staffOk = await isStaffTokenStillValid(req.user.id, req.user.role);
      } catch (dbErr) {
        // Fail closed: never let a token through unchecked when the DB is unavailable
        return res.status(503).json({ message: 'Service temporarily unavailable' });
      }
      if (!staffOk) {
        return res.status(401).json(STAFF_TOKEN_REJECTED);
      }
    }

    // Immediate check if user has been suspended or blocked by administrator
    if (req.user && req.user.role === 'User') {
      let dbUser: any;
      try {
        dbUser = await User.findById(req.user.id).select('isBlocked isDeleted lastAppVersion lastPlatform').lean();
      } catch (dbErr) {
        // Fail closed: never let a token through unchecked when the DB is unavailable
        return res.status(503).json({ message: 'Service temporarily unavailable' });
      }
      if (!dbUser || dbUser.isDeleted) {
        // Account no longer exists (deleted / purged): treat as an expired session, not a suspension
        return res.status(401).json({ message: 'Session expired. Please log in again.', code: 'ACCOUNT_NOT_FOUND' });
      }
      if (dbUser.isBlocked) {
        return res.status(403).json({
          message: 'Your account has been suspended by an administrator. Please contact support.',
          isBlocked: true,
          isSuspended: true
        });
      }

      try {
        // Enforce Minimum Version Rule strictly for mobile clients when forceUpdate is enabled
        const origin = ((req.headers['origin'] as string) || '').toLowerCase();
        const referer = ((req.headers['referer'] as string) || '').toLowerCase();
        const rawPlatformHeader = ((req.headers['x-app-platform'] as string)
          || (req.headers['x-platform'] as string)
          || req.body?.platform
          || '').toLowerCase();

        const isWebTraffic = rawPlatformHeader === 'web' ||
          origin.includes('mitoreboot.in') ||
          referer.includes('mitoreboot.in') ||
          origin.includes('localhost:5173') ||
          referer.includes('localhost:5173') ||
          origin.includes('localhost:3000') ||
          referer.includes('localhost:3000');

        // Web clients must NEVER be blocked by native mobile app version rules
        if (!isWebTraffic) {
          const clientPlatform = ['android', 'ios'].includes(rawPlatformHeader) ? (rawPlatformHeader as 'android' | 'ios') : null;
          const clientVersion = (req.headers['x-app-version'] as string)
            || (req.query.version as string)
            || req.body?.appVersion;

          // ONLY enforce if mobile platform is detected and valid client version is resolved
          if (clientPlatform && clientVersion && clientVersion !== '5.28.0') {
            const config = await AppHealthSyncService.getOrCreateConfig();
            const rules = clientPlatform === 'ios' ? config.iosVersionRules : config.androidVersionRules;
            if (rules?.forceUpdate && rules.minSupportedVersion && AppHealthController.compareVersions(rules.minSupportedVersion, clientVersion) > 0) {
              return res.status(403).json({
                message: `App Update Required: Your app version (${clientVersion}) is outdated. Please update to version ${rules.minSupportedVersion} or higher from the ${clientPlatform === 'ios' ? 'Apple App Store' : 'Google Play Store'} to continue.`,
                isUpdateRequired: true,
                minSupportedVersion: rules.minSupportedVersion,
                latestVersion: rules.latestReleasedVersion,
                updateUrl: rules.updateUrl
              });
            }
          }
        }
      } catch (versionErr) {
        // Minimum-version enforcement is best-effort; a config lookup failure must not lock users out
      }
    }

    // Safe, non-blocking telemetry update (throttled to once every 5 minutes)
    if (req.user && req.user.role === 'User') {
      const userId = req.user.id;
      const now = Date.now();
      const lastRecorded = userActivityThrottle.get(userId) || 0;

      if (now - lastRecorded > 5 * 60 * 1000) {
        userActivityThrottle.set(userId, now);

        const origin = ((req.headers['origin'] as string) || '').toLowerCase();
        const referer = ((req.headers['referer'] as string) || '').toLowerCase();
        const platformHeader = (req.headers['x-app-platform'] as string) || (req.headers['x-platform'] as string);
        const isWeb = platformHeader === 'web' ||
          origin.includes('mitoreboot.in') ||
          referer.includes('mitoreboot.in') ||
          origin.includes('localhost:5173') ||
          referer.includes('localhost:5173') ||
          origin.includes('localhost:3000') ||
          referer.includes('localhost:3000');

        let platform: 'android' | 'ios' | 'web' = isWeb ? 'web' : 'android';
        if (platformHeader && ['android', 'ios', 'web'].includes(platformHeader)) {
          platform = platformHeader as 'android' | 'ios' | 'web';
        } else if (!isWeb) {
          const ua = (req.headers['user-agent'] as string) || '';
          if (/android/i.test(ua)) {
            platform = 'android';
          } else if (/iPad|iPhone|iPod/.test(ua)) {
            platform = 'ios';
          }
        }
        const rawAppVersion = (req.headers['x-app-version'] as string) || (req.body?.appVersion as string);
        const rawBuildNumber = (req.headers['x-app-build'] as string) || (req.body?.buildNumber as string);
        let osVersion = (req.headers['x-os-version'] as string) || 'Unknown';
        let deviceModel = (req.headers['x-device-model'] as string) || 'Unknown';
        const deviceId = (req.headers['x-device-id'] as string) || `user_${userId}`;
        const sessionDate = new Date().toISOString().split('T')[0];

        // Parse User-Agent for accurate device and OS info when headers are not sent
        const ua = (req.headers['user-agent'] as string) || '';
        if (osVersion === 'Unknown' || deviceModel === 'Unknown' || !platformHeader) {
          if (/android/i.test(ua)) {
            platform = 'android';
            const androidMatch = ua.match(/Android\s([0-9\.]+)/i);
            if (osVersion === 'Unknown') osVersion = androidMatch ? `Android ${androidMatch[1]}` : 'Android';

            const modelMatch = ua.match(/;\s([^;]+)\sBuild\//i);
            if (deviceModel === 'Unknown' && modelMatch && modelMatch[1]) {
              deviceModel = modelMatch[1].trim();
            } else if (deviceModel === 'Unknown') {
              deviceModel = 'Android Device';
            }
          } else if (/iPad|iPhone|iPod/.test(ua)) {
            platform = 'ios';
            const iosMatch = ua.match(/OS\s([0-9_]+)/i);
            if (osVersion === 'Unknown') osVersion = iosMatch ? `iOS ${iosMatch[1].replace(/_/g, '.')}` : 'iOS';
            if (deviceModel === 'Unknown') deviceModel = /iPad/.test(ua) ? 'iPad' : 'iPhone';
          }
        }

        // Fire and forget non-blocking updates without corrupting version with dummy fallbacks
        const userUpdate: any = {
          lastActiveAt: new Date(),
          lastPlatform: platform,
          lastOsVersion: osVersion,
          lastDeviceModel: deviceModel
        };
        if (rawAppVersion && rawAppVersion !== '5.28.0') userUpdate.lastAppVersion = rawAppVersion;
        if (rawBuildNumber && rawBuildNumber !== '92') userUpdate.lastBuildNumber = rawBuildNumber;

        Promise.all([
          User.findByIdAndUpdate(userId, userUpdate).catch(() => {}),
          AppTelemetrySession.findOneAndUpdate(
            { deviceId, sessionDate },
            {
              userId: userId as any,
              deviceId,
              platform,
              ...(rawAppVersion && rawAppVersion !== '5.28.0' ? { appVersion: rawAppVersion } : {}),
              ...(rawBuildNumber && rawBuildNumber !== '92' ? { buildNumber: rawBuildNumber } : {}),
              osVersion,
              deviceModel,
              sessionDate,
              lastActiveAt: new Date(),
              $inc: { requestCount: 1 }
            },
            { upsert: true, new: true }
          ).catch(() => {})
        ]).catch(() => {});
      }
    }

  } catch (err: any) {
    return res.status(503).json({ message: 'Service temporarily unavailable' });
  }

  next();
};

type AllowedRole = 'User' | 'Vendor' | 'SuperAdmin' | 'Admin' | 'Editor' | 'Doctor' | 'LabPartner';

export const requireRole = (allowedRoles: AllowedRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role as AllowedRole)) {
      return res.status(403).json({ message: 'Access denied: Insufficient permissions.' });
    }

    next();
  };
};
