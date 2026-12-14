import React, { useState, useEffect } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import {
  Plus,
  Trash2,
  Edit,
  Save
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';
import { toPaymentConfigPayload } from '../utils/paymentConfig';


export interface FoundersViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
  paymentConfig: any;
  setPaymentConfig: React.Dispatch<React.SetStateAction<any>>;
  savingPaymentConfig: boolean;
  setSavingPaymentConfig: React.Dispatch<React.SetStateAction<boolean>>;
  fetchPaymentConfig: () => Promise<void>;
}

export const FoundersView: React.FC<FoundersViewProps> = ({ apiUrl, token, admin, paymentConfig, setPaymentConfig, savingPaymentConfig, setSavingPaymentConfig, fetchPaymentConfig }) => {
  const [founders, setFounders] = useState<any[]>([]);
  const [showFounderModal, setShowFounderModal] = useState(false);
  const [editingFounderId, setEditingFounderId] = useState<string | null>(null);
  const [founderForm, setFounderForm] = useState({
    name: '',
    role: '',
    background: '',
    workDone: '',
    achievements: '',
    tryingToSolve: '',
    videoUrl: ''
  });
  // --- FOUNDERS API ---
  const fetchFounders = async () => {
    try {
      const res = await fetch(`${apiUrl}/founders`);
      if (res.ok) setFounders(await res.json());
    } catch (e) {
      console.error(e);
    }
  };
  const handleFounderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingFounderId ? 'PUT' : 'POST';
      const endpoint = editingFounderId ? `${apiUrl}/admin/founders/${editingFounderId}` : `${apiUrl}/admin/founders`;

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(founderForm)
      });

      if (response.ok) {
        setShowFounderModal(false);
        setEditingFounderId(null);
        setFounderForm({
          name: '',
          role: '',
          background: '',
          workDone: '',
          achievements: '',
          tryingToSolve: '',
          videoUrl: ''
        });
        fetchFounders();
      } else {
        const data = await response.json();
        alert(data.message || 'Error saving founder.');
      }
    } catch (e) {
      console.error(e);
      alert('Error saving founder.');
    }
  };
  const handleDeleteFounder = async (id: string) => {
    if (!confirm('Are you sure you want to delete this founder?')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/founders/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        fetchFounders();
      } else {
        const data = await response.json();
        alert(data.message || 'Error deleting founder.');
      }
    } catch (e) {
      console.error(e);
      alert('Error deleting founder.');
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchFounders();
      fetchPaymentConfig();
    }
  }, [token, admin]);

  return (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Founders Management</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage details and YouTube video links of your company's founders.</p>
                </div>
                <button
                  onClick={() => {
                    setEditingFounderId(null);
                    setFounderForm({
                      name: '',
                      role: '',
                      background: '',
                      workDone: '',
                      achievements: '',
                      tryingToSolve: '',
                      videoUrl: ''
                    });
                    setShowFounderModal(true);
                  }}
                  className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                >
                  <Plus className="h-4.5 w-4.5" />
                  <span>Add Founder</span>
                </button>
              </div>

              {/* A Note from the Founder Card */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                      👑
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-800">A Note from the Founder</h3>
                      <p className="text-xs text-slate-400 font-medium">
                        Official message from Dr. Krithikaa Sekar displayed in the mobile app & website.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setSavingPaymentConfig(true);
                      try {
                        const res = await fetch(`${apiUrl}/admin/payments/config`, {
                          method: 'PUT',
                          headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                          },
                          body: JSON.stringify(toPaymentConfigPayload(paymentConfig))
                        });
                        if (res.ok) {
                          alert('Founder Note updated successfully!');
                          fetchPaymentConfig();
                        } else {
                          const data = await res.json();
                          alert(data.message || 'Failed to update founder note.');
                        }
                      } catch (e) {
                        console.error(e);
                        alert('Error updating founder note.');
                      } finally {
                        setSavingPaymentConfig(false);
                      }
                    }}
                    disabled={savingPaymentConfig || !paymentConfig}
                    className="bg-primary hover:bg-primary-dark disabled:opacity-50 text-white font-extrabold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer self-start sm:self-auto"
                  >
                    <Save className="h-4 w-4" />
                    <span>{savingPaymentConfig ? 'Saving...' : 'Save Founder Note'}</span>
                  </button>
                </div>

                {paymentConfig ? (
                  <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[220px]">
                    <ReactQuill
                      theme="snow"
                      value={paymentConfig.founderNote !== undefined ? paymentConfig.founderNote : ''}
                      onChange={(val) => setPaymentConfig({ ...paymentConfig, founderNote: val })}
                      placeholder="Enter Note from the Founder..."
                    />
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 font-semibold py-4 text-center">Loading configuration...</div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {founders.length === 0 ? (
                  <div className="col-span-full text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">
                    No founders found. Click "Add Founder" to create one.
                  </div>
                ) : (
                  founders.map(f => (
                    <div key={f._id} className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="text-lg font-bold text-slate-800">{f.name}</h3>
                            <p className="text-xs font-semibold text-primary">{f.role}</p>
                          </div>
                          <div className="flex space-x-1">
                            <button
                              onClick={() => {
                                setEditingFounderId(f._id);
                                setFounderForm({
                                  name: f.name,
                                  role: f.role,
                                  background: f.background,
                                  workDone: f.workDone,
                                  achievements: f.achievements,
                                  tryingToSolve: f.tryingToSolve,
                                  videoUrl: f.videoUrl || ''
                                });
                                setShowFounderModal(true);
                              }}
                              className="p-2 hover:bg-slate-100 rounded-xl text-slate-500 transition-colors"
                            >
                              <Edit className="h-4.5 w-4.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteFounder(f._id)}
                              className="p-2 hover:bg-red-50 rounded-xl text-slate-400 hover:text-red-500 transition-colors"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2 text-xs text-slate-600">
                          <p><strong>Background:</strong> {f.background?.length > 150 ? f.background.slice(0, 150) + '...' : f.background}</p>
                          <p><strong>Work Done:</strong> {f.workDone?.length > 150 ? f.workDone.slice(0, 150) + '...' : f.workDone}</p>
                          {f.videoUrl && (
                            <div className="mt-3 p-2 bg-slate-50 rounded-xl border border-slate-100 flex items-center space-x-2 text-[11px] text-slate-500">
                              <span className="text-red-500">🎥</span>
                              <span className="truncate max-w-[280px] font-mono">{f.videoUrl}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {showFounderModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-2xl w-full shadow-lg my-8">
                    <h3 className="text-base font-bold text-slate-800 mb-4">{editingFounderId ? 'Edit Founder' : 'Add Founder'}</h3>
                    <form onSubmit={handleFounderSubmit} className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Name</label>
                          <input
                            type="text"
                            required
                            value={founderForm.name}
                            onChange={e => setFounderForm({ ...founderForm, name: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Role / Designation</label>
                          <input
                            type="text"
                            required
                            value={founderForm.role}
                            onChange={e => setFounderForm({ ...founderForm, role: e.target.value })}
                            placeholder="e.g. Co-Founder & Chief Medical Officer"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Background Bio</label>
                        <textarea
                          required
                          rows={3}
                          value={founderForm.background}
                          onChange={e => setFounderForm({ ...founderForm, background: e.target.value })}
                          placeholder="Explain the founder's background, education, and credentials..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Work Done</label>
                        <textarea
                          required
                          rows={3}
                          value={founderForm.workDone}
                          onChange={e => setFounderForm({ ...founderForm, workDone: e.target.value })}
                          placeholder="Describe their past and current work, research, or clinical experience..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Achievements</label>
                        <textarea
                          required
                          rows={3}
                          value={founderForm.achievements}
                          onChange={e => setFounderForm({ ...founderForm, achievements: e.target.value })}
                          placeholder="List their major milestones, awards, or recognized contributions..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">What are we trying to solve?</label>
                        <textarea
                          required
                          rows={3}
                          value={founderForm.tryingToSolve}
                          onChange={e => setFounderForm({ ...founderForm, tryingToSolve: e.target.value })}
                          placeholder="Explain the vision/problems the founder is dedicated to solving with this platform..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">YouTube / Video URL (Optional)</label>
                        <input
                          type="url"
                          value={founderForm.videoUrl}
                          onChange={e => setFounderForm({ ...founderForm, videoUrl: e.target.value })}
                          placeholder="e.g. https://www.youtube.com/watch?v=..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                        />
                      </div>

                      <div className="flex space-x-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowFounderModal(false)}
                          className="flex-1 py-2.5 bg-slate-100 text-slate-600 rounded-xl font-semibold hover:bg-slate-200 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2.5 bg-primary text-white font-bold rounded-xl hover:bg-primary-dark transition-colors"
                        >
                          Save Founder
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
  );
};
