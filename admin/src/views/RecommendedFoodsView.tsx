import React, { useState, useEffect } from 'react';
import {
  Utensils,
  Search,
  Plus,
  Trash2,
  Edit
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';


export interface RecommendedFoodsViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  debouncedSearchQuery: string;
}

export const RecommendedFoodsView: React.FC<RecommendedFoodsViewProps> = ({ apiUrl, token, admin, searchQuery, setSearchQuery, debouncedSearchQuery }) => {
  const [recFoods, setRecFoods] = useState<any[]>([]);
  const [recFoodPagination, setRecFoodPagination] = useState({ total: 0, page: 1, limit: 10, pages: 1 });
  const [showRecFoodModal, setShowRecFoodModal] = useState(false);
  const [editingRecFoodId, setEditingRecFoodId] = useState<string | null>(null);
  const [recFoodForm, setRecFoodForm] = useState({
    category: 'Millet/Grains',
    productName: '',
    image: '',
    nutritionDetails: '',
    ingredients: '',
    pesticideInfo: '',
    certifications: '',
    doctorNotes: '',
    status: 'active'
  });
  const fetchRecFoods = async (page = 1) => {
    try {
      const res = await fetch(`${apiUrl}/admin/recommended-foods?page=${page}&limit=${recFoodPagination.limit}&search=${encodeURIComponent(searchQuery)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setRecFoods(Array.isArray(data) ? data : []);
        setRecFoodPagination({ total: data.length || 0, page: 1, pages: 1, limit: 100 });
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleSearchRecFoods = () => { fetchRecFoods(1); };
  const handleRecFoodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const endpoint = editingRecFoodId ? `${apiUrl}/admin/recommended-foods/${editingRecFoodId}` : `${apiUrl}/admin/recommended-foods`;
      const method = editingRecFoodId ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(recFoodForm)
      });
      if (res.ok) {
        setShowRecFoodModal(false);
        fetchRecFoods(recFoodPagination.page);
      } else {
        alert('Failed to save recommended food');
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeleteRecFood = async (id: string) => {
    if (!window.confirm('Delete recommended food?')) return;
    try {
      const res = await fetch(`${apiUrl}/admin/recommended-foods/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchRecFoods(recFoodPagination.page);
    } catch (e) {
      console.error(e);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchRecFoods(1);
    }
  }, [token, admin, debouncedSearchQuery]);

  return (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Doctor Recommended Foods</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage clean food recommendations for patients.</p>
                </div>
                <div className="flex space-x-3">
                  <div className="relative w-64">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                      <Search className="h-4 w-4" />
                    </span>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchRecFoods()}
                      placeholder="Search recommended foods..."
                      className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:primary text-sm bg-white"
                    />
                  </div>
                  <button
                    onClick={() => {
                      setEditingRecFoodId(null);
                      setRecFoodForm({ category: 'Millet/Grains', productName: '', image: '', nutritionDetails: '', ingredients: '', pesticideInfo: '', certifications: '', doctorNotes: '', status: 'active' });
                      setShowRecFoodModal(true);
                    }}
                    className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                  >
                    <Plus className="h-4.5 w-4.5" />
                    <span>Add Product</span>
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                    <tr>
                      <th className="px-6 py-4">Image & Product</th>
                      <th className="px-6 py-4">Category</th>
                      <th className="px-6 py-4">Pesticide Info</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                    {!recFoods || recFoods.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-slate-400">No recommended foods added.</td>
                      </tr>
                    ) : (
                      recFoods.map((f) => (
                        <tr key={f._id} className="hover:bg-slate-50/50">
                          <td className="px-6 py-4 font-bold text-slate-800 flex items-center space-x-3">
                            <div className="relative w-10 h-10 shrink-0 rounded bg-slate-100 border border-slate-200">
                              {f.image && (
                                <img
                                  src={f.image}
                                  alt={f.productName}
                                  className="absolute inset-0 w-full h-full object-cover rounded z-10"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              )}
                              <div className="absolute inset-0 flex items-center justify-center">
                                <Utensils className="h-4 w-4 text-slate-300" />
                              </div>
                            </div>
                            <span>{f.productName}</span>
                          </td>
                          <td className="px-6 py-4"><span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded text-xs font-bold border border-emerald-100">{f.category}</span></td>
                          <td className="px-6 py-4 text-xs text-slate-500 max-w-[200px] truncate">{f.pesticideInfo || '--'}</td>
                          <td className="px-6 py-4 text-slate-500">
                            {f.status === 'active' ? <span className="bg-green-50 text-success px-2 py-0.5 rounded text-[10px] font-bold border border-green-100">Active</span> : <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-[10px] font-bold border border-slate-200">Inactive</span>}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex justify-center space-x-2">
                              <button
                                onClick={() => {
                                  setEditingRecFoodId(f._id);
                                  setRecFoodForm({
                                    category: f.category, productName: f.productName, image: f.image, nutritionDetails: f.nutritionDetails, ingredients: f.ingredients, pesticideInfo: f.pesticideInfo, certifications: f.certifications, doctorNotes: f.doctorNotes, status: f.status
                                  });
                                  setShowRecFoodModal(true);
                                }}
                                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-primary transition-all"
                              >
                                <Edit className="h-4.5 w-4.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteRecFood(f._id)}
                                className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-danger transition-all"
                              >
                                <Trash2 className="h-4.5 w-4.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {recFoodPagination.pages > 1 && (
                <div className="flex justify-between items-center py-4 bg-slate-50 px-6 border border-slate-200 rounded-2xl">
                  <span className="text-xs font-bold text-slate-500">
                    Page {recFoodPagination.page} of {recFoodPagination.pages}
                  </span>
                  <div className="flex space-x-2">
                    <button disabled={recFoodPagination.page === 1} onClick={() => fetchRecFoods(recFoodPagination.page - 1)} className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50">Prev</button>
                    <button disabled={recFoodPagination.page === recFoodPagination.pages} onClick={() => fetchRecFoods(recFoodPagination.page + 1)} className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50">Next</button>
                  </div>
                </div>
              )}

              {showRecFoodModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-2xl w-full shadow-lg max-h-[90vh] overflow-y-auto">
                    <h3 className="text-base font-bold text-slate-800 mb-4">{editingRecFoodId ? 'Update Recommended Food' : 'Add Recommended Food'}</h3>
                    <form onSubmit={handleRecFoodSubmit} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category</label>
                          <select
                            required
                            value={recFoodForm.category}
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, category: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold bg-white"
                          >
                            <option value="Millet/Grains">Millet/Grains</option>
                            <option value="Low-GI Foods">Low-GI Foods</option>
                            <option value="Organic Products">Organic Products</option>
                            <option value="Supplements">Supplements</option>
                            <option value="Diabetic Snacks">Diabetic Snacks</option>
                            <option value="Healthy Oils">Healthy Oils</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Product Name</label>
                          <input
                            type="text" required value={recFoodForm.productName}
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, productName: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Image URL</label>
                          <input
                            type="url" value={recFoodForm.image} placeholder="https://..."
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, image: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Nutrition Details</label>
                          <input
                            type="text" value={recFoodForm.nutritionDetails} placeholder="e.g. 100 kcal, 20g Carbs"
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, nutritionDetails: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Ingredients</label>
                          <input
                            type="text" value={recFoodForm.ingredients}
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, ingredients: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Pesticide Information</label>
                          <textarea
                            rows={2} value={recFoodForm.pesticideInfo}
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, pesticideInfo: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Certifications</label>
                          <input
                            type="text" value={recFoodForm.certifications} placeholder="e.g. USDA Organic, Non-GMO"
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, certifications: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Doctor Notes (Optional)</label>
                          <textarea
                            rows={2} value={recFoodForm.doctorNotes}
                            onChange={(e) => setRecFoodForm({ ...recFoodForm, doctorNotes: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Status</label>
                          <select
                            value={recFoodForm.status}
                            onChange={(e: any) => setRecFoodForm({ ...recFoodForm, status: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold bg-white"
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex space-x-3 pt-4 border-t border-slate-100">
                        <button type="button" onClick={() => setShowRecFoodModal(false)} className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-bold transition-all">Cancel</button>
                        <button type="submit" className="flex-1 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-bold shadow-soft transition-all">Save Recommended Food</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
  );
};
