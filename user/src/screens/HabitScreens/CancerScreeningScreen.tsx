import React, { useState, useEffect } from 'react';
import { ArrowLeft, Calendar, Save, Beaker, Building2, Trash2, Play, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { PartnerLabsScreen } from '../Diagnostics/PartnerLabsScreen';
import { BookingSlotScreen } from '../Diagnostics/BookingSlotScreen';
import { PaymentScreen } from '../Diagnostics/PaymentScreen';
import { BookingTrackingScreen } from '../Diagnostics/BookingTrackingScreen';
import { ReportViewerScreen } from '../Diagnostics/ReportViewerScreen';
import { EducationalVideoModal, getYouTubeThumbnailUrl } from '../../components/EducationalVideoModal';
import { apiFetch } from '../../utils/apiFetch';
import { toLocalDateStr } from '../../utils/localDate';

export const HCG_HOSPITALS_URL = '';

interface CancerScreeningScreenProps {
  onBack: () => void;
}

interface TestItem {
  id: string; // Ensure this is mapped correctly from _id
  _id?: string;
  name: string;
  description: string;
  frequency: string;
  category: 'Male' | 'Female' | 'Universal';
  whyItIsNeeded?: string;
  recommendedAge?: string;
  generalPreparationInstructions?: string;
}

const GROUPS = [
  {
    id: "women-under40",
    titleKey: "cancerScreen.groupWomenUnder40",
    title: "Women, under 40",
    tabKey: "cancerScreen.tabWomenUnder40",
    accent: "#C1682E",
    tests: [
      {
        nameKey: "testName.breastSelfExam",
        name: "Breast self-exam / breast awareness",
        freqKey: "testFreq.monthly",
        freq: "Monthly",
        noteKey: "testNote.breastSelfExam",
        note: "Get familiar with how your breasts normally look and feel, on the same days each cycle. Report any new lump, skin change, or discharge promptly.",
        evidenceKey: "testEvidence.breastSelfExam",
        evidence: "Trial data hasn't shown formal monthly self-exam reduces breast cancer deaths, and it can lead to extra biopsies — most guidelines now favour general breast awareness over a rigid technique. In India, where most breast cancers are still caught late, many clinicians still teach it as a low-cost early-detection habit.",
        video: { labelKey: "testVideo.breastSelfExam", label: "Animated Self Breast Examination Guide", url: "https://youtu.be/hymu-0jWtdM?si=n8pz91JRuhK4opin" },
      },
      {
        nameKey: "testName.papSmear",
        name: "Pap smear",
        freqKey: "testFreq.papSmearUnder40",
        freq: "Every 3 years, from age 21 (or within 3 years of first intercourse)",
        noteKey: "testNote.papSmear",
        note: "Screens for cervical pre-cancer/cancer.",
      },
      {
        nameKey: "testName.hpvVaccine",
        name: "HPV vaccination",
        freqKey: "testFreq.hpvVaccine",
        freq: "One-time series if not already given",
        noteKey: "testNote.hpvVaccine",
        note: "Most effective before first sexual activity; catch-up doses are still worthwhile later — discuss timing with a gynaecologist.",
      },
    ],
  },
  {
    id: "women-over40",
    titleKey: "cancerScreen.groupWomenOver40",
    title: "Women, 40 and over",
    tabKey: "cancerScreen.tabWomenOver40",
    accent: "#A13E2B",
    tests: [
      {
        nameKey: "testName.breastSelfExam",
        name: "Breast self-exam / breast awareness",
        freqKey: "testFreq.monthly",
        freq: "Monthly",
        noteKey: "testNote.breastSelfExamOver40",
        note: "As above — continue alongside clinical exam and mammogram.",
        video: { labelKey: "testVideo.breastSelfExam", label: "Animated Self Breast Examination Guide", url: "https://youtu.be/hymu-0jWtdM?si=n8pz91JRuhK4opin" }
      },
      {
        nameKey: "testName.mammogram",
        name: "Mammogram",
        freqKey: "testFreq.yearly",
        freq: "Yearly",
        noteKey: "testNote.mammogram",
        note: "Digital mammography for early detection; add breast ultrasound/MRI if dense breast tissue or high risk."
      },
      {
        nameKey: "testName.papSmear",
        name: "Pap smear",
        freqKey: "testFreq.papSmearOver40",
        freq: "Every 3 years (or HPV co-testing every 5 years, per gynaecologist)",
        noteKey: "testNote.papSmearOver40",
        note: "Continue until roughly age 65 or as advised."
      },
      {
        nameKey: "testName.ca125",
        name: "CA-125",
        freqKey: "testFreq.ca125",
        freq: "Yearly (as an adjunct, not a standalone screen)",
        noteKey: "testNote.ca125",
        note: "For ovarian cancer risk awareness.",
        evidenceKey: "testEvidence.ca125",
        evidence: "CA-125 alone has poor specificity in average-risk women and isn't endorsed as a population screening test by most bodies — it's more useful for women with a strong family history/BRCA status or alongside pelvic ultrasound and symptom review.",
      },
    ],
  },
  {
    id: "men-smokers",
    titleKey: "cancerScreen.groupMenSmokers",
    title: "Men who smoke, any age",
    tabKey: "cancerScreen.tabMenSmokers",
    accent: "#5B4A8A",
    tests: [
      {
        nameKey: "testName.ldct",
        name: "Low-dose CT chest (LDCT)",
        freqKey: "testFreq.yearly",
        freq: "Yearly",
        noteKey: "testNote.ldct",
        note: "Screens for lung cancer.",
        evidenceKey: "testEvidence.ldct",
        evidence: "Most guidelines (USPSTF, NCCN) reserve annual LDCT for heavier, longer-term smokers — typically ages 50–80 with a substantial pack-year history, current smokers or those who quit within 15 years. Worth risk-stratifying by pack-years rather than applying to every smoker regardless of age.",
      },
      {
        nameKey: "testName.oralCancer",
        name: "Oral cancer screening",
        freqKey: "testFreq.oralCancer",
        freq: "Yearly, or sooner if lesions noticed",
        noteKey: "testNote.oralCancer",
        note: "Visual and physical exam of the mouth/throat — especially important with any tobacco use (smoked or chewed), given India's high oral cancer burden."
      },
      {
        nameKey: "testName.cea",
        name: "S. CEA",
        freqKey: "testFreq.adjunct",
        freq: "Yearly (as an adjunct)",
        noteKey: "testNote.cea",
        note: "Carcinoembryonic antigen, sometimes used as a general tumour-marker check.",
        evidenceKey: "testEvidence.cea",
        evidence: "CEA isn't validated as a standalone screening test for any cancer — it's mainly used to monitor known GI/colorectal cancer, not to detect a new one. A raised level should prompt further work-up, not reassurance either way if normal.",
      },
    ],
  },
  {
    id: "men-nonsmokers-60",
    titleKey: "cancerScreen.groupMen60Plus",
    title: "Men, non-smokers, 60 and over",
    tabKey: "cancerScreen.tabMen60Plus",
    accent: "#3E7C6B",
    tests: [
      {
        nameKey: "testName.psa",
        name: "S. PSA",
        freqKey: "testFreq.yearly",
        freq: "Yearly",
        noteKey: "testNote.psa",
        note: "Prostate-specific antigen, for prostate cancer risk awareness.",
        evidenceKey: "testEvidence.psa",
        evidence: "PSA screening involves a real trade-off between catching aggressive cancers early and over-detecting slow-growing ones that would never cause harm. Most guidelines suggest shared decision-making rather than routine yearly testing for every man — worth framing that way in-app.",
      },
    ],
  },
];

const SYMPTOMS = [
  { key: "symptom.mouthUlcer", text: "Non-healing mouth ulcer, or a white/red patch inside the mouth" },
  { key: "symptom.hoarseness", text: "Persistent hoarseness of voice or a cough" },
  { key: "symptom.lump", text: "A lump or thickening anywhere — breast, neck, testicle, or elsewhere" },
  { key: "symptom.bleeding", text: "Unusual bleeding or discharge — between periods, after menopause, after intercourse, or blood in urine/sputum" },
  { key: "symptom.bloodStools", text: "Blood in stools, or black/tarry stools" },
  { key: "symptom.stoolRoutine", text: "Change in stool passing routine — new constipation, diarrhoea, or altered frequency lasting beyond a few days" },
  { key: "symptom.bladder", text: "Change in bladder habits" },
  { key: "symptom.swallowing", text: "Difficulty swallowing, or persistent indigestion/acidity" },
  { key: "symptom.weightLoss", text: "Unexplained weight loss" },
  { key: "symptom.fatigue", text: "Persistent fatigue that doesn't improve with rest" },
  { key: "symptom.skinSore", text: "A sore that doesn't heal, or a mole/wart that changes size, shape, or colour" },
  { key: "symptom.pain", text: "Unexplained, persistent pain — abdominal, bone, or otherwise" },
  { key: "symptom.fever", text: "Unexplained fever or night sweats" },
];

const TAB_LABELS: { [key: string]: string } = {
  "women-under40": "Women <40",
  "women-over40": "Women 40+",
  "men-smokers": "Men, smokers",
  "men-nonsmokers-60": "Men 60+",
};

export const CancerScreeningScreen: React.FC<CancerScreeningScreenProps> = ({ onBack }) => {
  const { user, apiUrl, token } = useAuth();
  const { t, language } = useLanguage();

  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  // Navigation State
  const [activeView, setActiveView] = useState<'TEST_LIST' | 'LABS' | 'SLOTS' | 'PAYMENT' | 'TRACKING' | 'REPORT'>('TEST_LIST');

  // Flow Data
  const [selectedTest, setSelectedTest] = useState<TestItem | null>(null);
  const [selectedLab, setSelectedLab] = useState<any>(null);
  const [selectedPrice, setSelectedPrice] = useState<number>(0);
  const [bookingData, setBookingData] = useState<any>(null);
  const [activeBookingId, setActiveBookingId] = useState<string>('');
  const [selectedLabTestId, setSelectedLabTestId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(GROUPS[0].id);
  const [tests, setTests] = useState<TestItem[]>([]);
  const [testsLoading, setTestsLoading] = useState(true);

  // Form state
  const [testName, setTestName] = useState('');
  const [date, setDate] = useState(() => toLocalDateStr());
  const [result, setResult] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HabitLog[]>([]);

  // Educational Breast Video Config
  const [breastVideoConfig, setBreastVideoConfig] = useState<{
    youtubeUrl: string;
    title: string;
    description: string;
    isActive: boolean;
  }>({
    youtubeUrl: 'https://youtu.be/hymu-0jWtdM?si=n8pz91JRuhK4opin',
    title: 'Animated Self Breast Examination Guide',
    description: 'Step-by-step visual animation for monthly breast self-examination and awareness',
    isActive: true
  });
  const [activeVideoModal, setActiveVideoModal] = useState<{ isOpen: boolean; url: string; title?: string }>({
    isOpen: false,
    url: ''
  });

  useEffect(() => {
    const fetchVideoConfig = async () => {
      try {
        const res = await apiFetch(`${apiUrl}/content/educational-videos/breast_self_exam`, { auth: false });
        if (res.ok) {
          const json = await res.json();
          if (json.data) {
            setBreastVideoConfig({
              youtubeUrl: json.data.youtubeUrl || '',
              title: json.data.title || 'Animated Self Breast Examination Guide',
              description: json.data.description || 'Step-by-step visual animation for monthly breast self-examination and awareness',
              isActive: json.data.isActive !== false
            });
          }
        }
      } catch (e) {
        // Fallback to default state
      }
    };
    fetchVideoConfig();
  }, [apiUrl]);

  useEffect(() => {
    if (user?.id) {
      loadHistory();
      if (user.gender === 'Female') {
        if (user.age && user.age >= 40) {
          setActiveTab('women-over40');
        } else {
          setActiveTab('women-under40');
        }
      } else if (user.gender === 'Male') {
        if (user.age && user.age >= 60) {
          setActiveTab('men-nonsmokers-60');
        } else {
          setActiveTab('men-smokers');
        }
      }
    }
    fetchTests();
  }, [user]);

  const fetchTests = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/screening/tests`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setTests(data);
    } catch (err) {
      console.error(err);
    } finally {
      setTestsLoading(false);
    }
  };

  const loadHistory = async () => {
    if (!user?.id) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'CancerScreening', 365);
      setHistory(logs);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete cancer screening log', err);
    }
  };

  const handleSave = async () => {
    if (!user?.id || !testName || !date || !result) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'CancerScreening', {
        testName,
        date,
        result,
        note
      });
      setTestName('');
      setResult('');
      setNote('');
      await loadHistory();
    } catch (err) {
      console.error('Failed to save result', err);
      alert(t('common.saveFailed', 'Could not save. Please check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  };

  const findMatchingDbTest = (tName: string) => {
    const normName = tName.toLowerCase().replace(/s\.\s+/, 'serum ').replace('smear', '').trim();
    return tests.find(t => {
      const dbNorm = t.name.toLowerCase().replace(/s\.\s+/, 'serum ').replace('smear', '').trim();
      return dbNorm.includes(normName) || normName.includes(dbNorm);
    });
  };

  if (activeView === 'LABS' && selectedTest) {
    return <PartnerLabsScreen testId={selectedTest._id || selectedTest.id} testName={selectedTest.name} onBack={() => setActiveView('TEST_LIST')} onSelectLab={(lab, price, labTestId) => { setSelectedLab(lab); setSelectedPrice(price); setSelectedLabTestId(labTestId); setActiveView('SLOTS'); }} />;
  }

  if (activeView === 'SLOTS' && selectedLab) {
    return <BookingSlotScreen lab={selectedLab} testPrice={selectedPrice} onBack={() => setActiveView('LABS')} onContinue={(data) => { setBookingData(data); setActiveView('PAYMENT'); }} />;
  }

  if (activeView === 'PAYMENT' && bookingData && selectedLab && selectedLabTestId) {
    return <PaymentScreen bookingData={bookingData} testPrice={selectedPrice} lab={selectedLab} testId={selectedLabTestId} onBack={() => setActiveView('SLOTS')} onSuccess={(id) => { setActiveBookingId(id); setActiveView('TRACKING'); }} />;
  }

  if (activeView === 'TRACKING' && activeBookingId) {
    return <BookingTrackingScreen bookingId={activeBookingId} onBack={() => setActiveView('TEST_LIST')} onViewReport={(id) => { setActiveBookingId(id); setActiveView('REPORT'); }} />;
  }
  if (activeView === 'REPORT' && activeBookingId) {
    return <ReportViewerScreen bookingId={activeBookingId} onBack={() => setActiveView('TRACKING')} />;
  }

  const activeGroup = GROUPS.find((g) => g.id === activeTab) || GROUPS[0];

  return (
    <div
      className="pb-24 pt-6 px-4 max-w-3xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 space-y-6 transition-colors duration-300"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center gap-4 sub-page-internal-header">
        <button
          onClick={onBack}
          className="h-10 w-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-all"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <span className="text-[10px] font-bold text-slate-400 tracking-[0.14em] uppercase">{t('cancerScreen.tagline', 'Mito Reboot · Cancer Screening')}</span>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 leading-none mt-1">{t('cancerScreen.title', 'Screening Guide by Age & Risk Group')}</h2>
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed bg-white/65 dark:bg-slate-900/65 p-3.5 rounded-2xl border border-slate-200/50 dark:border-slate-800">
        {t('cancerScreen.bannerNotice', "General guidance for adults in India. This isn't personalised medical advice — actual intervals should be set with a treating doctor based on individual and family history.")}
      </p>

      <div className="bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50 dark:from-rose-950/40 dark:via-pink-950/30 dark:to-amber-950/20 border border-rose-200/80 dark:border-rose-900/50 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {t('cancerScreen.hcgBannerTitle', 'Cancer Consultation & Screening')}
              </h4>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {t('cancerScreen.hcgBannerDesc', 'Consult a cancer specialist in your town for clinical evaluations, test recommendations, and expert medical opinions.')}
            </p>
          </div>
        </div>
        <div className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl shadow-xs">
          <span>{t('cancerScreen.hcgBannerBtn', 'Consult a cancer specialist in your town')}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm flex sticky top-0 z-10">
        {GROUPS.map((g) => {
          const isActive = g.id === activeTab;
          return (
            <button
              key={g.id}
              onClick={() => setActiveTab(g.id)}
              className="flex-1 text-center py-3.5 px-2 text-xs font-bold transition-all border-b-3"
              style={{
                borderBottom: `3px solid ${isActive ? g.accent : "transparent"}`,
                color: isActive ? g.accent : "#8A7B5E",
              }}
            >
              {t(g.tabKey, TAB_LABELS[g.id])}
            </button>
          );
        })}
      </div>

      <section
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm"
        style={{ borderLeftWidth: 4, borderLeftColor: activeGroup.accent }}
      >
        <h3 className="text-base font-bold mb-4" style={{ color: activeGroup.accent }}>{t(activeGroup.titleKey, activeGroup.title)}</h3>

        {testsLoading ? (
          <div className="text-center py-6 text-xs font-bold text-slate-405 animate-pulse">{t('cancerScreen.loading', 'Loading tests information...')}</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activeGroup.tests.map((test, idx) => {
              const matchedDbTest = findMatchingDbTest(test.name);
              return (
                <TestRowItem
                  key={idx}
                  test={test}
                  matchedDbTest={matchedDbTest}
                  breastVideoConfig={breastVideoConfig}
                  onOpenVideo={(url, title) => setActiveVideoModal({ isOpen: true, url, title })}
                  onBook={() => {
                    if (matchedDbTest) {
                      setSelectedTest(matchedDbTest);
                      setActiveView('LABS');
                    }
                  }}
                />
              );
            })}
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
        <h3 className="text-sm font-extrabold text-[#5B4A8A] dark:text-indigo-400 uppercase tracking-wider mb-2">{t('cancerScreen.highRiskFamily', 'High genetic risk / strong family history')}</h3>
        <p className="text-xs text-[#4A3E63] dark:text-indigo-350 bg-[#EFE9F5] dark:bg-indigo-950/20 border border-[#DCD0EA] dark:border-indigo-900/30 rounded-2xl p-3.5 leading-relaxed">
          <strong>{t('wholeBodyMri', 'Whole-Body MRI')}</strong> {t('cancerScreen.highRiskNoteDesc', '— yearly, from age 60 — is suggested in addition to the standard screening above for individuals with a known genetic predisposition (e.g. BRCA1/2, Lynch syndrome) or a strong family history of cancer, or anyone otherwise assessed as high-risk. This should be discussed with a genetic counsellor or oncologist rather than done as a routine test for the general population.')}
        </p>
        <div className="mt-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#5B4A8A] text-white text-xs font-bold rounded-xl shadow-xs">
            <span>{t('cancerScreen.hcgConsultRisk', 'Consult a cancer specialist in your town')}</span>
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
        <h3 className="text-sm font-extrabold text-[#A13E2B] dark:text-rose-400 uppercase tracking-wider mb-2">{t('cancerScreen.watchSymptoms', 'Watch for these symptoms')}</h3>
        <div className="text-xs text-[#6B5B3E] dark:text-amber-400 bg-[#F3EAD8] dark:bg-amber-950/20 border border-[#E0D3B8] dark:border-amber-900/30 rounded-2xl p-3.5 font-bold mb-3">
          {t('cancerScreen.ruleOfThumb', "Rule of thumb: if any symptom below lasts more than 3 weeks, consult a doctor — don't wait it out.")}
        </div>
        <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-slate-300 space-y-2">
          {SYMPTOMS.map((s, i) => (
            <li key={i} className="leading-relaxed">{t(s.key, s.text)}</li>
          ))}
        </ul>
      </section>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-3xl p-5">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-4">{t('cancerScreen.alreadyCompleted', 'Already completed this test elsewhere?')}</span>

        <div className="flex flex-col gap-3 mb-4">
          <input
            type="text"
            placeholder={t('testNamePlaceholder', 'Test Name (e.g. PSA, Mammogram)')}
            value={testName}
            onChange={(e) => setTestName(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/30"
          />
          <div className="flex gap-3">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/30"
            />
            <input
              type="text"
              placeholder={t('resultValuePlaceholder', 'Result / Value')}
              value={result}
              onChange={(e) => setResult(e.target.value)}
              className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/30"
            />
          </div>
          <input
            type="text"
            placeholder={t('noteFollowUpPlaceholder', 'Note / Follow up')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/30"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={loading || !testName || !result || !date}
          className="w-full py-3.5 rounded-xl font-bold text-white bg-indigo-500 hover:bg-indigo-600 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
        >
          {loading ? t('cancerScreen.saving', 'Saving...') : <><Save className="h-4 w-4" /> {t('cancerScreen.saveResult', 'Save result')}</>}
        </button>
      </div>

      {history.length > 0 && (
        <div>
          <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase block mb-3">{t('cancerScreen.previousResults', 'Previous Results')}</span>
          <div className="flex flex-col gap-2">
            {history.map((h) => (
              <div key={h.id || (h as any)._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm flex justify-between items-center">
                <div>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Beaker className="h-4 w-4 text-slate-450" /> {h.value.testName}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-450 mt-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {h.value.date ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(h.value.date) ? `${h.value.date}T00:00` : h.value.date).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' }) : ''} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400 block">{h.value.result}</span>
                    {h.value.note && <span className="text-[9px] text-slate-400 dark:text-slate-500 block max-w-[120px] truncate">{h.value.note}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(h.id || (h as any)._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                    title={t('common.delete', 'Delete')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Educational Video Modal */}
      <EducationalVideoModal
        isOpen={activeVideoModal.isOpen}
        onClose={() => setActiveVideoModal({ isOpen: false, url: '' })}
        videoUrl={activeVideoModal.url}
        title={activeVideoModal.title}
      />
    </div>
  );
};

const TestRowItem: React.FC<{
  test: any;
  matchedDbTest: any;
  breastVideoConfig?: any;
  onOpenVideo?: (url: string, title?: string) => void;
  onBook: () => void;
}> = ({ test, matchedDbTest, breastVideoConfig, onOpenVideo, onBook }) => {
  const { t } = useLanguage();
  const [showEvidence, setShowEvidence] = useState(false);

  const isBreastSelfExam = test.nameKey === 'testName.breastSelfExam' || (test.name && test.name.toLowerCase().includes('breast self-exam'));
  const activeVideoUrl = isBreastSelfExam && breastVideoConfig?.isActive && breastVideoConfig?.youtubeUrl
    ? breastVideoConfig.youtubeUrl
    : (test.video?.url || '');
  const activeVideoLabel = isBreastSelfExam && breastVideoConfig?.title
    ? breastVideoConfig.title
    : (test.video ? t(test.video.labelKey, test.video.label) : t('video.breastExamTitle', 'Animated Self Breast Examination Guide'));

  return (
    <div className="py-4 border-b border-slate-100 dark:border-slate-800 last:border-0 animate-in fade-in duration-200">
      <div className="flex justify-between items-baseline gap-2">
        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">{t(test.nameKey, test.name)}</h4>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">{t(test.freqKey, test.freq)}</span>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-350 mt-1 leading-relaxed">{t(test.noteKey, test.note)}</p>

      {/* Animated Video Guide Card */}
      {((test.video && test.video.url) || (isBreastSelfExam && breastVideoConfig?.isActive && breastVideoConfig?.youtubeUrl)) && activeVideoUrl && (
        <div className="mt-2.5 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-rose-50/90 via-pink-50/60 to-rose-50/40 dark:from-rose-950/40 dark:via-pink-950/20 dark:to-slate-900 border border-rose-200/80 dark:border-rose-900/50 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              onClick={() => onOpenVideo?.(activeVideoUrl, activeVideoLabel)}
              className="relative w-16 h-11 sm:w-20 sm:h-13 rounded-xl overflow-hidden bg-slate-900 border border-rose-200/60 dark:border-rose-900/40 shrink-0 shadow-sm cursor-pointer group"
            >
              {getYouTubeThumbnailUrl(activeVideoUrl) ? (
                <img loading="lazy" decoding="async"
                  src={getYouTubeThumbnailUrl(activeVideoUrl)}
                  alt="Thumbnail"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
              ) : null}
              <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                <div className="w-6 h-6 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                  <Play className="w-3 h-3 fill-white ml-0.5" />
                </div>
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[9px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 bg-rose-100/70 dark:bg-rose-900/50 px-1.5 py-0.5 rounded">
                  {t('video.animationBadge', 'Animated Video')}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">· Awareness</span>
              </div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate mt-0.5">
                {activeVideoLabel}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onOpenVideo?.(activeVideoUrl, activeVideoLabel)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-slate-750 transition-colors cursor-pointer shadow-2xs flex items-center gap-1"
            >
              <Play className="w-3 h-3 fill-rose-600 dark:fill-rose-400" />
              <span>{t('watch', 'Watch')}</span>
            </button>
            <a
              href={activeVideoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
              title="Open in YouTube"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {test.evidence && (
        <div className="mt-2.5">
          <button
            onClick={() => setShowEvidence((s) => !s)}
            className="text-[11px] text-[#B08A3E] dark:text-[#d3a950] font-bold focus:outline-none"
          >
            {showEvidence ? t('cancerScreen.clinicalNoteHide', "Hide clinical note ▲") : t('cancerScreen.clinicalNoteShow', "Clinical note ▼")}
          </button>
          {showEvidence && (
            <p className="text-xs text-[#6B5F4A] dark:text-amber-350 bg-[#F3EAD8]/60 dark:bg-amber-950/20 border border-[#E7DECD] dark:border-amber-900/35 rounded-xl p-3 mt-2 leading-relaxed">
              {t(test.evidenceKey, test.evidence)}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {matchedDbTest && (
          <button
            onClick={onBook}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold rounded-lg transition-all shadow-xs"
          >
            {t('cancerScreen.bookAppointmentTest', 'Book Appointment Test')}
          </button>
        )}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 text-xs font-bold rounded-lg shadow-2xs">
          <span>{t('cancerScreen.hcgConsult', 'Consult a cancer specialist in your town')}</span>
        </div>
      </div>
    </div>
  );
};
