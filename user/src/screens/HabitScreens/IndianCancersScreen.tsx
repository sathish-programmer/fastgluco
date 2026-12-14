import React, { useState, useEffect } from 'react';
import { ArrowLeft, Play, X, PieChart as PieIcon } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { apiFetch } from '../../utils/apiFetch';

interface CancerVideo {
  _id: string;
  title: string;
  description?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  displayOrder: number;
}

interface CancerData {
  _id: string;
  name: string;
  percentage: number;
  riskFactors: string[];
  description: string;
  videos: CancerVideo[];
}

interface IndianCancersScreenProps {
  onBack: () => void;
}

const maleColors = ["#1F6F6B", "#2C8C86", "#4AABA3", "#7FC4BD", "#B7DED8", "#64748B"];
const femaleColors = ["#8B2F5C", "#B23A6E", "#D14E82", "#E27FA6", "#F0B4CC", "#64748B"];

const getYoutubeEmbedUrl = (url: string) => {
  if (url.includes('youtube.com/watch?v=')) {
    return url.replace('watch?v=', 'embed/').split('&')[0];
  }
  if (url.includes('youtu.be/')) {
    return url.replace('youtu.be/', 'youtube.com/embed/').split('?')[0];
  }
  return url;
};

const getYoutubeThumbnailUrl = (url: string) => {
  if (!url) return '';
  let videoId = '';
  try {
    const cleanUrl = url.trim();
    if (cleanUrl.includes('youtube.com') || cleanUrl.includes('youtu.be')) {
      if (cleanUrl.includes('watch?v=')) {
        const parts = cleanUrl.split('watch?v=');
        if (parts[1]) {
          videoId = parts[1].split('&')[0];
        }
      } else if (cleanUrl.includes('embed/')) {
        const parts = cleanUrl.split('embed/');
        if (parts[1]) {
          videoId = parts[1].split('?')[0];
        }
      } else if (cleanUrl.includes('youtu.be/')) {
        const parts = cleanUrl.split('youtu.be/');
        if (parts[1]) {
          videoId = parts[1].split('?')[0];
        }
      } else if (cleanUrl.includes('shorts/')) {
        const parts = cleanUrl.split('shorts/');
        if (parts[1]) {
          videoId = parts[1].split('?')[0];
        }
      }
    }
  } catch (e) {
    console.error(e);
  }
  videoId = videoId.trim();
  if (videoId && videoId.length === 11) {
    return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  }
  return '';
};

export const IndianCancersScreen: React.FC<IndianCancersScreenProps> = ({ onBack }) => {
  const { apiUrl, token } = useAuth();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{ men: CancerData[]; women: CancerData[] }>({ men: [], women: [] });
  const [activeTab, setActiveTab] = useState<'Men' | 'Women'>('Men');
  const [activePieIndex, setActivePieIndex] = useState<number>(0);
  const [activeVideo, setActiveVideo] = useState<CancerVideo | null>(null);
  const [imageErrors, setImageErrors] = useState<{[key: string]: boolean}>({});

  const resolveThumbnail = (thumbnailUrl: string, videoUrl: string) => {
    const ytThumbFromThumb = getYoutubeThumbnailUrl(thumbnailUrl);
    if (ytThumbFromThumb) return ytThumbFromThumb;
    if (thumbnailUrl) {
      return thumbnailUrl.startsWith('/uploads/') ? `${(apiUrl || '').replace(/\/api\/?$/, '')}${thumbnailUrl}` : thumbnailUrl;
    }
    const ytThumbFromVideo = getYoutubeThumbnailUrl(videoUrl);
    if (ytThumbFromVideo) return ytThumbFromVideo;
    return '';
  };

  useEffect(() => {
    const fetchCancers = async () => {
      try {
        const res = await apiFetch(`${apiUrl}/cancer-screening/indian-cancers`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchCancers();
  }, [apiUrl, token]);

  const currentList = activeTab === 'Men' ? data.men : data.women;
  const currentColors = activeTab === 'Men' ? maleColors : femaleColors;
  const currentAccent = activeTab === 'Men' ? '#4AABA3' : '#D14E82';

  const selectedCancer = currentList[activePieIndex] || currentList[0];

  const renderVideoPlayer = (url: string, title: string) => {
    if (url.startsWith('/uploads/')) {
      const baseUrl = (apiUrl || '').replace(/\/api\/?$/, '');
      const fullUrl = `${baseUrl}${url}`;
      return (
        <video controls className="w-full aspect-video rounded-2xl bg-black" poster={activeVideo?.thumbnailUrl ? `${baseUrl}${activeVideo.thumbnailUrl}` : undefined}>
          <source src={fullUrl} type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      );
    }
    return (
      <iframe
        title={title}
        src={getYoutubeEmbedUrl(url)}
        allowFullScreen
        className="w-full aspect-video rounded-2xl border-none"
      />
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 text-sm text-slate-500 dark:text-slate-400">
        {t('common.loading', 'Loading Indian Cancers & Risks data...')}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 px-4 max-w-2xl mx-auto space-y-4 font-sans text-slate-800 dark:text-slate-100 transition-colors duration-300">
      
      {/* Header */}
      <div
        className="sticky top-0 z-20 -mx-4 flex items-center gap-3 border-b border-slate-200/70 bg-white px-4 pb-3 dark:border-slate-800 dark:bg-slate-900 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button onClick={onBack} aria-label={t('common.back', 'Back')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('indianCancersTitle', 'Indian Cancers & Risks')}</h1>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('indianCancersSub', 'Understand common cancers in India and their associated risk factors.')}</p>
        </div>
      </div>

      {/* Tab Buttons */}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1 dark:bg-slate-800">
        <button
          onClick={() => { setActiveTab('Men'); setActivePieIndex(0); }}
          className={`h-9 whitespace-nowrap rounded-full text-sm font-semibold transition-all ${
            activeTab === 'Men' 
              ? 'bg-white text-teal-600 shadow-sm dark:bg-slate-700 dark:text-teal-300' 
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          {t('men', 'Men')}
        </button>
        <button
          onClick={() => { setActiveTab('Women'); setActivePieIndex(0); }}
          className={`h-9 whitespace-nowrap rounded-full text-sm font-semibold transition-all ${
            activeTab === 'Women' 
              ? 'bg-white text-pink-600 shadow-sm dark:bg-slate-700 dark:text-pink-300' 
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          {t('women', 'Women')}
        </button>
      </div>

      {/* Donut Chart Card */}
      {currentList.length > 0 && (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-10 w-10 rounded-xl shrink-0 items-center justify-center bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              <PieIcon className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('incidenceShare', 'Top Cancer Sites Share')}</h2>
          </div>
          
          <div className="w-full h-56 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={currentList}
                  dataKey="percentage"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={2}
                  stroke="transparent"
                  onMouseEnter={(_, i) => setActivePieIndex(i)}
                  activeIndex={activePieIndex}
                >
                  {currentList.map((_, i) => (
                    <Cell
                      key={i}
                      fill={currentColors[i % currentColors.length]}
                      className="cursor-pointer focus:outline-none"
                      style={{
                        filter: activePieIndex === i ? 'drop-shadow(0px 4px 8px rgba(0,0,0,0.15))' : 'none'
                      }}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => [`${v}%`]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-[28px] font-semibold leading-none tabular-nums text-slate-900 dark:text-slate-100">{selectedCancer?.percentage}%</span>
              <span className="mt-1 max-w-[110px] truncate text-xs text-slate-500 dark:text-slate-400">{t(`cancer.${selectedCancer?.name}`, selectedCancer?.name)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Detail and Risk Factors Card */}
      {selectedCancer && (
        <div className="space-y-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
          <div>
            <span className="text-xs font-medium" style={{ color: currentAccent }}>{t('indianCancers.selectedSite', 'Selected Site')}</span>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t(`cancer.${selectedCancer.name}`, selectedCancer.name)}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t(`cancerDesc.${selectedCancer.name}`, selectedCancer.description)}</p>
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-900 dark:text-slate-100">{t('indianCancers.majorRiskFactors', 'Major Risk Factors')}</span>
            <div className="flex flex-wrap gap-1.5">
              {selectedCancer.riskFactors.map((factor, idx) => (
                <span key={idx} className="rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
                  {t(`cancerRisk.${factor}`, factor)}
                </span>
              ))}
            </div>
          </div>

          {/* Video Card in User App if configured */}
          {selectedCancer.videos && selectedCancer.videos.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{t('indianCancers.watchAwarenessVideos', 'Watch Awareness Videos')}</span>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/70 dark:divide-slate-800 dark:border-slate-800">
                {selectedCancer.videos.map((video) => (
                  <button
                    key={video._id}
                    onClick={() => setActiveVideo(video)}
                    className="flex min-h-12 w-full items-center gap-3 bg-white p-3 text-left transition-colors hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    <div className="relative w-16 h-12 rounded-lg bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {resolveThumbnail(video.thumbnailUrl || '', video.videoUrl) && !imageErrors[video._id] ? (
                        <img 
                          src={resolveThumbnail(video.thumbnailUrl || '', video.videoUrl)} 
                          alt="" 
                          loading="lazy" 
                          className="w-full h-full object-cover" 
                          onError={() => setImageErrors(prev => ({ ...prev, [video._id]: true }))}
                        />
                      ) : (
                        <Play className="h-5 w-5 text-slate-500 fill-slate-500" />
                      )}
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <div className="h-6 w-6 rounded-full bg-white/90 flex items-center justify-center shadow">
                          <Play className="h-3 w-3 text-slate-900 fill-slate-900 ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{video.title}</h4>
                      {video.description && (
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{video.description}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Legend for quickly switching */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <span className="block px-4 pb-2 pt-4 text-base font-semibold text-slate-900 dark:text-slate-100">{t('indianCancers.siteDistribution', 'Indian Cancer Site Distribution')}</span>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {currentList.map((c, i) => (
            <button
              key={c._id || c.name}
              onClick={() => setActivePieIndex(i)}
              className={`flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                activePieIndex === i 
                  ? 'bg-slate-50 font-semibold dark:bg-slate-800/60' 
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="h-3 w-3 rounded-full shrink-0" style={{ background: currentColors[i % currentColors.length] }}></div>
                <span className="truncate text-sm text-slate-700 dark:text-slate-300">{t(`cancer.${c.name}`, c.name)}</span>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: activePieIndex === i ? currentAccent : undefined }}>{c.percentage}%</span>
            </button>
          ))}
        </div>
      </div>

      {/* Attribution & Disclaimer */}
      <div className="px-1">
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          <strong className="text-slate-700 dark:text-slate-300">{t('indianCancers.dataAttribution', 'Data Attribution:')}</strong> {t('indianCancers.dataAttributionDesc', 'New case estimates based on IARC / GLOBOCAN 2024 India Fact Sheet.')}
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          <strong className="text-slate-700 dark:text-slate-300">{t('indianCancers.disclaimer', 'Disclaimer:')}</strong> {t('indianCancers.disclaimerDesc', 'Tobacco use (smoked and chewed) is the single largest preventable driver of cancer in India, contributing heavily to oral, lung, and oesophageal cancers. Cervical cancer is highly preventable through HPV vaccination and regular screening. Percentages reflect the share of new cases within each sex, not absolute risk.')}
        </p>
      </div>

      {/* Video Modal Player */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl border border-slate-800 relative">
            <button
              onClick={() => setActiveVideo(null)}
              aria-label={t('common.close', 'Close')}
              className="absolute top-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 hover:bg-black/60 text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="p-4 pt-12 space-y-4">
              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black">
                {renderVideoPlayer(activeVideo.videoUrl, activeVideo.title)}
              </div>
              <div className="px-2 pb-2">
                <h3 className="text-sm font-semibold text-white">{activeVideo.title}</h3>
                {activeVideo.description && (
                  <p className="text-xs text-slate-400 mt-1">{activeVideo.description}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
