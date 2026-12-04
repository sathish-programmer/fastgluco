import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Edit,
  FileUp
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';


export interface FoodLibraryViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  debouncedSearchQuery: string;
}

export const FoodLibraryView: React.FC<FoodLibraryViewProps> = ({ apiUrl, token, admin, searchQuery, setSearchQuery, debouncedSearchQuery }) => {
  const [foodPagination, setFoodPagination] = useState({ total: 0, page: 1, limit: 10, pages: 1 });
  const [foods, setFoods] = useState<any[]>([]);
  // CRUD Form states
  const [showFoodModal, setShowFoodModal] = useState(false);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [foodForm, setFoodForm] = useState({
    name: '',
    category: 'South Indian' as any,
    calories: 100,
    carbs: 20,
    protein: 5,
    fat: 2,
    fiber: 0,
    servingSize: 100,
    servingUnit: 'g',
    isActive: true
  });
  const fetchFoods = async (pageNumber = 1) => {
    try {
      const res = await fetch(`${apiUrl}/admin/food-library?q=${encodeURIComponent(searchQuery)}&page=${pageNumber}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFoods(data.foods);
        setFoodPagination(data.pagination);
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleSearchFoods = () => { fetchFoods(1); };
  const handleFoodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingFoodId ? 'PUT' : 'POST';
      const endpoint = editingFoodId ? `${apiUrl}/admin/food-library/${editingFoodId}` : `${apiUrl}/admin/food-library`;

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(foodForm)
      });

      if (response.ok) {
        setShowFoodModal(false);
        setEditingFoodId(null);
        setFoodForm({ name: '', category: 'South Indian', calories: 100, carbs: 20, protein: 5, fat: 2, fiber: 0, servingSize: 100, servingUnit: 'g', isActive: true });
        fetchFoods();
      } else {
        const data = await response.json();
        alert(data.message || 'Error saving food.');
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await fetch(`${apiUrl}/admin/food-library/bulk-import`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
        fetchFoods();
      } else {
        alert(data.message || 'Bulk import failed.');
      }
    } catch (err) {
      console.error(err);
      alert('Error uploading file.');
    } finally {
      e.target.value = '';
    }
  };
  const handleDeleteFood = async (foodId: string) => {
    if (!confirm('Are you sure you want to delete this food template?')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/food-library/${foodId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) fetchFoods();
    } catch (e) {
      console.error(e);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchFoods(1);
    }
  }, [token, admin, debouncedSearchQuery]);

  return (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Food Templates Library</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Define master items for patient quick logging.</p>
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
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchFoods()}
                      placeholder="Search master foods..."
                      className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-sm bg-white"
                    />
                  </div>
                  <div className="relative">
                    <input type="file" accept=".csv" onChange={handleBulkImport} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" title="Bulk Import CSV" />
                    <button className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft">
                      <FileUp className="h-4.5 w-4.5" />
                      <span>Import CSV</span>
                    </button>
                  </div>
                  <button
                    onClick={() => { setEditingFoodId(null); setFoodForm({ name: '', category: 'South Indian', calories: 100, carbs: 20, protein: 5, fat: 2, fiber: 0, servingSize: 100, servingUnit: 'g', isActive: true }); setShowFoodModal(true); }}
                    className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                  >
                    <Plus className="h-4.5 w-4.5" />
                    <span>Add Template</span>
                  </button>
                </div>
              </div>

              {/* Foods Grid */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                    <tr>
                      <th className="px-6 py-4">Food Name</th>
                      <th className="px-6 py-4">Category</th>
                      <th className="px-6 py-4">Calories</th>
                      <th className="px-6 py-4">Carbs</th>
                      <th className="px-6 py-4">Protein</th>
                      <th className="px-6 py-4">Fat</th>
                      <th className="px-6 py-4">Fiber</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                    {foods.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-8 text-slate-400">No food templates seeded. Add one.</td>
                      </tr>
                    ) : (
                      foods.map((f) => (
                        <tr key={f._id} className="hover:bg-slate-50/50">
                          <td className="px-6 py-4 font-bold text-slate-800">{f.name}</td>
                          <td className="px-6 py-4"><span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-bold text-slate-500">{f.category}</span></td>
                          <td className="px-6 py-4 text-orange-600">{f.calories} kcal</td>
                          <td className="px-6 py-4 text-blue-600">{f.carbs}g</td>
                          <td className="px-6 py-4 text-teal-600">{f.protein}g</td>
                          <td className="px-6 py-4 text-slate-500">{f.fat}g</td>
                          <td className="px-6 py-4 text-emerald-600">{f.fiber || 0}g</td>
                          <td className="px-6 py-4 text-slate-500">
                            {f.isActive ? <span className="bg-green-50 text-success px-2 py-0.5 rounded text-[10px] font-bold border border-green-100">Active</span> : <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-[10px] font-bold border border-slate-200">Inactive</span>}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex justify-center space-x-2">
                              <button
                                onClick={() => { setEditingFoodId(f._id); setFoodForm({ name: f.name, category: f.category, calories: f.calories, carbs: f.carbs, protein: f.protein, fat: f.fat, fiber: f.fiber || 0, servingSize: f.servingSize, servingUnit: f.servingUnit, isActive: f.isActive !== false }); setShowFoodModal(true); }}
                                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-primary transition-all"
                              >
                                <Edit className="h-4.5 w-4.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteFood(f._id)}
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

              {/* Pagination Controls for Foods */}
              {foodPagination.pages > 1 && (
                <div className="flex justify-between items-center py-4 bg-slate-50 px-6 border border-slate-200 rounded-2xl">
                  <span className="text-xs font-bold text-slate-500">
                    Showing {(foodPagination.page - 1) * foodPagination.limit + 1} to {Math.min(foodPagination.page * foodPagination.limit, foodPagination.total)} of {foodPagination.total} foods
                  </span>
                  <div className="flex space-x-2">
                    <button
                      disabled={foodPagination.page === 1}
                      onClick={() => fetchFoods(foodPagination.page - 1)}
                      className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50"
                    >
                      Prev
                    </button>
                    <span className="text-xs font-bold text-slate-600 px-3 py-1">
                      Page {foodPagination.page} of {foodPagination.pages}
                    </span>
                    <button
                      disabled={foodPagination.page === foodPagination.pages}
                      onClick={() => fetchFoods(foodPagination.page + 1)}
                      className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}

              {/* Food Modal Form */}
              {showFoodModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-md w-full shadow-lg">
                    <h3 className="text-base font-bold text-slate-800 mb-4">{editingFoodId ? 'Update Food Template' : 'Add Food Template'}</h3>
                    <form onSubmit={handleFoodSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Food Name</label>
                        <input
                          type="text"
                          required
                          value={foodForm.name}
                          onChange={(e) => setFoodForm({ ...foodForm, name: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-sm font-semibold"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category</label>
                          <select
                            value={foodForm.category}
                            onChange={(e: any) => setFoodForm({ ...foodForm, category: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold"
                          >
                            <option value="South Indian">South Indian</option>
                            <option value="North Indian">North Indian</option>
                            <option value="Snacks">Snacks</option>
                            <option value="Fruits">Fruits</option>
                            <option value="Vegetables">Vegetables</option>
                            <option value="Beverages">Beverages</option>
                            <option value="Dairy">Dairy</option>
                            <option value="Non-Veg">Non-Veg</option>
                            <option value="Sweets">Sweets</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Calories (kcal)</label>
                          <input
                            type="number"
                            required
                            value={foodForm.calories}
                            onChange={(e) => setFoodForm({ ...foodForm, calories: parseFloat(e.target.value) || 0 })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Carbs (g)</label>
                          <input
                            type="number"
                            required
                            value={foodForm.carbs}
                            onChange={(e) => setFoodForm({ ...foodForm, carbs: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-center text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Protein (g)</label>
                          <input
                            type="number"
                            required
                            value={foodForm.protein}
                            onChange={(e) => setFoodForm({ ...foodForm, protein: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-center text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Fat (g)</label>
                          <input
                            type="number"
                            required
                            value={foodForm.fat}
                            onChange={(e) => setFoodForm({ ...foodForm, fat: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-center text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Fiber (g)</label>
                          <input
                            type="number"
                            required
                            value={foodForm.fiber}
                            onChange={(e) => setFoodForm({ ...foodForm, fiber: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-2 border border-slate-200 rounded-xl text-center text-sm font-bold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Serving Size</label>
                          <input
                            type="number"
                            required
                            value={foodForm.servingSize}
                            onChange={(e) => setFoodForm({ ...foodForm, servingSize: parseFloat(e.target.value) || 100 })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Unit</label>
                          <input
                            type="text"
                            required
                            value={foodForm.servingUnit}
                            onChange={(e) => setFoodForm({ ...foodForm, servingUnit: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-semibold text-slate-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Status</label>
                          <select
                            value={foodForm.isActive ? 'true' : 'false'}
                            onChange={(e) => setFoodForm({ ...foodForm, isActive: e.target.value === 'true' })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold bg-white"
                          >
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex space-x-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowFoodModal(false)}
                          className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 font-semibold rounded-xl text-sm"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl text-sm"
                        >
                          Save Template
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
  );
};
