import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { 
  BookOpen, Video, HelpCircle, MessageSquare, Send, 
  Lock, ExternalLink, Search, ShieldAlert, 
  Flame, ShieldCheck, Crown, Clock, FileText, GraduationCap,
  ChevronLeft, ChevronRight, ChevronDown, X, PlayCircle, Headphones
} from 'lucide-react';
import { FALLBACK_EDUCATIONAL_VIDEOS } from '../data/educationalLibrarySeeds';
import { sanitizeRichHtml } from '../utils/sanitizeHtml';
import { apiFetch } from '../utils/apiFetch';

export const getPlatformInfo = (url: string) => {
  if (!url) return { name: 'Web Resource', badge: '🌐 Web Resource', actionLabel: 'Open Link' };
  
  if (url.includes('buzzsprout.com')) {
    return { name: 'Buzzsprout', badge: '🎙️ Buzzsprout Podcast', actionLabel: 'Listen on Buzzsprout' };
  }
  if (url.includes('hcgoncology.com')) {
    return { name: 'HCG Oncology', badge: '🏥 HCG Hospital Podcast', actionLabel: 'Listen on HCG' };
  }
  if (url.includes('hopkinsmedicine.org') || url.includes('jhu.edu')) {
    return { name: 'Johns Hopkins', badge: '🎓 Johns Hopkins Medicine', actionLabel: 'Listen on Johns Hopkins' };
  }
  if (url.includes('ndtv.com')) {
    return { name: 'NDTV', badge: '📻 NDTV Lifeline Podcast', actionLabel: 'Listen on NDTV' };
  }
  if (url.includes('apple.com')) {
    return { name: 'Apple Podcasts', badge: '🍎 Apple Podcast', actionLabel: 'Listen on Apple Podcasts' };
  }
  if (url.includes('dana-farber.org')) {
    return { name: 'Dana-Farber', badge: '🎗️ Dana-Farber Institute', actionLabel: 'Listen on Dana-Farber' };
  }
  if (url.includes('mskcc.org')) {
    return { name: 'Memorial Sloan Kettering', badge: '🏛️ MSKCC Podcast', actionLabel: 'Listen on MSKCC' };
  }
  if (url.includes('ascopubs.org')) {
    return { name: 'ASCO', badge: '🔬 ASCO Journal', actionLabel: 'View on ASCO' };
  }
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    return { name: 'YouTube', badge: '▶️ YouTube Video', actionLabel: 'Watch on YouTube' };
  }
  return { name: 'Resource', badge: '🌐 Evidence Resource', actionLabel: 'Watch / Listen' };
};

export const Educational: React.FC = () => {
  const { token, apiUrl } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  
  const [guides, setGuides] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem('mitoreboot_cached_educational_videos');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Failed to parse cached videos:', e);
    }
    return FALLBACK_EDUCATIONAL_VIDEOS;
  });
  const [faqs, setFaqs] = useState<any[]>([]);
  const [isPaidUser, setIsPaidUser] = useState<boolean>(false);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [activeGuideContent, setActiveGuideContent] = useState<any | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'guides' | 'videos' | 'faqs' | 'support'>('all');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [supportForm, setSupportForm] = useState({ name: '', email: '', question: '' });
  const [supportStatus, setSupportStatus] = useState<string | null>(null);

  // Video Link Filtering Controls
  const [videoFilterCategory, setVideoFilterCategory] = useState<'all' | 'damage' | 'repair'>('all');
  const [videoAccessFilter, setVideoAccessFilter] = useState<'all' | 'free' | 'pro'>('all');
  const [videoSearchTerm, setVideoSearchTerm] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');

  useEffect(() => {
    fetchMaterials();
  }, [token, apiUrl]);

  const fetchMaterials = async () => {
    try {
      // Check user subscription status (paid users vs free / trial)
      if (token) {
        try {
          const subRes = await apiFetch(`${apiUrl}/subscriptions/current`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (subRes.ok) {
            const subData = await subRes.json();
            const sub = subData.subscription;
            const isPaid = !!(
              sub &&
              sub.status !== 'trialing' &&
              (sub.status === 'active' || sub.status === 'cancelled') &&
              new Date(sub.endDate) > new Date()
            );
            setIsPaidUser(isPaid);
          }
        } catch (subErr) {
          console.error('Failed to verify subscription for educational videos:', subErr);
        }
      }

      // Fetch guides
      const guidesRes = await apiFetch(`${apiUrl}/guides`, { auth: false });
      if (guidesRes.ok) {
        const guidesData = await guidesRes.json();
        setGuides(guidesData);
      }

      // Fetch videos (uncached so admin updates to paid/free, topics, or URLs reflect immediately)
      const videosRes = await apiFetch(`${apiUrl}/videos?_t=${Date.now()}`, { auth: false });
      if (videosRes.ok) {
        const videosData = await videosRes.json();
        if (Array.isArray(videosData) && videosData.length > 0) {
          setVideos(videosData);
          try {
            localStorage.setItem('mitoreboot_cached_educational_videos', JSON.stringify(videosData));
          } catch (storageErr) {
            console.error('Failed to cache educational videos:', storageErr);
          }
        }
      }
      // Fetch FAQs
      const faqsRes = await apiFetch(`${apiUrl}/faqs?platform=App`, { auth: false });
      if (faqsRes.ok) {
        const faqsData = await faqsRes.json();
        setFaqs(faqsData);
      }
    } catch (err) {
      console.error('Failed to load educational materials:', err);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupportStatus(null);
    try {
      const response = await apiFetch(`${apiUrl}/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supportForm)
      });
      const data = await response.json();
      if (response.ok) {
        showToast('Question submitted successfully!', 'success');
        setSupportStatus('Question submitted! Our team will email you back soon.');
        setSupportForm({ name: '', email: '', question: '' });
      } else {
        showToast(data.message || 'Error submitting question.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('An error occurred. Please try again.', 'error');
    }
  };

  const handleReadGuide = async (guideId: string) => {
    try {
      const response = await apiFetch(`${apiUrl}/guides/${guideId}`, { auth: false });
      if (response.ok) {
        const data = await response.json();
        setActiveGuideContent(data);
        setActiveGuideId(guideId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const localizeEducationText = (text: string) => {
    if (!text) return text;
    const mapping: Record<string, string> = {
      'Optimal Fasting Window Tips': t('learn.optimalFastingTitle', 'Optimal Fasting Window Tips'),
      'Understanding Glycaemic Index (GI)': t('learn.understandingGiTitle', 'Understanding Glycaemic Index (GI)'),
      'How to Attach and Pair Abbott CGM Sensor': t('learn.cgmSensorTitle', 'Optimal Nutrition & Glucose Balance'),
      'A step-by-step video guide explaining sensor application, cleaning the skin site, and scanning to activate.': t('learn.cgmSensorDesc', 'Educational guide on balancing meals and understanding glycemic response.'),
      'CGM GUIDE': t('learn.cgmGuideBadge', 'Nutrition Guide'),
      'DIET': t('foodLog.diet', 'Diet')
    };
    return mapping[text] || text;
  };

  // Distinct topics list for dropdown
  const availableTopics = useMemo(() => {
    const topicSet = new Set<string>();
    videos.forEach((v) => {
      if (v.topic) topicSet.add(v.topic);
    });
    return Array.from(topicSet);
  }, [videos]);

  // Filtered video links
  const filteredVideos = useMemo(() => {
    return videos.filter((vid) => {
      // Category filter
      if (videoFilterCategory === 'damage') {
        const cat = (vid.category || '').toUpperCase();
        if (!cat.includes('DAMAGE')) return false;
      } else if (videoFilterCategory === 'repair') {
        const cat = (vid.category || '').toUpperCase();
        if (!cat.includes('REPAIR')) return false;
      }

      // Access filter (Free vs Pro Only)
      const isPaidOnly = vid.isPaidOnly === true || vid.isPaidOnly === 'true' || vid.isPaidOnly === 1 || Boolean(vid.isPaidOnly);
      if (videoAccessFilter === 'free' && isPaidOnly) return false;
      if (videoAccessFilter === 'pro' && !isPaidOnly) return false;

      // Topic filter
      if (selectedTopic !== 'all') {
        if (vid.topic !== selectedTopic) return false;
      }

      // Search query filter
      if (videoSearchTerm.trim()) {
        const query = videoSearchTerm.toLowerCase();
        const inTitle = (vid.title || '').toLowerCase().includes(query);
        const inDesc = (vid.description || '').toLowerCase().includes(query);
        const inTopic = (vid.topic || '').toLowerCase().includes(query);
        const inSpeaker = (vid.speaker || '').toLowerCase().includes(query);
        const inFocus = (vid.focus || '').toLowerCase().includes(query);
        if (!inTitle && !inDesc && !inTopic && !inSpeaker && !inFocus) return false;
      }

      return true;
    });
  }, [videos, videoFilterCategory, videoAccessFilter, selectedTopic, videoSearchTerm]);

  // Group filtered videos by topic
  const topicGroups = useMemo(() => {
    const map = new Map<string, {
      topicNumber: number;
      topic: string;
      category: string;
      focus: string;
      resources: any[];
    }>();

    filteredVideos.forEach((vid) => {
      const topicKey = vid.topic || 'General';
      if (!map.has(topicKey)) {
        map.set(topicKey, {
          topicNumber: vid.topicNumber || 0,
          topic: topicKey,
          category: vid.category || 'DAMAGE – REDUCE THE LOAD',
          focus: vid.focus || vid.description || '',
          resources: []
        });
      }
      const group = map.get(topicKey)!;
      if (!group.focus && (vid.focus || vid.description)) {
        group.focus = vid.focus || vid.description;
      }
      if (!group.topicNumber && vid.topicNumber) {
        group.topicNumber = vid.topicNumber;
      }
      group.resources.push(vid);
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.topicNumber && b.topicNumber) return a.topicNumber - b.topicNumber;
      const aOrder = a.resources[0]?.order || 0;
      const bOrder = b.resources[0]?.order || 0;
      return aOrder - bOrder;
    });
  }, [filteredVideos]);

  const CARD = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const pillCls = (active: boolean) =>
    `shrink-0 whitespace-nowrap h-9 px-4 rounded-full text-[13px] font-semibold transition-colors border ${
      active
        ? 'bg-primary text-white border-primary'
        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
    }`;
  const segCls = (active: boolean, activeText: string) =>
    `flex-1 whitespace-nowrap h-8 px-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
      active ? `bg-white dark:bg-slate-700 shadow-sm ${activeText}` : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
    }`;
  const SectionHeader: React.FC<{ icon: React.ReactNode; tint: string; title: string; caption?: string; right?: React.ReactNode }> = ({ icon, tint, title, caption, right }) => (
    <div className="flex items-center gap-3 mb-3">
      <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">{title}</h3>
        {caption && <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{caption}</p>}
      </div>
      {right}
    </div>
  );

  return (
    <div className="pb-24 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen transition-colors duration-300">
      {/* Page header */}
      <div className={`${CARD} p-4 mb-4 flex items-center gap-3`}>
        <div className="h-11 w-11 rounded-xl bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300 flex items-center justify-center shrink-0">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">{t('learn.pageTitle', 'Learn')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{t('learn.pageCaption', 'Guides, videos and answers to help you understand your health')}</p>
        </div>
      </div>

      {/* Category selector */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
        <button
          onClick={() => { setActiveCategory('all'); setActiveGuideId(null); }}
          className={pillCls(activeCategory === 'all' && !activeGuideId)}
        >
          {t('common.viewAll')}
        </button>
        <button
          onClick={() => { setActiveCategory('guides'); setActiveGuideId(null); }}
          className={pillCls(activeCategory === 'guides' && !activeGuideId)}
        >
          {t('learn.guides', 'Guides')}
        </button>
        <button
          onClick={() => { setActiveCategory('videos'); setActiveGuideId(null); }}
          className={pillCls(activeCategory === 'videos' && !activeGuideId)}
        >
          {t('learn.videos', 'Video Links')}
        </button>
        <button
          onClick={() => { setActiveCategory('faqs'); setActiveGuideId(null); }}
          className={pillCls(activeCategory === 'faqs' && !activeGuideId)}
        >
          {t('modals.faq', 'FAQs')}
        </button>
        <button
          onClick={() => { setActiveCategory('support'); setActiveGuideId(null); }}
          className={pillCls(activeCategory === 'support' && !activeGuideId)}
        >
          {t('modals.helpSupport', 'Support')}
        </button>
      </div>

      {/* Guide Detail Modal / Sub-view */}
      {activeGuideId && activeGuideContent ? (
        <div className={`${CARD} p-5`}>
          <button
            onClick={() => setActiveGuideId(null)}
            className="inline-flex items-center gap-1 h-9 px-3 -ml-1 mb-4 rounded-xl text-sm font-semibold text-primary hover:bg-blue-50 dark:hover:bg-blue-500/10 whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{t('nav.back')}</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap">
              <FileText className="h-3 w-3" />
              {localizeEducationText(activeGuideContent.category)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              <Clock className="h-3.5 w-3.5" />
              {activeGuideContent.readTime} {t('learn.minRead', 'min read')}
            </span>
          </div>
          <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mt-3 mb-4 leading-snug">{localizeEducationText(activeGuideContent.title)}</h3>

          <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line space-y-4">
            {activeGuideContent.content}
          </div>
        </div>
      ) : (
        /* Grid Listings */
        <div className="space-y-6">
          {/* Guide list */}
          {(activeCategory === 'all' || activeCategory === 'guides') && (
            <div>
              <SectionHeader
                icon={<BookOpen className="h-5 w-5" />}
                tint="bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300"
                title={t('profile.educationCenter', 'Health & Diet Guides')}
                caption={t('learn.guidesCaption', 'Short reads from our care team')}
              />

              {guides.length === 0 ? (
                <div className={`${CARD} p-6 text-center`}>
                  <div className="mx-auto h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2">
                    <FileText className="h-5 w-5" />
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{t('common.noDataFound', 'No guide documents available.')}</p>
                </div>
              ) : (
                <div className={`${CARD} divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden`}>
                  {guides.map((guide) => (
                    <div
                      key={guide._id}
                      onClick={() => handleReadGuide(guide._id)}
                      className="flex items-center gap-3 p-3 min-h-[72px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="h-12 w-12 rounded-xl bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300 flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">{localizeEducationText(guide.title)}</h4>
                        <div className="mt-1 flex items-center gap-2 min-w-0">
                          <span className="rounded-full bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap truncate max-w-[60%]">
                            {localizeEducationText(guide.category)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            <Clock className="h-3.5 w-3.5" />
                            {guide.readTime} {t('learn.minRead', 'min read')}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Educational Video Links Section */}
          {(activeCategory === 'all' || activeCategory === 'videos') && (
            <div>
              <SectionHeader
                icon={<Video className="h-5 w-5" />}
                tint="bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                title={t('learn.videoTutorials', 'Educational Video Links')}
                caption={t('learn.libraryCaption', 'MitoReboot podcast & video learning library')}
                right={
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300 px-2.5 py-0.5 text-[11px] font-medium">
                    {filteredVideos.length} {t('learn.linksCount', 'links')}
                  </span>
                }
              />

              {/* Search & Topic Selector Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                <div className="sm:col-span-2 relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={videoSearchTerm}
                    onChange={(e) => setVideoSearchTerm(e.target.value)}
                    placeholder={t('learn.searchPlaceholder', 'Search topics, clinicians, podcasts...')}
                    className="w-full h-11 pl-10 pr-10 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                  />
                  {videoSearchTerm && (
                    <button
                      onClick={() => setVideoSearchTerm('')}
                      aria-label={t('learn.clearSearch', 'Clear search')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div>
                  <select
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    className="w-full h-11 px-3 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-slate-800 dark:text-slate-100 font-medium truncate"
                  >
                    <option value="all">{t('learn.allTopics', 'All topics')} ({availableTopics.length})</option>
                    {availableTopics.map((top) => (
                      <option key={top} value={top}>
                        {top}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Subcategory Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-2 -mx-4 px-4 no-scrollbar">
                <button
                  onClick={() => setVideoFilterCategory('all')}
                  className={`shrink-0 whitespace-nowrap h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors border ${
                    videoFilterCategory === 'all'
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {t('learn.allCount', 'All')} ({videos.length})
                </button>
                <button
                  onClick={() => setVideoFilterCategory('damage')}
                  className={`shrink-0 whitespace-nowrap h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors border inline-flex items-center gap-1.5 ${
                    videoFilterCategory === 'damage'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-rose-50/70 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 border-rose-200/80 dark:border-rose-500/25'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{t('learn.damageFilter', 'Damage (reduce load)')}</span>
                </button>
                <button
                  onClick={() => setVideoFilterCategory('repair')}
                  className={`shrink-0 whitespace-nowrap h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors border inline-flex items-center gap-1.5 ${
                    videoFilterCategory === 'repair'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-emerald-50/70 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/25'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t('learn.repairFilter', 'Repair (build defence)')}</span>
                </button>
              </div>

              {/* Access Control Filter (Free/Trial vs Pro Exclusive) */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl mb-4">
                <button
                  onClick={() => setVideoAccessFilter('all')}
                  className={segCls(videoAccessFilter === 'all', 'text-slate-900 dark:text-white')}
                >
                  {t('learn.accessAll', 'All')}
                </button>
                <button
                  onClick={() => setVideoAccessFilter('free')}
                  className={segCls(videoAccessFilter === 'free', 'text-emerald-600 dark:text-emerald-400')}
                >
                  <span className="truncate">{t('learn.accessFree', 'Free & trial')}</span>
                </button>
                <button
                  onClick={() => setVideoAccessFilter('pro')}
                  className={segCls(videoAccessFilter === 'pro', 'text-amber-600 dark:text-amber-400')}
                >
                  <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">{t('learn.accessPro', 'Pro only')}</span>
                </button>
              </div>

              {/* Educational Video Topics & Resources (Mirrors MitoReboot Damage & Repair Library Doc) */}
              <div className="space-y-4">
                {topicGroups.length === 0 ? (
                  <div className={`${CARD} p-6 text-center`}>
                    <div className="mx-auto h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2">
                      <Search className="h-5 w-5" />
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{t('common.noDataFound', 'No educational video links match your filter.')}</p>
                    <button
                      onClick={() => { setVideoFilterCategory('all'); setVideoSearchTerm(''); setSelectedTopic('all'); setVideoAccessFilter('all'); }}
                      className="mt-3 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-primary whitespace-nowrap hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {t('learn.resetFilters', 'Reset filters')}
                    </button>
                  </div>
                ) : (
                  topicGroups.map((group) => {
                    const isDamage = (group.category || '').toUpperCase().includes('DAMAGE');
                    return (
                      <div
                        key={group.topic}
                        className={`${CARD} overflow-hidden`}
                      >
                        {/* Topic Header */}
                        <div className="p-4 pb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                              isDamage
                                ? 'bg-rose-50/70 text-rose-700 border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25'
                                : 'bg-emerald-50/70 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25'
                            }`}>
                              {isDamage ? <Flame className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                              {isDamage ? t('learn.damageBadge', 'Damage · reduce load') : t('learn.repairBadge', 'Repair · build defence')}
                            </span>
                            {group.topicNumber ? (
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                {t('learn.topicLabel', 'Topic')} {group.topicNumber}
                              </span>
                            ) : null}
                          </div>

                          {/* Topic Title & Scientific Focus */}
                          <h4 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                            {group.topicNumber ? `${group.topicNumber}. ` : ''}{group.topic}
                          </h4>
                          {group.focus && (
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{t('learn.focusLabel', 'Focus')}: </span>
                              {group.focus}
                            </p>
                          )}
                        </div>

                        {/* Curated Resources List */}
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                          {group.resources.map((res, rIdx) => {
                            const isPaidOnly = res.isPaidOnly === true || res.isPaidOnly === 'true';
                            const isLocked = isPaidOnly && !isPaidUser;
                            const platform = getPlatformInfo(res.url);
                            const isVideo = platform.name === 'YouTube';

                            if (isLocked) {
                              return (
                                <div
                                  key={res._id || `res-${group.topicNumber || 0}-${rIdx}`}
                                  className="p-3 bg-amber-50/40 dark:bg-amber-500/5"
                                >
                                  <div className="flex items-start gap-3">
                                    <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25 flex items-center justify-center shrink-0">
                                      <Lock className="h-5 w-5" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 mb-1 min-w-0">
                                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25 px-2 py-0.5 rounded-full">
                                          <Lock className="w-3 h-3" />
                                          <span>{t('learn.premiumChip', 'Premium')}</span>
                                        </span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                          {platform.name}
                                        </span>
                                      </div>
                                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 leading-snug line-clamp-2 select-none">
                                        {res.title}
                                      </p>
                                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                                        {t('learn.premiumHint', 'Subscribe to access the full podcast or video')}
                                      </p>
                                      {/* Subscribe / Unlock CTA Button */}
                                      <button
                                        onClick={() => window.dispatchEvent(new CustomEvent('navigateToTab', { detail: 'Subscription' }))}
                                        className="mt-2.5 inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap active:scale-95 transition-all"
                                      >
                                        <Crown className="w-4 h-4" />
                                        <span>{t('learn.subscribeUnlock', 'Subscribe to unlock')}</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <a
                                key={res._id || `res-${group.topicNumber || 0}-${rIdx}`}
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${res.title} (${platform.actionLabel})`}
                                className="flex items-center gap-3 p-3 min-h-[72px] hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 transition-colors"
                              >
                                <span className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${
                                  isVideo ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300'
                                }`}>
                                  {isVideo ? <PlayCircle className="h-5 w-5" /> : <Headphones className="h-5 w-5" />}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <span className="flex items-center gap-1.5 mb-0.5 min-w-0">
                                    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                      isVideo ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
                                    }`}>
                                      {isVideo ? t('learn.typeVideo', 'Video') : t('learn.typeAudio', 'Podcast')}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">{platform.name}</span>
                                    {res.isPaidOnly && isPaidUser && (
                                      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-label="Premium" />
                                    )}
                                  </span>
                                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">
                                    {res.title}
                                  </span>
                                </div>
                                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Medical Disclaimer Banner */}
              <div className="mt-4 px-1 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{t('learn.safeguardsTitle', 'Clinical & editorial safeguards')}: </span>
                  {t('learn.safeguardsBody', 'This educational library contains vetted podcasts, video resources, and scientific discussions across the Damage and Repair frameworks. Lifestyle and fasting practices during active cancer therapy require individualized supervision by your treating oncology medical team.')}
                </p>
              </div>
            </div>
          )}

          {/* FAQs list */}
          {(activeCategory === 'all' || activeCategory === 'faqs') && (
            <div>
              <SectionHeader
                icon={<HelpCircle className="h-5 w-5" />}
                tint="bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300"
                title={t('modals.faq', 'Frequently Asked Questions')}
              />
              {faqs.length === 0 ? (
                <div className={`${CARD} p-6 text-center`}>
                  <div className="mx-auto h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2">
                    <HelpCircle className="h-5 w-5" />
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{t('common.noDataFound', 'No FAQs available.')}</p>
                </div>
              ) : (
                <div className={`${CARD} divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden`}>
                  {faqs.map((faq) => {
                    const isOpen = openFaqId === faq._id;
                    return (
                      <div key={faq._id}>
                        <button
                          onClick={() => setOpenFaqId(isOpen ? null : faq._id)}
                          className="w-full flex justify-between items-center gap-3 px-4 py-3 min-h-[48px] text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors focus:outline-none"
                        >
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{faq.question}</span>
                          <ChevronDown className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isOpen && (
                          <div
                            className="px-4 pb-4 pt-0 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line"
                            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(faq.answer) }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Support Ticket form */}
          {activeCategory === 'support' && (
            <div className={`${CARD} p-4`}>
              <SectionHeader
                icon={<MessageSquare className="h-5 w-5" />}
                tint="bg-blue-50 text-primary dark:bg-blue-500/15 dark:text-blue-300"
                title={t('modals.helpSupport', 'Ask Support')}
              />
              {supportStatus && (
                <div className="mb-4 p-3 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm font-medium rounded-xl border border-emerald-200/80 dark:border-emerald-500/25">
                  {supportStatus}
                </div>
              )}
              <form onSubmit={handleSupportSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{t('profile.fullName', 'Your Name')}</label>
                  <input type="text" required value={supportForm.name} onChange={e => setSupportForm({...supportForm, name: e.target.value})} className="w-full h-11 px-3 border border-slate-200 dark:border-slate-800 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{t('profile.emailAddress', 'Email')}</label>
                  <input type="email" required value={supportForm.email} onChange={e => setSupportForm({...supportForm, email: e.target.value})} className="w-full h-11 px-3 border border-slate-200 dark:border-slate-800 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{t('common.details', 'Question')}</label>
                  <textarea required value={supportForm.question} onChange={e => setSupportForm({...supportForm, question: e.target.value})} className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-xl text-sm h-32 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary" />
                </div>
                <button type="submit" className="w-full h-11 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl flex justify-center items-center gap-2 whitespace-nowrap">
                  <Send className="h-4 w-4" />
                  <span>{t('common.submit', 'Submit Question')}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
