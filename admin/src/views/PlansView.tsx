import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';


export interface PlansViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
  plans: any[];
  fetchPlans: () => Promise<void>;
}

export const PlansView: React.FC<PlansViewProps> = ({ apiUrl, token, admin, plans, fetchPlans }) => {
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    code: '',
    description: '',
    monthlyPrice: 1000,
    yearlyPrice: 1000,
    originalMonthlyPrice: 0,
    originalYearlyPrice: 3600,
    monthlyFreeQuestions: 1,
    yearlyFreeQuestions: 10,
    trialDays: 2,
    displayOrder: 1,
    badge: 'None' as any,
    color: '#2563EB',
    isActive: true,
    features: {
      unlimitedReports: false,
      advancedAnalysis: false,
      premiumVideos: false,
      foodInsights: false,
      exportReports: false,
      notifications: false,
      aiCoaching: false,
      foodScanner: false
    }
  });
  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingPlanId ? 'PUT' : 'POST';
      const endpoint = editingPlanId ? `${apiUrl}/admin/payments/plans/${editingPlanId}` : `${apiUrl}/admin/payments/plans`;

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(planForm)
      });

      if (response.ok) {
        setShowPlanModal(false);
        setEditingPlanId(null);
        setPlanForm({
          name: '',
          code: '',
          description: '',
          monthlyPrice: 1000,
          yearlyPrice: 1000,
          originalMonthlyPrice: 0,
          originalYearlyPrice: 3600,
          monthlyFreeQuestions: 1,
          yearlyFreeQuestions: 10,
          trialDays: 2,
          displayOrder: 1,
          badge: 'None',
          color: '#2563EB',
          isActive: true,
          features: {
            unlimitedReports: false,
            advancedAnalysis: false,
            premiumVideos: false,
            foodInsights: false,
            exportReports: false,
            notifications: false,
            aiCoaching: false,
            foodScanner: false
          }
        });
        fetchPlans();
      } else {
        const data = await response.json();
        alert(data.message || 'Error saving plan template.');
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleDeletePlan = async (planId: string) => {
    if (!confirm('Are you sure you want to delete this subscription plan?')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/payments/plans/${planId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) fetchPlans();
    } catch (e) {
      console.error(e);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchPlans();
    }
  }, [token, admin]);

  return (
          <>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Subscription Plans Master</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Configure billing tiers and feature-level access controls.</p>
                </div>
                <button
                  onClick={() => {
                    setEditingPlanId(null);
                    setPlanForm({
                      name: '',
                      code: '',
                      description: '',
                      monthlyPrice: 1000,
                      yearlyPrice: 1000,
                      originalMonthlyPrice: 0,
                      originalYearlyPrice: 3600,
                      monthlyFreeQuestions: 1,
                      yearlyFreeQuestions: 10,
                      trialDays: 2,
                      displayOrder: 1,
                      badge: 'None',
                      color: '#2563EB',
                      isActive: true,
                      features: {
                        unlimitedReports: false,
                        advancedAnalysis: false,
                        premiumVideos: false,
                        foodInsights: false,
                        exportReports: false,
                        notifications: false,
                        aiCoaching: false,
                        foodScanner: false
                      }
                    });
                    setShowPlanModal(true);
                  }}
                  className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                >
                  <Plus className="h-4.5 w-4.5" />
                  <span>Create Plan</span>
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                    <tr>
                      <th className="px-6 py-4">Plan Name</th>
                      <th className="px-6 py-4">Code</th>
                      <th className="px-6 py-4">Prices</th>
                      <th className="px-6 py-4">Doctor Qs Quota</th>
                      <th className="px-6 py-4">Trial Period</th>
                      <th className="px-6 py-4">Features Check</th>
                      <th className="px-6 py-4">Display Order</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                    {plans.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-8 text-slate-400">No subscription plans seeded. Create one.</td>
                      </tr>
                    ) : (
                      plans.map((p) => {
                        const activeFeatures = Object.entries(p.features || {})
                          .filter(([_, enabled]) => !!enabled)
                          .map(([key]) => key);

                        return (
                          <tr key={p._id} className="hover:bg-slate-50/50">
                            <td className="px-6 py-4 font-bold text-slate-800 flex items-center space-x-2">
                              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: p.color || '#2563EB' }}></span>
                              <span className="whitespace-nowrap">{p.name}</span>
                              {p.badge && p.badge !== 'None' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white whitespace-nowrap shrink-0" style={{ backgroundColor: p.color || '#2563EB' }}>
                                  {p.badge}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-slate-500 font-bold uppercase">{p.code}</td>
                            <td className="px-6 py-4">
                              <span className="text-slate-800 block font-bold">₹{p.monthlyPrice}/mo</span>
                              <span className="text-[11px] text-slate-400 font-bold block">₹{p.yearlyPrice}/yr</span>
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 block whitespace-nowrap">
                                {p.monthlyFreeQuestions ?? 1}/mo
                              </span>
                              <span className="text-[11px] font-bold text-slate-500 block mt-0.5">
                                {p.yearlyFreeQuestions ?? 10}/yr
                              </span>
                            </td>
                            <td className="px-6 py-4 font-medium text-slate-500">{p.trialDays} days</td>
                            <td className="px-6 py-4">
                              <span className="text-xs text-primary font-bold bg-blue-50 px-2 py-1 rounded">
                                {activeFeatures.length} / 8 features
                              </span>
                            </td>
                            <td className="px-6 py-4 font-medium text-slate-500">{p.displayOrder}</td>
                            <td className="px-6 py-4">
                              {p.isActive ? (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-50 text-success border border-green-100">
                                  Active
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-50 text-slate-400 border border-slate-100">
                                  Inactive
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex justify-center space-x-2">
                                <button
                                  onClick={() => {
                                    setEditingPlanId(p._id);
                                    setPlanForm({
                                      name: p.name,
                                      code: p.code,
                                      description: p.description || '',
                                      monthlyPrice: p.monthlyPrice,
                                      yearlyPrice: p.yearlyPrice,
                                      originalMonthlyPrice: p.originalMonthlyPrice ?? 0,
                                      originalYearlyPrice: p.originalYearlyPrice ?? 0,
                                      monthlyFreeQuestions: p.monthlyFreeQuestions ?? 1,
                                      yearlyFreeQuestions: p.yearlyFreeQuestions ?? 10,
                                      trialDays: p.trialDays,
                                      displayOrder: p.displayOrder,
                                      badge: p.badge || 'None',
                                      color: p.color || '#2563EB',
                                      isActive: p.isActive,
                                      features: {
                                        unlimitedReports: !!p.features?.unlimitedReports,
                                        advancedAnalysis: !!p.features?.advancedAnalysis,
                                        premiumVideos: !!p.features?.premiumVideos,
                                        foodInsights: !!p.features?.foodInsights,
                                        exportReports: !!p.features?.exportReports,
                                        notifications: !!p.features?.notifications,
                                        aiCoaching: !!p.features?.aiCoaching,
                                        foodScanner: !!p.features?.foodScanner
                                      }
                                    });
                                    setShowPlanModal(true);
                                  }}
                                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-primary transition-all"
                                >
                                  <Edit className="h-4.5 w-4.5" />
                                </button>
                                <button
                                  onClick={() => handleDeletePlan(p._id)}
                                  className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-danger transition-all"
                                >
                                  <Trash2 className="h-4.5 w-4.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          {showPlanModal && (
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-6 border border-slate-100 w-full max-w-xl shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 mb-4">
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">
                    {editingPlanId ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
                  </h3>
                  <button
                    onClick={() => setShowPlanModal(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    Close
                  </button>
                </div>

                <form onSubmit={handlePlanSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Plan Name</label>
                      <input
                        type="text"
                        required
                        value={planForm.name}
                        onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                        placeholder="Premium Plan"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Plan Code</label>
                      <input
                        type="text"
                        required
                        disabled={!!editingPlanId}
                        value={planForm.code}
                        onChange={(e) => setPlanForm({ ...planForm, code: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                        placeholder="premium"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold uppercase focus:outline-none disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Description</label>
                    <textarea
                      value={planForm.description}
                      onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                      placeholder="Provide description of what is included in this tier."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium h-16 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/80">
                    <div>
                      <label className="block text-xs font-bold text-amber-900 uppercase mb-1">
                        Original / MRP Monthly Price (Slashed)
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 350"
                        value={planForm.originalMonthlyPrice || ''}
                        onChange={(e) => setPlanForm({ ...planForm, originalMonthlyPrice: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                      <span className="text-[11px] text-amber-700 font-medium mt-0.5 block">App displays as ~~₹350~~ (Intro Offer)</span>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-amber-900 uppercase mb-1">
                        Original / MRP Yearly Price (Slashed)
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 3500"
                        value={planForm.originalYearlyPrice || ''}
                        onChange={(e) => setPlanForm({ ...planForm, originalYearlyPrice: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                      <span className="text-[11px] text-amber-700 font-medium mt-0.5 block">App displays as ~~₹3,500~~ (Intro Offer)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Selling Monthly Price (INR)</label>
                      <input
                        type="number"
                        required
                        value={planForm.monthlyPrice}
                        onChange={(e) => setPlanForm({ ...planForm, monthlyPrice: parseFloat(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Selling Yearly Price (INR)</label>
                      <input
                        type="number"
                        required
                        value={planForm.yearlyPrice}
                        onChange={(e) => setPlanForm({ ...planForm, yearlyPrice: parseFloat(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Trial Period (Days)</label>
                      <input
                        type="number"
                        required
                        value={planForm.trialDays}
                        onChange={(e) => setPlanForm({ ...planForm, trialDays: parseInt(e.target.value, 10) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100">
                    <div>
                      <label className="block text-xs font-bold text-emerald-800 uppercase mb-1">Free Qs / Month (Ask Mito)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={planForm.monthlyFreeQuestions}
                        onChange={(e) => setPlanForm({ ...planForm, monthlyFreeQuestions: parseInt(e.target.value, 10) || 0 })}
                        className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 focus:outline-none focus:border-emerald-400"
                      />
                      <p className="text-[11px] text-emerald-600 font-semibold mt-1">Included for monthly subscribers (e.g. 1)</p>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-emerald-800 uppercase mb-1">Free Qs / Year (Ask Mito)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={planForm.yearlyFreeQuestions}
                        onChange={(e) => setPlanForm({ ...planForm, yearlyFreeQuestions: parseInt(e.target.value, 10) || 0 })}
                        className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 focus:outline-none focus:border-emerald-400"
                      />
                      <p className="text-[11px] text-emerald-600 font-semibold mt-1">Included for annual subscribers (e.g. 10)</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Badge</label>
                      <select
                        value={planForm.badge}
                        onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value as any })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                      >
                        <option value="None">None</option>
                        <option value="Popular">Popular</option>
                        <option value="Recommended">Recommended</option>
                        <option value="Best Value">Best Value</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Plan Accent Color</label>
                      <input
                        type="color"
                        value={planForm.color}
                        onChange={(e) => setPlanForm({ ...planForm, color: e.target.value })}
                        className="w-full h-8 border border-slate-200 rounded-xl cursor-pointer p-0.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Display Order</label>
                      <input
                        type="number"
                        required
                        value={planForm.displayOrder}
                        onChange={(e) => setPlanForm({ ...planForm, displayOrder: parseInt(e.target.value, 10) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Features Entitlements Checklist</span>
                    <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.unlimitedReports}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, unlimitedReports: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Unlimited Report Uploads</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.advancedAnalysis}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, advancedAnalysis: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Advanced Spikes Analysis</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.premiumVideos}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, premiumVideos: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Premium Guides & Videos</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.foodInsights}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, foodInsights: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Top Foods Glycemic Insights</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.exportReports}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, exportReports: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Export Comprehensive PDF Reports</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.notifications}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, notifications: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Custom Reminders & Alerts</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.aiCoaching}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, aiCoaching: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>AI Coaching Assistant</span>
                      </label>

                      <label className="flex items-center space-x-2 text-xs font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planForm.features.foodScanner}
                          onChange={(e) => setPlanForm({ ...planForm, features: { ...planForm.features, foodScanner: e.target.checked } })}
                          className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                        />
                        <span>Food Scanner</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                    <label className="flex items-center space-x-2 text-xs font-bold text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={planForm.isActive}
                        onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                        className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                      />
                      <span>Active Plan Template</span>
                    </label>
                    <button
                      type="submit"
                      className="bg-primary hover:bg-primary-dark text-white font-bold py-2.5 px-6 rounded-xl text-xs shadow-soft transition-all"
                    >
                      Save Plan Template
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
          </>
  );
};
