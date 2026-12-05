import React, { createContext, useContext, useState, useEffect } from 'react';
import type { SupportedLanguage } from '../i18n/types';
import { pushNotificationService } from '../services/pushNotificationService';
import { telemetryService } from '../services/telemetryService';
import { HabitsService } from '../services/habitsService';
import { API_BASE_URL } from '../config/api';
import { apiFetch, refreshAccessToken, AUTH_EXPIRED_EVENT, AUTH_TOKEN_REFRESHED_EVENT } from '../utils/apiFetch';

export type FocusModeType =
  | 'PREVENTION'
  | 'TREATMENT'
  | 'SECONDARY_PREVENTION'
  | 'AGEING'
  | 'PCOD'
  | 'DIABETES'
  | 'HYPERTENSION'
  | 'PARKINSON'
  | 'CARDIAC';

export interface NotificationChannelPreferences {
  dailyCheckin: boolean;
  dailyMotivation?: boolean;
  habitReminders: boolean;
  healthInsights: boolean;
  reportUpload: boolean;
  orderUpdates: boolean;
}

export interface UserNotificationPreferences {
  push: NotificationChannelPreferences;
  email: NotificationChannelPreferences;
  sms: NotificationChannelPreferences;
}

export interface UserProfile {
  id: string;
  name?: string;
  email?: string;
  mobileNumber: string;
  gender?: 'Male' | 'Female' | 'Other';
  age?: number;
  height?: number;
  weight?: number;
  activityLevel?: 'Sedentary' | 'Lightly active' | 'Moderately active' | 'Very active';
  goal?: 'Lose weight' | 'Maintain weight' | 'Gain weight';
  dailyCalorieTarget?: number;
  spikeThreshold: number;
  currency?: string;
  libreEmail?: string;
  librePassword?: string;
  libreRegion?: string;
  libreActive?: boolean;
  libreLastSyncAt?: string;
  cancerJourney?: FocusModeType;
  cancerDisclaimerAccepted?: boolean;
  cancerDisclaimerAcceptedAt?: string;
  termsAccepted?: boolean;
  termsAcceptedAt?: string;
  acceptedTermsVersion?: string;
  pendingProfileEdits?: Partial<UserProfile>;
  addressLine1?: string;
  addressCity?: string;
  addressState?: string;
  addressPinCode?: string;
  notificationPreferences?: UserNotificationPreferences;
  checkinReminderTime?: string;
  dailyMotivationTime?: string;
  dailyMotivationEnabled?: boolean;
  lastDailyMotivationSentAt?: string;
  lastDailyMotivationViewedAt?: string;
  dailyMotivationDayOffset?: number;
  language?: SupportedLanguage;
}

export interface AppBranding {
  appName: string;
  appTagline: string;
  appLogoUrl: string;
  cancerTreatmentDisclaimer: string;
  cancerSecondaryDisclaimer: string;
  cancerPreventionDisclaimer: string;
  enableSubscriptionCoupons: boolean;
  enableSaferFoodCoupons: boolean;
  enableSubscriptions?: boolean;
  enableExternalPayments?: boolean;
  enableIOSExternalPayments?: boolean;
  founderNote?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  isOnline: boolean;
  sendOtp: (mobileNumber: string, email: string, sendSms?: boolean, fallbackReason?: string, failureCategory?: string, fallbackSms?: boolean) => Promise<{ success: boolean; message?: string; method?: string; smsDelivered?: boolean }>;
  verifyOtp: (mobileNumber: string, otp: string, email: string, onVerified?: () => Promise<void>) => Promise<{ isNewUser: boolean } | null>;
  loginWithFirebaseToken: (idToken: string, email: string, mobileNumber: string, onVerified?: () => Promise<void>) => Promise<{ isNewUser: boolean } | null>;
  completeOnboarding: (profileData: Partial<UserProfile>) => Promise<boolean>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (profileUpdates: Partial<UserProfile>) => Promise<boolean>;
  requestProfileUpdate: (profileUpdates: Partial<UserProfile>) => Promise<boolean>;
  acceptTerms: (termsVersion: string) => Promise<boolean>;
  clearError: () => void;
  apiUrl: string;
  branding: AppBranding;
  activeMode: FocusModeType;
  setActiveMode: (mode: FocusModeType) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const cached = localStorage.getItem('fastgluco_user_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(localStorage.getItem('fastgluco_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [branding, setBranding] = useState<AppBranding>({
    appName: 'Mito_Reboot',
    appTagline: 'Preventive Lifestyle App',
    appLogoUrl: '',
    cancerTreatmentDisclaimer: '',
    cancerSecondaryDisclaimer: '',
    cancerPreventionDisclaimer: '',
    enableSubscriptionCoupons: true,
    enableSaferFoodCoupons: true,
    enableSubscriptions: true,
    enableExternalPayments: false
  });
  const [activeMode, _setActiveMode] = useState<FocusModeType>(() => {
    return (localStorage.getItem('fastgluco_active_mode') as FocusModeType) || 'PREVENTION';
  });

  const apiUrl = API_BASE_URL;

  // Monitor network connectivity & app foreground visibility
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (token) {
        loadProfile();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && token) {
        loadProfile();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [token]);

  // Listen to global session expired and account blocked events
  useEffect(() => {
    const handleSessionExpired = () => {
      logout();
      setError('Session expired. Please log in again.');
    };
    const handleAccountBlocked = (e: any) => {
      logout();
      const msg = e?.detail?.message || 'Your account has been suspended by an administrator. Please contact support.';
      setError(msg);
    };

    // Install lightweight fetch interceptor once to detect immediate 403 suspension or version updates
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (response.status === 403) {
        try {
          const clone = response.clone();
          const data = await clone.json();
          if (data?.isUpdateRequired) {
            window.dispatchEvent(new CustomEvent('app_update_required', { detail: data }));
          } else if (data?.isBlocked || data?.isSuspended) {
            window.dispatchEvent(new CustomEvent('account_blocked', { detail: data }));
          }
        } catch {
          // non-json 403
        }
      }
      return response;
    };

    // apiFetch silently refreshed the access token: keep React state in sync
    const handleTokenRefreshed = (e: any) => {
      const next = e?.detail?.accessToken;
      if (next) setToken(next);
    };

    window.addEventListener('session_expired', handleSessionExpired);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleSessionExpired);
    window.addEventListener(AUTH_TOKEN_REFRESHED_EVENT, handleTokenRefreshed);
    window.addEventListener('account_blocked', handleAccountBlocked);
    return () => {
      window.removeEventListener('session_expired', handleSessionExpired);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleSessionExpired);
      window.removeEventListener(AUTH_TOKEN_REFRESHED_EVENT, handleTokenRefreshed);
      window.removeEventListener('account_blocked', handleAccountBlocked);
      window.fetch = originalFetch;
    };
  }, []);

  useEffect(() => {
    if (user && user.cancerJourney) {
      _setActiveMode(user.cancerJourney);
      localStorage.setItem('fastgluco_active_mode', user.cancerJourney);
    }
  }, [user?.cancerJourney]);

  useEffect(() => {
    const fetchBranding = async () => {
      try {
        const res = await apiFetch(`${apiUrl}/config/public`, { auth: false });
        if (res.ok) {
          const config = await res.json();
          if (config.appName) {
            const tagline = (!config.appTagline || config.appTagline === 'The circadian fasting app') ? 'Preventive Lifestyle App' : config.appTagline;
            setBranding({
              appName: config.appName,
              appTagline: tagline,
              appLogoUrl: config.appLogoUrl || '',
              cancerTreatmentDisclaimer: config.cancerTreatmentDisclaimer || '',
              cancerSecondaryDisclaimer: config.cancerSecondaryDisclaimer || '',
              cancerPreventionDisclaimer: config.cancerPreventionDisclaimer || '',
              enableSubscriptionCoupons: config.enableSubscriptionCoupons ?? true,
              enableSaferFoodCoupons: config.enableSaferFoodCoupons ?? true,
              enableSubscriptions: config.enableSubscriptions,
              enableExternalPayments: config.enableExternalPayments,
              enableIOSExternalPayments: config.enableIOSExternalPayments,
              founderNote: config.founderNote || ''
            });
            document.title = `${config.appName} - ${tagline}`;
          }
        }
      } catch (err) {
        console.error('Failed to load branding:', err);
      }
    };
    fetchBranding();
  }, [apiUrl]);

  const loadProfile = async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    if (!navigator.onLine) {
      // Offline mode: retain cached user without kicking them out
      setIsLoading(false);
      return;
    }

    try {
      let currentToken = token;
      let response = await apiFetch(`${apiUrl}/users/profile`, {
        headers: {
          'Authorization': `Bearer ${currentToken}`
        },
        refreshOn401: false
      });

      if (response.status === 403) {
        try {
          const errData = await response.json();
          if (errData?.isUpdateRequired) {
            // Keep user session intact and trigger dedicated Force Update screen
            window.dispatchEvent(new CustomEvent('app_update_required', { detail: errData }));
            setIsLoading(false);
            return;
          }
          logout();
          setError(errData.message || 'Your account has been suspended by an administrator. Please contact support.');
          return;
        } catch {
          logout();
          setError('Your account has been suspended by an administrator. Please contact support.');
          return;
        }
      }

      if (response.status === 401) {
        let refreshed = false;
        // Shared single-flight refresh (POST /auth/refresh); persists 'fastgluco_token' on success
        const refreshResult = await refreshAccessToken();
        if (refreshResult.ok) {
          try {
            currentToken = refreshResult.accessToken;
            setToken(currentToken);
            refreshed = true;

            // Retry with new token
            response = await apiFetch(`${apiUrl}/users/profile`, {
              headers: {
                'Authorization': `Bearer ${currentToken}`
              },
              refreshOn401: false
            });
          } catch (e) {
            console.error('Refresh token failed:', e);
          }
        }

        if (!refreshed || response.status === 401 || response.status === 403) {
          // Token is invalid/expired and refresh failed: perform automatic logout
          console.warn('Session expired or revoked. Performing auto-logout.');
          logout();
          setError('Session expired. Please log in again.');
          return;
        }
      }

      if (response.ok) {
        const profile = await response.json();
        const normalized = { ...profile, id: profile._id || profile.id };
        setUser(normalized);
        localStorage.setItem('fastgluco_user_cache', JSON.stringify(normalized));
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
    if (token) {
      pushNotificationService.init(apiUrl, token);
      telemetryService.sendHeartbeat(apiUrl, token);
    }
  }, [token]);

  const sendOtp = async (
    mobileNumber: string,
    email: string,
    sendSms: boolean = true,
    fallbackReason?: string,
    failureCategory?: string,
    fallbackSms: boolean = false
  ): Promise<{ success: boolean; message?: string; method?: string; smsDelivered?: boolean }> => {
    try {
      const meta = await telemetryService.getTelemetryMeta();
      // Fast2SMS is STRICTLY reserved for iOS login/signup fallback only. Never Android, never Web.
      const isIOS = (meta.platform || '').toLowerCase() === 'ios';
      const shouldRequestSms = sendSms && isIOS;

      const response = await apiFetch(`${apiUrl}/auth/send-otp`, {
        auth: false,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-platform': meta.platform
        },
        body: JSON.stringify({
          mobileNumber,
          email,
          sendSms: shouldRequestSms,
          fallbackSms: !!fallbackSms,
          fallbackReason: fallbackReason || 'DIRECT',
          failureCategory: failureCategory || 'NONE',
          platform: meta.platform,
          appVersion: meta.appVersion,
          buildNumber: meta.buildNumber,
          osVersion: meta.osVersion,
          deviceModel: meta.deviceModel,
          deviceId: meta.deviceId
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return { success: false, message: `Server error (${response.status})` };
      }

      const data = await response.json();
      if (!response.ok) {
        if (data?.isUpdateRequired) {
          window.dispatchEvent(new CustomEvent('app_update_required', { detail: data }));
        }
        if (data?.isAccountDeleted) {
          const delErr: any = new Error(data.message || 'Account was deleted.');
          delErr.isAccountDeleted = true;
          delErr.daysLeft = data.daysLeft;
          throw delErr;
        }
        return { success: false, message: data.message || 'Failed to send OTP.' };
      }
      return {
        success: true,
        message: data.message,
        method: data.method,
        smsDelivered: data.smsDelivered
      };
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to send OTP.' };
    }
  };

  const verifyOtp = async (mobileNumber: string, otp: string, email: string, onVerified?: () => Promise<void>): Promise<{ isNewUser: boolean } | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const meta = await telemetryService.getTelemetryMeta();
      const response = await apiFetch(`${apiUrl}/auth/verify-otp`, {
        auth: false,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-platform': meta.platform
        },
        body: JSON.stringify({
          mobileNumber,
          otp,
          email,
          platform: meta.platform,
          appVersion: meta.appVersion,
          buildNumber: meta.buildNumber,
          osVersion: meta.osVersion,
          deviceModel: meta.deviceModel,
          deviceId: meta.deviceId
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const errorText = await response.text();
        console.error('[Auth] Server returned non-JSON response:', errorText);
        throw new Error(`Server returned unexpected format (${response.status}).`);
      }

      const data = await response.json();

      if (!response.ok) {
        if (data?.isUpdateRequired) {
          window.dispatchEvent(new CustomEvent('app_update_required', { detail: data }));
        }
        if (data?.isAccountDeleted) {
          const delErr: any = new Error(data.message || 'Account was deleted.');
          delErr.isAccountDeleted = true;
          delErr.daysLeft = data.daysLeft;
          throw delErr;
        }
        throw new Error(data.message || 'OTP verification failed.');
      }

      // Let the login screen play its "Verified" animation before the app switches screens
      if (onVerified) await onVerified().catch(() => {});
      localStorage.setItem('fastgluco_token', data.accessToken);
      localStorage.setItem('fastgluco_refresh_token', data.refreshToken);
      setToken(data.accessToken);
      setUser({ ...data.user, id: data.user._id || data.user.id });
      return { isNewUser: data.isNewUser };
    } catch (err: any) {
      console.error('[Auth] verifyOtp error:', err);
      setError(err.message || 'An error occurred during OTP verification.');
      if (err.isAccountDeleted) throw err;
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithFirebaseToken = async (idToken: string, email: string, mobileNumber: string, onVerified?: () => Promise<void>): Promise<{ isNewUser: boolean } | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const meta = await telemetryService.getTelemetryMeta();
      const response = await apiFetch(`${apiUrl}/auth/firebase-login`, {
        auth: false,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-platform': meta.platform,
          'x-app-version': meta.appVersion,
          'x-app-build': meta.buildNumber
        },
        body: JSON.stringify({
          idToken,
          email,
          mobileNumber,
          platform: meta.platform,
          appVersion: meta.appVersion,
          buildNumber: meta.buildNumber,
          deviceId: meta.deviceId
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const errorText = await response.text();
        console.error('[Auth] Server returned non-JSON response:', errorText);
        throw new Error(`Server returned error ${response.status}`);
      }

      const data = await response.json();

      if (!response.ok) {
        if (data?.isUpdateRequired) {
          window.dispatchEvent(new CustomEvent('app_update_required', { detail: data }));
        }
        if (data?.isAccountDeleted) {
          const delErr: any = new Error(data.message || 'Account was deleted.');
          delErr.isAccountDeleted = true;
          delErr.daysLeft = data.daysLeft;
          throw delErr;
        }
        throw new Error(data.message || 'Firebase login verification failed.');
      }

      // Let the login screen play its "Verified" animation before the app switches screens
      if (onVerified) await onVerified().catch(() => {});
      localStorage.setItem('fastgluco_token', data.accessToken);
      localStorage.setItem('fastgluco_refresh_token', data.refreshToken);
      setToken(data.accessToken);
      setUser({ ...data.user, id: data.user._id || data.user.id });
      return { isNewUser: data.isNewUser };
    } catch (err: any) {
      console.error('[Auth] loginWithFirebaseToken error:', err);
      setError(err.message || 'An error occurred during verification.');
      if (err.isAccountDeleted) throw err;
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const completeOnboarding = async (profileData: Partial<UserProfile>): Promise<boolean> => {
    if (!token) {
      setError('No active authentication token found.');
      return false;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiFetch(`${apiUrl}/auth/onboard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Onboarding failed.');
      }

      setUser({ ...data.user, id: data.user._id || data.user.id });
      return true;
    } catch (err: any) {
      setError(err.message || 'An error occurred during onboarding.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    HabitsService.clearCache();
    if (token) {
      pushNotificationService.logout(apiUrl, token);
    }
    localStorage.removeItem('fastgluco_token');
    localStorage.removeItem('fastgluco_refresh_token');
    localStorage.removeItem('fastgluco_user_cache');
    setToken(null);
    setUser(null);
    setError(null);
  };

  const refreshProfile = async () => {
    await loadProfile();
  };

  const updateProfile = async (profileUpdates: Partial<UserProfile>): Promise<boolean> => {
    if (!token) return false;
    setError(null);
    try {
      const response = await apiFetch(`${apiUrl}/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileUpdates)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to update profile.');
      }

      setUser({ ...data.user, id: data.user._id || data.user.id });
      return true;
    } catch (err: any) {
      setError(err.message || 'Failed to update profile.');
      return false;
    }
  };

  const setActiveMode = async (mode: 'PREVENTION' | 'TREATMENT' | 'SECONDARY_PREVENTION') => {
    _setActiveMode(mode);
    localStorage.setItem('fastgluco_active_mode', mode);
    await updateProfile({ cancerJourney: mode });
  };

  const requestProfileUpdate = async (profileUpdates: Partial<UserProfile>): Promise<boolean> => {
    if (!token) return false;
    setError(null);
    try {
      const response = await apiFetch(`${apiUrl}/users/profile/request-edit`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileUpdates)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to request profile update.');
      }

      setUser({ ...data.user, id: data.user._id || data.user.id });
      return true;
    } catch (err: any) {
      setError(err.message || 'Failed to request profile update.');
      return false;
    }
  };

  const acceptTerms = async (termsVersion: string): Promise<boolean> => {
    if (!token) {
      setError('Authentication token missing.');
      return false;
    }
    setError(null);
    try {
      const response = await apiFetch(`${apiUrl}/users/accept-terms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ termsVersion })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to accept terms & conditions.');
      }

      if (data.user) {
        setUser({ ...data.user, id: data.user._id || data.user.id });
      } else if (user) {
        setUser({
          ...user,
          termsAccepted: true,
          termsAcceptedAt: data.termsAcceptedAt || new Date().toISOString(),
          acceptedTermsVersion: termsVersion
        });
      }
      return true;
    } catch (err: any) {
      setError(err.message || 'Failed to accept terms & conditions.');
      return false;
    }
  };

  const clearError = () => setError(null);

  const isAuthenticated = !!token;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        isLoading,
        error,
        isOnline,
        sendOtp,
        verifyOtp,
        loginWithFirebaseToken,
        completeOnboarding,
        logout,
        refreshProfile,
        updateProfile,
        requestProfileUpdate,
        acceptTerms,
        clearError,
        apiUrl,
        branding,
        activeMode,
        setActiveMode
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
