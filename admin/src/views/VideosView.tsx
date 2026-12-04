import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Edit,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';
import { getEmbedUrl, getPlatformLabel } from '../utils/media';


export interface VideosViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
}

export const VideosView: React.FC<VideosViewProps> = ({ apiUrl, token, admin }) => {
  const [videos, setVideos] = useState<any[]>([]);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    url: '',
    thumbnailUrl: '',
    category: 'DAMAGE – REDUCE THE LOAD',
    topic: 'Stress',
    topicNumber: 1,
    focus: '',
    speaker: '',
    duration: '',
    takeaways: '' as string | string[],
    practicalAction: '',
    order: 0,
    targetPlatform: 'Both' as any,
    isPaidOnly: false
  });
  const [adminVideoFilterCat, setAdminVideoFilterCat] = useState<'all' | 'damage' | 'repair'>('all');
  const [adminVideoSearch, setAdminVideoSearch] = useState<string>('');
  const [adminVideoTopic, setAdminVideoTopic] = useState<string>('all');
  const [isSeedingVideos, setIsSeedingVideos] = useState<boolean>(false);
  const fetchVideos = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/videos?_t=${Date.now()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        setVideos(await res.json());
      } else {
        const pubRes = await fetch(`${apiUrl}/videos?_t=${Date.now()}`);
        if (pubRes.ok) setVideos(await pubRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleSeedLibraryVideos = async () => {
    if (!confirm('Sync/update all 57 curated learning resources from the MitoReboot Damage & Repair Podcast and Video Library?')) return;
    setIsSeedingVideos(true);
    try {
      const response = await fetch(`${apiUrl}/admin/videos/seed-library`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ overwrite: false })
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message || 'Educational library seeded successfully!');
        fetchVideos();
      } else {
        alert(data.message || 'Failed to seed library.');
      }
    } catch (e: any) {
      console.error(e);
      alert('Error seeding library: ' + e.message);
    } finally {
      setIsSeedingVideos(false);
    }
  };
  const handleVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingVideoId ? 'PUT' : 'POST';
      const endpoint = editingVideoId ? `${apiUrl}/admin/videos/${editingVideoId}` : `${apiUrl}/admin/videos`;

      const payload = {
        ...videoForm,
        takeaways: typeof videoForm.takeaways === 'string'
          ? videoForm.takeaways.split('\n').map((s: string) => s.trim()).filter(Boolean)
          : videoForm.takeaways
      };

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setShowVideoModal(false);
        setEditingVideoId(null);
        setVideoForm({
          title: '',
          description: '',
          url: '',
          thumbnailUrl: '',
          category: 'DAMAGE – REDUCE THE LOAD',
          topic: 'Stress',
          topicNumber: 1,
          focus: '',
          speaker: '',
          duration: '',
          takeaways: '',
          practicalAction: '',
          order: 0,
          targetPlatform: 'Both' as any,
          isPaidOnly: false
        });
        fetchVideos();
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeleteVideo = async (videoId: string) => {
    if (!confirm('Delete this video?')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/videos/${videoId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) fetchVideos();
    } catch (e) {
      console.error(e);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchVideos();
    }
  }, [token, admin]);

  return (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Educational Video Links</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">
                    Curate and manage 57 learning resources across Damage (Reduce the Load) and Repair (Build the Defence).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSeedLibraryVideos}
                    disabled={isSeedingVideos}
                    className="bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-bold px-3.5 py-2 rounded-xl text-xs flex items-center space-x-1.5 shadow-xs transition-all disabled:opacity-50"
                    title="Seed or update the 57 learning resources from MitoReboot Podcast & Video Library"
                  >
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    <span>{isSeedingVideos ? 'Syncing Library...' : 'Sync MitoReboot Library (57)'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingVideoId(null);
                      setVideoForm({
                        title: '',
                        description: '',
                        url: '',
                        thumbnailUrl: '',
                        category: 'DAMAGE – REDUCE THE LOAD',
                        topic: 'Stress',
                        topicNumber: 1,
                        focus: '',
                        speaker: '',
                        duration: '20 min',
                        takeaways: '',
                        practicalAction: '',
                        order: videos.length + 1,
                        targetPlatform: 'Both' as any,
                        isPaidOnly: false
                      });
                      setShowVideoModal(true);
                    }}
                    className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                  >
                    <Plus className="h-4.5 w-4.5" />
                    <span>Add Video Link</span>
                  </button>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
                {/* Category Selector Tabs */}
                <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto">
                  <button
                    onClick={() => setAdminVideoFilterCat('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                      adminVideoFilterCat === 'all'
                        ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    All ({videos.length})
                  </button>
                  <button
                    onClick={() => setAdminVideoFilterCat('damage')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                      adminVideoFilterCat === 'damage'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    <span>Damage (Reduce Load)</span>
                  </button>
                  <button
                    onClick={() => setAdminVideoFilterCat('repair')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                      adminVideoFilterCat === 'repair'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    <span>Repair (Build Defence)</span>
                  </button>
                </div>

                {/* Search & Topic filter */}
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <div className="relative flex-1 md:w-64">
                    <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={adminVideoSearch}
                      onChange={(e) => setAdminVideoSearch(e.target.value)}
                      placeholder="Search title, speaker, mechanism..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary font-medium"
                    />
                  </div>

                  <select
                    value={adminVideoTopic}
                    onChange={(e) => setAdminVideoTopic(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary font-bold text-slate-700"
                  >
                    <option value="all">All Topics</option>
                    {Array.from(new Set(videos.map((v) => v.topic).filter(Boolean))).sort().map((t: any) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Videos Listing Grid */}
              {(() => {
                const filtered = videos.filter((vid) => {
                  if (adminVideoFilterCat === 'damage' && !(vid.category || '').toUpperCase().includes('DAMAGE')) return false;
                  if (adminVideoFilterCat === 'repair' && !(vid.category || '').toUpperCase().includes('REPAIR')) return false;
                  if (adminVideoTopic !== 'all' && vid.topic !== adminVideoTopic) return false;
                  if (adminVideoSearch.trim()) {
                    const q = adminVideoSearch.toLowerCase();
                    const match = (vid.title || '').toLowerCase().includes(q)
                      || (vid.speaker || '').toLowerCase().includes(q)
                      || (vid.topic || '').toLowerCase().includes(q)
                      || (vid.description || '').toLowerCase().includes(q);
                    if (!match) return false;
                  }
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="text-center p-12 bg-white border border-slate-200 rounded-2xl text-sm text-slate-400">
                      No educational video links found. Click "Sync MitoReboot Library (57)" above to seed the library.
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filtered.map((vid) => {
                      const isDamage = (vid.category || '').toUpperCase().includes('DAMAGE');
                      const isDirectYt = vid.url && /youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\//.test(vid.url) && !vid.url.includes('/results?search_query=');
                      const isCollection = !!vid.isCollection || (vid.url && vid.url.includes('/results?search_query='));

                      return (
                        <div key={vid._id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-soft flex flex-col justify-between hover:shadow-md transition-all">
                          {isDirectYt ? (
                            <div className="aspect-video w-full bg-slate-100 relative">
                              <iframe src={getEmbedUrl(vid.url)} className="w-full h-full border-none" title={vid.title} />
                              {vid.isPaidOnly && (
                                <div className="absolute top-2 right-2 bg-slate-900/80 backdrop-blur-md text-amber-300 text-[10px] font-black px-2.5 py-1 rounded-lg border border-amber-400/30 flex items-center gap-1 shadow-md">
                                  <span>👑 Paid Only</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className={`p-4 border-b flex items-center justify-between ${isDamage ? 'bg-rose-50/50 border-rose-100' : 'bg-emerald-50/50 border-emerald-100'}`}>
                              <div className="flex items-center gap-2">
                                <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${isDamage ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                  {vid.order || '▶'}
                                </span>
                                <div>
                                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">{getPlatformLabel(vid.url)}</span>
                                  <span className="text-xs font-bold text-slate-700">{vid.topic || 'General'}</span>
                                </div>
                              </div>
                              <a
                                href={vid.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs"
                              >
                                <span>Preview Link</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}

                          <div className="p-4 flex-1 flex flex-col">
                            <div className="flex items-center gap-1.5 flex-wrap mb-2">
                              <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                isDamage
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}>
                                {isDamage ? 'Damage' : 'Repair'}
                              </span>

                              {vid.topic && (
                                <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                                  {vid.topic}
                                </span>
                              )}

                              {isCollection ? (
                                <span className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                                  📚 Curated Collection
                                </span>
                              ) : vid.duration ? (
                                <span className="text-[10px] font-semibold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">
                                  ⏱️ {vid.duration}
                                </span>
                              ) : null}

                              {vid.isPaidOnly ? (
                                <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                  👑 Pro Only
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  Free
                                </span>
                              )}
                            </div>

                            <h4 className="text-sm font-bold text-slate-800 leading-snug">{vid.title}</h4>
                            
                            {vid.speaker && (
                              <p className="text-[11px] font-bold text-primary mt-1">🎙️ {vid.speaker}</p>
                            )}

                            {vid.focus ? (
                              <p className="text-xs text-slate-600 font-medium mt-1.5 leading-relaxed">
                                <span className="font-bold text-slate-700">Focus: </span>
                                {vid.focus}
                              </p>
                            ) : vid.description ? (
                              <p className="text-xs text-slate-500 font-medium mt-1.5 leading-relaxed line-clamp-3">
                                {vid.description}
                              </p>
                            ) : null}

                            {vid.practicalAction && (
                              <div className="mt-2.5 p-2 bg-sky-50 rounded-xl border border-sky-100 text-[11px] text-sky-800 font-medium">
                                <span className="font-bold">⚡ Action: </span>{vid.practicalAction}
                              </div>
                            )}
                          </div>

                          <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                            <span className="text-[10px] font-semibold text-slate-400">Platform: {vid.targetPlatform || 'Both'}</span>
                            <div className="flex space-x-1">
                              <button
                                onClick={() => {
                                  setEditingVideoId(vid._id);
                                  setVideoForm({
                                    title: vid.title,
                                    description: vid.description || '',
                                    url: vid.url,
                                    thumbnailUrl: vid.thumbnailUrl || '',
                                    category: vid.category || 'DAMAGE – REDUCE THE LOAD',
                                    topic: vid.topic || 'Stress',
                                    topicNumber: vid.topicNumber || 1,
                                    focus: vid.focus || '',
                                    speaker: vid.speaker || '',
                                    duration: vid.duration || '',
                                    takeaways: Array.isArray(vid.takeaways) ? vid.takeaways.join('\n') : (vid.takeaways || ''),
                                    practicalAction: vid.practicalAction || '',
                                    order: vid.order || 0,
                                    targetPlatform: vid.targetPlatform || 'Both',
                                    isPaidOnly: !!vid.isPaidOnly
                                  });
                                  setShowVideoModal(true);
                                }}
                                className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors"
                                title="Edit"
                              >
                                <Edit className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteVideo(vid._id)}
                                className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-danger rounded-lg transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Video Modal Form */}
              {showVideoModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-lg w-full shadow-xl my-8">
                    <h3 className="text-base font-bold text-slate-800 mb-4">
                      {editingVideoId ? 'Edit Educational Video Link' : 'Add Educational Video Link'}
                    </h3>
                    <form onSubmit={handleVideoSubmit} className="space-y-3.5 max-h-[80vh] overflow-y-auto pr-1">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Title *</label>
                        <input
                          type="text"
                          required
                          value={videoForm.title}
                          onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                          placeholder="Resource title, episode or clinical lecture"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        <div className="col-span-1">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category *</label>
                          <input
                            type="text"
                            required
                            list="adminCategoriesList"
                            value={videoForm.category}
                            onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })}
                            placeholder="DAMAGE / REPAIR"
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:ring-1 focus:ring-primary truncate"
                          />
                          <datalist id="adminCategoriesList">
                            <option value="DAMAGE – REDUCE THE LOAD" />
                            <option value="REPAIR – BUILD THE DEFENCE" />
                            <option value="General Health" />
                          </datalist>
                        </div>
                        <div className="col-span-1">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Topic *</label>
                          <input
                            type="text"
                            required
                            list="adminTopicsList"
                            value={videoForm.topic}
                            onChange={(e) => setVideoForm({ ...videoForm, topic: e.target.value })}
                            placeholder="e.g. Stress"
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:ring-1 focus:ring-primary"
                          />
                          <datalist id="adminTopicsList">
                            {Array.from(new Set(videos.map((v) => v.topic).filter(Boolean))).map((t: any) => (
                              <option key={t} value={t} />
                            ))}
                          </datalist>
                        </div>
                        <div className="col-span-1">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Topic #</label>
                          <input
                            type="number"
                            value={videoForm.topicNumber || ''}
                            onChange={(e) => setVideoForm({ ...videoForm, topicNumber: Number(e.target.value) || 1 })}
                            placeholder="1 to 19"
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        <div className="col-span-1">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Order #</label>
                          <input
                            type="number"
                            value={videoForm.order || ''}
                            onChange={(e) => setVideoForm({ ...videoForm, order: Number(e.target.value) || 1 })}
                            placeholder="1, 2, 3..."
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Scientific Focus (Mechanism / Explanation)</label>
                        <input
                          type="text"
                          value={videoForm.focus}
                          onChange={(e) => setVideoForm({ ...videoForm, focus: e.target.value })}
                          placeholder="e.g. Cortisol, sympathetic activation, inflammation, immune surveillance and cancer."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Speaker / Podcast / Source</label>
                          <input
                            type="text"
                            value={videoForm.speaker}
                            onChange={(e) => setVideoForm({ ...videoForm, speaker: e.target.value })}
                            placeholder="e.g. Dr. Vishal Rao, Dana-Farber"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Duration</label>
                          <input
                            type="text"
                            value={videoForm.duration}
                            onChange={(e) => setVideoForm({ ...videoForm, duration: e.target.value })}
                            placeholder="e.g. 25 min"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Video / Podcast URL *</label>
                        <input
                          type="text"
                          required
                          value={videoForm.url}
                          onChange={(e) => setVideoForm({ ...videoForm, url: e.target.value })}
                          placeholder="https://www.youtube.com/... or discovery link"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-primary font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Description / Focus</label>
                        <textarea
                          value={videoForm.description}
                          onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
                          placeholder="Scientific focus areas, mechanisms, or biological context..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium h-20 focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                          Key Clinical Takeaways (1 bullet per line)
                        </label>
                        <textarea
                          value={videoForm.takeaways as string}
                          onChange={(e) => setVideoForm({ ...videoForm, takeaways: e.target.value })}
                          placeholder="Enter 3 key takeaways, one on each line..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium h-20 focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Practical Lifestyle Action</label>
                        <input
                          type="text"
                          value={videoForm.practicalAction}
                          onChange={(e) => setVideoForm({ ...videoForm, practicalAction: e.target.value })}
                          placeholder="e.g. Incorporate daily 15-minute box breathing before bed."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      {/* Access Control: Paid Users Only vs All Users Checkbox */}
                      <div className={`p-3 rounded-2xl border transition-all ${videoForm.isPaidOnly
                        ? 'bg-amber-50/80 border-amber-300 ring-1 ring-amber-300/40'
                        : 'bg-slate-50 border-slate-200'
                        }`}>
                        <label className="flex items-start gap-3 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={videoForm.isPaidOnly}
                            onChange={(e) => setVideoForm({ ...videoForm, isPaidOnly: e.target.checked })}
                            className="mt-0.5 h-4.5 w-4.5 rounded-md border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-800">Paid Users Only Access</span>
                              {videoForm.isPaidOnly ? (
                                <span className="text-[9px] font-black uppercase tracking-wider bg-amber-500 text-white px-2 py-0.5 rounded-full">
                                  👑 Pro Exclusive
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                  Free for All
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium mt-1 leading-relaxed">
                              {videoForm.isPaidOnly
                                ? 'Only active paid subscribers can access this link in the app.'
                                : 'Accessible to all app members, including free and trial users.'}
                            </p>
                          </div>
                        </label>
                      </div>

                      <div className="flex space-x-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowVideoModal(false)}
                          className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl font-semibold text-xs text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl text-xs shadow-soft"
                        >
                          Save Video Link
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
  );
};
