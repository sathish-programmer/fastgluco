import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';
import { canManageSensitiveActions } from '../utils/paymentConfig';


export interface CouponsViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
  searchQuery: string;
  debouncedSearchQuery: string;
}

export const CouponsView: React.FC<CouponsViewProps> = ({ apiUrl, token, admin, searchQuery, debouncedSearchQuery }) => {
  // Coupon states
  const [coupons, setCoupons] = useState<any[]>([]);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  // Creating / editing / deleting coupons is Admin-only (Editors get a read-only list)
  const canEditCoupons = canManageSensitiveActions(admin?.role);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    expiryDate: '',
    maxRedemptions: '',
    isActive: true
  });
  const fetchCoupons = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/payments/coupons?q=${encodeURIComponent(searchQuery)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCoupons(data.coupons || []);
      }
    } catch (err) {
      console.error('Error fetching coupons:', err);
    }
  };
  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingCouponId ? 'PUT' : 'POST';
      const url = editingCouponId
        ? `${apiUrl}/admin/payments/coupons/${editingCouponId}`
        : `${apiUrl}/admin/payments/coupons`;

      const bodyData = {
        code: couponForm.code,
        discountType: couponForm.discountType,
        discountValue: couponForm.discountValue,
        expiryDate: couponForm.expiryDate || undefined,
        maxRedemptions: couponForm.maxRedemptions !== '' ? parseInt(couponForm.maxRedemptions, 10) : undefined,
        isActive: couponForm.isActive
      };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(bodyData)
      });

      if (res.ok) {
        setShowCouponModal(false);
        setEditingCouponId(null);
        setCouponForm({
          code: '',
          discountType: 'percentage',
          discountValue: 10,
          expiryDate: '',
          maxRedemptions: '',
          isActive: true
        });
        fetchCoupons();
      } else {
        const data = await res.json();
        alert(data.message || 'Error processing coupon.');
      }
    } catch (err) {
      console.error('Error submitting coupon:', err);
    }
  };
  const handleDeleteCoupon = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this coupon?')) return;
    try {
      const res = await fetch(`${apiUrl}/admin/payments/coupons/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchCoupons();
      }
    } catch (err) {
      console.error('Error deleting coupon:', err);
    }
  };
  const toggleCouponStatus = async (coupon: any) => {
    try {
      const res = await fetch(`${apiUrl}/admin/payments/coupons/${coupon._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isActive: !coupon.isActive })
      });
      if (res.ok) {
        fetchCoupons();
      }
    } catch (err) {
      console.error('Error toggling coupon status:', err);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchCoupons();
    }
  }, [token, admin, debouncedSearchQuery]);

  return (
          <>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Promo Discount Coupons</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage and issue promotional discount coupon codes for plans.</p>
                </div>
                {canEditCoupons && (
                <button
                  onClick={() => {
                    setEditingCouponId(null);
                    setCouponForm({
                      code: '',
                      discountType: 'percentage',
                      discountValue: 10,
                      expiryDate: '',
                      maxRedemptions: '',
                      isActive: true
                    });
                    setShowCouponModal(true);
                  }}
                  className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center space-x-1.5 shadow-soft"
                >
                  <Plus className="h-4.5 w-4.5" />
                  <span>Create Coupon</span>
                </button>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                    <tr>
                      <th className="px-6 py-4">Coupon Code</th>
                      <th className="px-6 py-4">Discount Type</th>
                      <th className="px-6 py-4">Discount Value</th>
                      <th className="px-6 py-4">Redemptions</th>
                      <th className="px-6 py-4">Expiry Date</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                    {coupons.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-8 text-slate-400">No discount coupons found. Create one.</td>
                      </tr>
                    ) : (
                      coupons.map((c) => {
                        const isExpired = c.expiryDate && new Date(c.expiryDate) < new Date();
                        const isLimitReached = c.maxRedemptions !== undefined && c.redemptionsCount >= c.maxRedemptions;

                        return (
                          <tr key={c._id} className="hover:bg-slate-50/50">
                            <td className="px-6 py-4 font-bold text-slate-800 tracking-wider">
                              {c.code}
                            </td>
                            <td className="px-6 py-4 capitalize text-xs">
                              {c.discountType}
                            </td>
                            <td className="px-6 py-4 text-slate-800 font-extrabold">
                              {c.discountType === 'percentage' ? `${c.discountValue}%` : `₹${c.discountValue}`}
                            </td>
                            <td className="px-6 py-4 text-xs font-medium">
                              <span className="text-slate-800 font-bold">{c.redemptionsCount}</span>
                              {c.maxRedemptions !== undefined ? ` / ${c.maxRedemptions} max` : ' (unlimited)'}
                            </td>
                            <td className="px-6 py-4 text-xs font-medium text-slate-400">
                              {c.expiryDate ? new Date(c.expiryDate).toLocaleDateString() : 'Never'}
                              {isExpired && <span className="text-[10px] text-red-500 font-bold ml-1.5">(Expired)</span>}
                            </td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => toggleCouponStatus(c)}
                                disabled={!canEditCoupons}
                                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border transition-all ${c.isActive && !isExpired && !isLimitReached
                                  ? 'bg-green-50 text-success border-green-100 hover:bg-green-100'
                                  : 'bg-red-50 text-danger border-red-100 hover:bg-red-100'
                                  }`}
                              >
                                {c.isActive && !isExpired && !isLimitReached ? 'Active' : 'Inactive'}
                              </button>
                            </td>
                            <td className="px-6 py-4 text-center">
                              {canEditCoupons ? (
                              <div className="flex justify-center space-x-1.5">
                                <button
                                  onClick={() => {
                                    setEditingCouponId(c._id);
                                    setCouponForm({
                                      code: c.code,
                                      discountType: c.discountType,
                                      discountValue: c.discountValue,
                                      expiryDate: c.expiryDate ? new Date(c.expiryDate).toISOString().split('T')[0] : '',
                                      maxRedemptions: c.maxRedemptions !== undefined ? c.maxRedemptions.toString() : '',
                                      isActive: c.isActive
                                    });
                                    setShowCouponModal(true);
                                  }}
                                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-primary transition-all"
                                >
                                  <Edit className="h-4.5 w-4.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteCoupon(c._id)}
                                  className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-danger transition-all"
                                >
                                  <Trash2 className="h-4.5 w-4.5" />
                                </button>
                              </div>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          {showCouponModal && (
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-6 border border-slate-100 w-full max-w-md shadow-2xl">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 mb-4">
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">
                    {editingCouponId ? 'Edit Coupon Code' : 'Create Promo Coupon'}
                  </h3>
                  <button
                    onClick={() => setShowCouponModal(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    Close
                  </button>
                </div>

                <form onSubmit={handleCouponSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Coupon Code</label>
                    <input
                      type="text"
                      required
                      disabled={!!editingCouponId}
                      value={couponForm.code}
                      onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                      placeholder="E.G. WELCOME50"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold uppercase focus:outline-none disabled:bg-slate-50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Discount Type</label>
                      <select
                        value={couponForm.discountType}
                        onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as any })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (₹)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Discount Value</label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={couponForm.discountType === 'percentage' ? 100 : undefined}
                        value={couponForm.discountValue}
                        onChange={(e) => setCouponForm({ ...couponForm, discountValue: parseFloat(e.target.value) })}
                        placeholder={couponForm.discountType === 'percentage' ? '50' : '99'}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-extrabold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Expiry Date (Optional)</label>
                      <input
                        type="date"
                        value={couponForm.expiryDate}
                        onChange={(e) => setCouponForm({ ...couponForm, expiryDate: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Redemptions (Optional)</label>
                      <input
                        type="number"
                        min={1}
                        value={couponForm.maxRedemptions}
                        onChange={(e) => setCouponForm({ ...couponForm, maxRedemptions: e.target.value })}
                        placeholder="Unlimited"
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 pt-2">
                    <input
                      type="checkbox"
                      id="isActiveCoupon"
                      checked={couponForm.isActive}
                      onChange={(e) => setCouponForm({ ...couponForm, isActive: e.target.checked })}
                      className="h-4.5 w-4.5 border-slate-200 rounded-md focus:ring-primary text-primary"
                    />
                    <label htmlFor="isActiveCoupon" className="text-xs font-bold text-slate-600 uppercase select-none">
                      Coupon Active
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3 px-4 rounded-xl text-xs shadow-soft transition-all"
                  >
                    {editingCouponId ? 'Update Coupon' : 'Create Coupon'}
                  </button>
                </form>
              </div>
            </div>
          )}
          </>
  );
};
