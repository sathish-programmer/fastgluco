import React, { useState, useEffect } from 'react';
import { ArrowLeft, Heart, Smile, Meh, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService } from '../../services/habitsService';
import { ConsultationBanner } from '../../components/ConsultationBanner';

interface IntimacyCheckScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
}

export const IntimacyCheckScreen: React.FC<IntimacyCheckScreenProps> = ({ onBack, onBookAppointment }) => {
  const { user, apiUrl, token } = useAuth();
  const { t } = useLanguage();
  const [selected, setSelected] = useState<'yes' | 'no' | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.id) fetchTodayLog();
  }, [user, apiUrl, token]);

  const fetchTodayLog = async () => {
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Intimacy', 1);
      const todayStr = new Date().toDateString();
      const todayLog = logs.find(l => new Date(l.timestamp).toDateString() === todayStr);
      if (todayLog) {
        setSelected(todayLog.value.happy ? 'yes' : 'no');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelect = async (val: 'yes' | 'no') => {
    setSelected(val);
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Intimacy', { happy: val === 'yes' });
    } catch (err) {
      console.error('Failed to log intimacy', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100">
      <div
        className="sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-3 border-b border-slate-200/70 bg-white px-4 pb-3 dark:border-slate-800 dark:bg-slate-900 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('healthyIntimacyTitle', 'A private check-in')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('intimacyHeader', 'Whole Health · Intimacy')}</p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
            <Heart className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold leading-snug text-slate-900 dark:text-slate-100">
              {t('intimacyQuestion', 'Are you happy with your sex life?')}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t('intimacyEducationNote', 'One honest tap — kept on this device, never shared. Intimacy is a quiet window into circulation, hormones and mood.')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handleSelect('yes')}
            disabled={loading}
            className={`flex h-11 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3 text-sm font-semibold transition-colors disabled:opacity-70 ${selected === 'yes' ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
          >
            <Smile className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('yesSafeHappy', "Yes, I'm good")}</span>
          </button>
          <button
            onClick={() => handleSelect('no')}
            disabled={loading}
            className={`flex h-11 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3 text-sm font-semibold transition-colors disabled:opacity-70 ${selected === 'no' ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
          >
            <Meh className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('noOrDiscomfort', 'Not really')}</span>
          </button>
        </div>
      </div>

      {selected === 'yes' && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 animate-fade-in dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              {t('common.confirmed', "That's worth protecting")}
            </h4>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t('intimacyEducationNote', 'A satisfying sex life tracks with healthy circulation, balanced hormones and steady mood — keep nurturing it.')}
            </p>
          </div>
        </div>
      )}

      {selected === 'no' && (
        <ConsultationBanner
          sourceModule="Sexual Health"
          reason="Sex Health"
          triggerCondition="Selected 'Not really' happy with sex life"
          riskLevel="Medium"
          recommendedSpecialty="Sexologist/Urologist/Gynecologist"
          title="You're not alone — and this is treatable"
          description="Most causes — circulation, hormones, mood, medication or stress — are common and very fixable once looked at. A quiet, confidential conversation is the simplest first step."
          colorTheme="amber"
          onBookAppointment={(id) => {
            onBack();
            if (onBookAppointment) onBookAppointment(id);
          }}
        />
      )}
    </div>
  );
};
