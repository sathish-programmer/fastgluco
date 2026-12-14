import React, { useState, useEffect } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import {
  Plus,
  Trash2,
  Edit
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';
import { EmptyRow, LoadingRow } from '../components/ui/TableStates';


export interface FaqsViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
}

export const FaqsView: React.FC<FaqsViewProps> = ({ apiUrl, token, admin }) => {
  const [faqs, setFaqs] = useState<any[]>([]);
  const [faqsLoading, setFaqsLoading] = useState(true);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqForm, setFaqForm] = useState({
    question: '',
    answer: '',
    platform: 'Both' as any,
    category: 'General',
    isActive: true,
    order: 0
  });
  // --- FAQs API ---
  const fetchFaqs = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/faqs`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setFaqs(await res.json());
    } catch (e) { console.error(e); }
    finally { setFaqsLoading(false); }
  };
  const handleFaqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingFaqId ? 'PUT' : 'POST';
      const endpoint = editingFaqId ? `${apiUrl}/admin/faqs/${editingFaqId}` : `${apiUrl}/admin/faqs`;
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(faqForm)
      });
      if (response.ok) {
        setShowFaqModal(false);
        setEditingFaqId(null);
        setFaqForm({ question: '', answer: '', platform: 'Both', category: 'General', isActive: true, order: 0 });
        fetchFaqs();
      }
    } catch (e) { console.error(e); }
  };
  const handleDeleteFaq = async (id: string) => {
    if (!confirm('Delete this FAQ?')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/faqs/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
      if (response.ok) fetchFaqs();
    } catch (e) { console.error(e); }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchFaqs();
    }
  }, [token, admin]);

  return (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Dynamic FAQs</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage frequently asked questions for both Website and App.</p>
                </div>
                <button
                  onClick={() => { setEditingFaqId(null); setFaqForm({ question: '', answer: '', platform: 'Both', category: 'General', isActive: true, order: 0 }); setShowFaqModal(true); }}
                  className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                >
                  <Plus className="h-4.5 w-4.5" />
                  <span>Add FAQ</span>
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                    <tr>
                      <th className="px-6 py-4">Question</th>
                      <th className="px-6 py-4">Platform</th>
                      <th className="px-6 py-4">Category</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                    {faqsLoading && faqs.length === 0 && <LoadingRow colSpan={5} text="Loading FAQs..." />}
                    {!faqsLoading && faqs.length === 0 && <EmptyRow colSpan={5} text="No FAQs yet. Add one." />}
                    {faqs.map(f => (
                      <tr key={f._id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-4 text-slate-800"><div className="w-64 truncate">{f.question}</div></td>
                        <td className="px-6 py-4"><span className="bg-blue-50 text-primary px-2 py-1 rounded text-xs">{f.platform}</span></td>
                        <td className="px-6 py-4">{f.category}</td>
                        <td className="px-6 py-4">{f.isActive ? 'Active' : 'Inactive'}</td>
                        <td className="px-6 py-4 text-center">
                          <button onClick={() => { setEditingFaqId(f._id); setFaqForm({ question: f.question, answer: f.answer, platform: f.platform, category: f.category, isActive: f.isActive, order: f.order }); setShowFaqModal(true); }} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500"><Edit className="h-4.5 w-4.5" /></button>
                          <button onClick={() => handleDeleteFaq(f._id)} className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400"><Trash2 className="h-4.5 w-4.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {showFaqModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-2xl w-full shadow-lg">
                    <h3 className="text-base font-bold text-slate-800 mb-4">{editingFaqId ? 'Edit FAQ' : 'Add FAQ'}</h3>
                    <form onSubmit={handleFaqSubmit} className="space-y-4">
                      <div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Question</label><input type="text" required value={faqForm.question} onChange={e => setFaqForm({ ...faqForm, question: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" /></div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Answer</label>
                        <ReactQuill
                          theme="snow"
                          value={faqForm.answer}
                          onChange={value => setFaqForm({ ...faqForm, answer: value })}
                          className="bg-white rounded-xl overflow-hidden border border-slate-200"
                          style={{ height: '220px', marginBottom: '45px' }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Platform</label><select value={faqForm.platform} onChange={e => setFaqForm({ ...faqForm, platform: e.target.value as any })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"><option value="App">App</option><option value="Website">Website</option><option value="Both">Both</option></select></div>
                        <div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category</label><input type="text" required value={faqForm.category} onChange={e => setFaqForm({ ...faqForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" /></div>
                      </div>
                      <div className="flex space-x-3 pt-2">
                        <button type="button" onClick={() => setShowFaqModal(false)} className="flex-1 py-2 bg-slate-100 rounded-xl font-semibold">Cancel</button>
                        <button type="submit" className="flex-1 py-2 bg-primary text-white font-bold rounded-xl">Save FAQ</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
  );
};
