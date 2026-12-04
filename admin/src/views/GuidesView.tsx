import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';


export interface GuidesViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
}

export const GuidesView: React.FC<GuidesViewProps> = ({ apiUrl, token, admin }) => {
  const [guides, setGuides] = useState<any[]>([]);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [editingGuideId, setEditingGuideId] = useState<string | null>(null);
  const [guideForm, setGuideForm] = useState({
    title: '',
    content: '',
    category: 'Diet',
    readTime: 5
  });
  const fetchGuides = async () => {
    try {
      const res = await fetch(`${apiUrl}/guides`);
      if (res.ok) setGuides(await res.json());
    } catch (e) {
      console.error(e);
    }
  };
  const handleGuideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingGuideId ? 'PUT' : 'POST';
      const endpoint = editingGuideId ? `${apiUrl}/admin/guides/${editingGuideId}` : `${apiUrl}/admin/guides`;

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(guideForm)
      });

      if (response.ok) {
        setShowGuideModal(false);
        setEditingGuideId(null);
        setGuideForm({ title: '', content: '', category: 'Diet', readTime: 5 });
        fetchGuides();
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeleteGuide = async (guideId: string) => {
    if (!confirm('Delete this guide?')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/guides/${guideId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) fetchGuides();
    } catch (e) {
      console.error(e);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchGuides();
    }
  }, [token, admin]);

  return (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Educational Guide Articles</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Write guidelines and diet recommendations in plain text/markdown.</p>
                </div>
                <button
                  onClick={() => { setEditingGuideId(null); setGuideForm({ title: '', content: '', category: 'Diet', readTime: 5 }); setShowGuideModal(true); }}
                  className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                >
                  <Plus className="h-4.5 w-4.5" />
                  <span>Create Guide</span>
                </button>
              </div>

              {/* Guides Grid */}
              <div className="grid grid-cols-2 gap-6">
                {guides.length === 0 ? (
                  <div className="col-span-2 text-center p-8 bg-white border border-slate-200 rounded-2xl text-sm text-slate-400">No guides configured.</div>
                ) : (
                  guides.map((g) => (
                    <div key={g._id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-soft flex flex-col justify-between h-56">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-[10px] font-bold text-secondary bg-secondary-light/50 px-2 py-0.5 rounded-full">{g.category}</span>
                          <span className="text-[10px] font-semibold text-slate-400">{g.readTime} min read</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-800 line-clamp-1">{g.title}</h4>
                        <p className="text-xs text-slate-400 font-medium mt-2 line-clamp-3 leading-relaxed">{g.content}</p>
                      </div>
                      <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100 mt-4">
                        <button
                          onClick={() => { setEditingGuideId(g._id); setGuideForm({ title: g.title, content: g.content, category: g.category, readTime: g.readTime }); setShowGuideModal(true); }}
                          className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-lg"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteGuide(g._id)}
                          className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-danger rounded-lg"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Guide Modal Form */}
              {showGuideModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-xl w-full shadow-lg">
                    <h3 className="text-base font-bold text-slate-800 mb-4">{editingGuideId ? 'Update Guide Article' : 'Create Guide Article'}</h3>
                    <form onSubmit={handleGuideSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Title</label>
                        <input
                          type="text"
                          required
                          value={guideForm.title}
                          onChange={(e) => setGuideForm({ ...guideForm, title: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Content (Markdown / Text)</label>
                        <textarea
                          required
                          value={guideForm.content}
                          onChange={(e) => setGuideForm({ ...guideForm, content: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium h-48 focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="Write content..."
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category</label>
                          <input
                            type="text"
                            required
                            value={guideForm.category}
                            onChange={(e) => setGuideForm({ ...guideForm, category: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Read Time (minutes)</label>
                          <input
                            type="number"
                            required
                            value={guideForm.readTime}
                            onChange={(e) => setGuideForm({ ...guideForm, readTime: parseInt(e.target.value, 10) || 5 })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                          />
                        </div>
                      </div>

                      <div className="flex space-x-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowGuideModal(false)}
                          className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl font-semibold text-sm"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl text-sm"
                        >
                          Save Guide
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
  );
};
