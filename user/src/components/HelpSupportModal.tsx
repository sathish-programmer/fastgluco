import React, { useState, useEffect } from 'react';
import { X, Star, MessageSquare, Heart, Code2, Headphones, Send, Mail, Edit3, Trash2, ChevronRight, Clock, MapPin, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { FounderNoteContent } from './FounderNoteModal';
import { apiFetch } from '../utils/apiFetch';

interface HelpSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SubmittedFeedback {
  _id: string;
  rating: number;
  category: string;
  comment: string;
  status: string;
  adminNotes?: string;
  createdAt: string;
}

export const HelpSupportModal: React.FC<HelpSupportModalProps> = ({ isOpen, onClose }) => {
  const { user, token, apiUrl, branding } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'FEEDBACK' | 'FOUNDER' | 'DEVELOPER' | 'CONTACT'>('FEEDBACK');

  // Feedback form state
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [category, setCategory] = useState<string>('App Experience');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [myFeedbacks, setMyFeedbacks] = useState<SubmittedFeedback[]>([]);

  useEffect(() => {
    if (isOpen && token) {
      fetchMyFeedback();
    }
  }, [isOpen, token]);

  const fetchMyFeedback = async () => {
    if (!token) return;
    try {
      const res = await apiFetch(`${apiUrl}/user/feedback/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyFeedbacks(data);
      }
    } catch (err) {
      console.error('Error fetching my feedback history:', err);
    }
  };

  const handleEditReview = (fb: SubmittedFeedback) => {
    setEditingFeedbackId(fb._id);
    setRating(fb.rating);
    setCategory(fb.category);
    setComment(fb.comment);
  };

  const handleCancelEdit = () => {
    setEditingFeedbackId(null);
    setRating(5);
    setCategory('App Experience');
    setComment('');
  };

  const handleDeleteReview = async (id: string) => {
    if (!window.confirm(t('confirmDeleteReview'))) return;
    try {
      const res = await apiFetch(`${apiUrl}/user/feedback/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('Review deleted successfully.', 'success');
        if (editingFeedbackId === id) handleCancelEdit();
        fetchMyFeedback();
      } else {
        showToast('Failed to delete review.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error deleting review.', 'error');
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      showToast('Please enter your feedback or review comments.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = editingFeedbackId ? `${apiUrl}/user/feedback/${editingFeedbackId}` : `${apiUrl}/user/feedback`;
      const method = editingFeedbackId ? 'PUT' : 'POST';

      const res = await apiFetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          rating,
          category,
          comment: comment.trim(),
          name: user?.name,
          email: user?.email
        })
      });

      const data = await res.json();
      if (res.ok) {
        showToast(data.message || (editingFeedbackId ? 'Your review has been updated!' : 'Thank you for your rating & feedback!'), 'success');
        handleCancelEdit();
        fetchMyFeedback();
      } else {
        showToast(data.error || 'Failed to submit feedback.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error while submitting feedback.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const inputCls = 'w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none transition-colors';
  const labelCls = 'block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5';

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl max-w-xl w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col border-t sm:border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden relative font-sans antialiased text-slate-800 dark:text-slate-100 pb-[env(safe-area-inset-bottom)] sm:pb-0">

        {/* Solid blue title strip (hero) */}
        <div className="bg-primary dark:bg-blue-700 text-white shrink-0">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 bg-white/40 rounded-full mx-auto mt-2.5 sm:hidden shrink-0"></div>

        {/* Header */}
        <div className="px-4 sm:px-5 pt-3 sm:pt-4 pb-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-white text-primary dark:text-blue-700 flex items-center justify-center shrink-0">
              <Headphones className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-base font-semibold text-white leading-tight truncate">
                {t('helpSupportHeader', 'Help, Support & Feedback')}
              </h2>
              <p className="text-xs text-blue-100 mt-0.5 truncate">
                {t('helpSupportSub', 'Your voice helps shape the future of')} {branding?.appName || 'Mito_Reboot'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t('helpUi.close', 'Close')}
            className="h-9 w-9 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        </div>

        {/* Segmented tabs */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="bg-slate-100 dark:bg-slate-800/70 p-1 rounded-xl flex gap-1">
            <button
              onClick={() => setActiveTab('FEEDBACK')}
              className={`flex-1 h-9 px-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'FEEDBACK'
                  ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Star className="h-3.5 w-3.5 shrink-0" />
              <span>{t('roleReview')}</span>
            </button>
            <button
              onClick={() => setActiveTab('FOUNDER')}
              className={`flex-1 h-9 px-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'FOUNDER'
                  ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Heart className="h-3.5 w-3.5 shrink-0" />
              <span>{t('roleFounder')}</span>
            </button>
            <button
              onClick={() => setActiveTab('DEVELOPER')}
              className={`flex-1 h-9 px-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'DEVELOPER'
                  ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t('roleDeveloper')}</span>
            </button>
            <button
              onClick={() => setActiveTab('CONTACT')}
              className={`flex-1 h-9 px-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'CONTACT'
                  ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>{t('roleSupport')}</span>
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">

          {/* TAB 1: RATING & REVIEW FORM */}
          {activeTab === 'FEEDBACK' && (
            <div className="space-y-6 animate-in fade-in duration-200">

              <form onSubmit={handleSubmitFeedback} className="space-y-4">
                {editingFeedbackId && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <Edit3 className="h-3.5 w-3.5" /> {t('editingReview', 'Editing Review')}
                    </span>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
                    >
                      {t('cancelEditing', 'Cancel Editing')}
                    </button>
                  </div>
                )}

                <div className="text-center">
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    {editingFeedbackId ? t('updateReview', 'Update Review') : (t('experienceRatingTitle') ? t('experienceRatingTitle').replace('{appName}', branding?.appName || 'Mito_Reboot') : `How is your experience with ${branding?.appName || 'Mito_Reboot'}?`)}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('tapStarSatisfaction', 'Tap a star to rate your satisfaction')}</p>

                  <div className="flex items-center justify-center gap-1.5 pt-3">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverRating || rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          className="p-1 active:scale-95 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`h-8 w-8 transition-colors ${
                              active
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-200 dark:text-slate-700 fill-transparent'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                    {rating === 5 ? t('outstanding', '⭐⭐⭐⭐⭐ Outstanding!') : rating === 4 ? t('greatExperience', '⭐⭐⭐⭐ Great Experience') : rating === 3 ? t('goodExperience', '⭐⭐⭐ Good') : rating === 2 ? t('needsImprovement', '⭐⭐ Needs Improvement') : t('unsatisfactory', '⭐ Unsatisfactory')}
                  </p>
                </div>

                <div>
                  <label className={labelCls}>{t('feedbackCategory', 'Feedback Category')}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${inputCls} cursor-pointer`}
                  >
                    <option value="App Experience">{t('categoryAppExperience')}</option>
                    <option value="Metabolic Results">{t('categoryMetabolicHealth')}</option>
                    <option value="Feature Request">{t('categoryFeatureRequest')}</option>
                    <option value="Bug Report">{t('categoryUsabilityBug')}</option>
                    <option value="General Feedback">{t('categoryGeneralFeedback')}</option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>{t('commentsSuggestions', 'Your Comments & Suggestions')}</label>
                  <textarea
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t('shareFeedbackPlaceholder')}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary focus:outline-none leading-relaxed resize-none transition-colors"
                  />
                </div>

                <div className="flex gap-2">
                  {editingFeedbackId && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {t('cancelEditing', 'Cancel Editing')}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>{editingFeedbackId ? t('updating', 'Updating...') : t('common.submitting', 'Submitting...')}</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>{editingFeedbackId ? t('updateReview', 'Update Review') : t('submitReview', 'Submit Review')}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* My submitted reviews */}
              {myFeedbacks.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300 flex items-center justify-center shrink-0"><MessageSquare className="h-4 w-4" /></span> {t('mySubmittedReviews', 'My Submitted Reviews')} ({myFeedbacks.length})
                  </h4>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm divide-y divide-slate-100 dark:divide-slate-800">
                    {myFeedbacks.map((fb) => (
                      <div key={fb._id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-0.5 min-w-0">
                            {[1, 2, 3, 4, 5].map(s => (
                              <Star key={s} className={`h-3.5 w-3.5 shrink-0 ${s <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 dark:text-slate-700 fill-transparent'}`} />
                            ))}
                            <span className="text-xs text-slate-500 dark:text-slate-400 ml-2 truncate">
                              {fb.category}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500 shrink-0">
                            {new Date(fb.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          "{fb.comment}"
                        </p>

                        {fb.adminNotes && (
                          <div className="border-l-2 border-primary pl-3 py-0.5 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-primary dark:text-blue-300 text-xs font-semibold">
                              <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                              <span>{t('teamReply')}</span>
                            </div>
                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                              {fb.adminNotes}
                            </p>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-1 pt-1">
                          <button
                            onClick={() => handleEditReview(fb)}
                            className="h-8 px-3 rounded-lg text-xs font-semibold text-primary dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> {t('editReview', 'Edit Review')}
                          </button>
                          <button
                            onClick={() => handleDeleteReview(fb._id)}
                            className="h-8 px-3 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> {t('deleteReview', 'Delete')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FOUNDER NOTE */}
          {activeTab === 'FOUNDER' && (
            <div className="animate-in fade-in duration-200">
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300 flex items-center justify-center shrink-0">
                    <Heart size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t('founderVision', "Founder's Vision")}
                    </p>
                    <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                      {t('founderMessageTitle', 'A Note from the Founder')}
                    </h3>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <FounderNoteContent />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DEVELOPER NOTE */}
          {activeTab === 'DEVELOPER' && (
            <div className="animate-in fade-in duration-200">
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <Code2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t('developerNote', "Developer's Note")}
                    </p>
                    <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                      {t('behindEngineeringTitle', 'Behind Engineering & AI Platform')}
                    </h3>
                  </div>
                </div>

                <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-4 border-t border-slate-100 dark:border-slate-800">
                  <p>
                    "{t('developerPara1', 'Building Mito_Reboot has been an extraordinary journey of engineering passion, technical precision, and care. Every feature—from continuous glucose sensor integration and automated meal spike algorithms to seamless clinical consultation workflows—was designed to feel intuitive, fast, and empowering.').replace('{appName}', branding?.appName || 'Mito_Reboot')}"
                  </p>
                  <p>
                    "{t('developerPara2', 'As developers, knowing that our code directly helps individuals monitor their health, avoid glucose spikes, and build healthy daily habits gives our work immense purpose. We continuously refine the app architecture to ensure maximum security, speed, and responsiveness.')}"
                  </p>
                  <p>
                    "{t('developerPara3', 'If you ever have suggestions, find a bug, or want a feature added, please drop a rating & feedback. We read every single note!')}"
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Wrench className="h-3.5 w-3.5 text-amber-500 dark:text-amber-300" /> {t('engineeringAITeam', 'Engineering & AI Team')}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{t('craftedForWellness', 'Crafted for Wellness')}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CONTACT SUPPORT */}
          {activeTab === 'CONTACT' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">{t('needDedicatedHelp', 'Need Dedicated Help?')}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {t('dedicatedHelpDesc', 'Our medical support desk and technical team are available to assist with sensor pairing, subscriptions, order tracking, and app guidance.')}
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                <a
                  href="mailto:support@mitoreboot.in"
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <Mail size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{t('helpUi.emailUs', 'Email support')}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('supportEmailLabel')}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </a>

                <div className="flex items-center gap-3 px-4 py-3.5">
                  <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Clock size={18} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{t('responseTimeLabel')}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t('availableHoursLabel')}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 px-4 py-3.5">
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <MapPin size={18} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">MITOREBOOT PRIVATE LIMITED</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore- 560004, Karnataka</p>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
