import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { Calendar as CalendarIcon, Clock, ArrowLeft, Star, Globe, Video, Building2, Download, FileText, Loader2, Check, Info, X, Mail, Stethoscope, GraduationCap, Timer, Sunrise, Sun, Moon, ClipboardList, MessageSquareText, ChevronDown, ShieldCheck, CreditCard, AlertTriangle, Lock, BadgeCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useConsultation } from '../../context/ConsultationContext';
import { downloadFile } from '../../utils/fileDownloader';
import { ensureRazorpay } from '../../utils/loadRazorpay';
import { apiFetch } from '../../utils/apiFetch';
import HealthBandPattern from '../../components/ui/HealthBandPattern';



interface BookAppointmentScreenProps {
  onBack?: () => void;
}

const getLocalDateString = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const localDate = new Date(d.getTime() - (offset * 60 * 1000));
  return localDate.toISOString().split('T')[0];
};

const isExpired = (apptDate: string, apptTime: string) => {
  try {
    const [year, month, day] = apptDate.split('-').map(Number);
    const [hour, min] = apptTime.split(':').map(Number);
    const apptDateTime = new Date(year, month - 1, day, hour, min);
    return apptDateTime < new Date();
  } catch (e) {
    return false;
  }
};

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

const getAvatarUrl = (avatarPath?: string, apiUrl?: string): string | null => {
  if (!avatarPath || typeof avatarPath !== 'string') return null;
  const trimmed = avatarPath.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    if (apiUrl && (apiUrl.includes('localhost') || apiUrl.includes('127.0.0.1')) && trimmed.includes('/uploads/')) {
      const baseUrl = apiUrl.replace(/\/api\/?$/, '');
      const uploadPath = trimmed.substring(trimmed.indexOf('/uploads/'));
      return `${baseUrl}${uploadPath}`;
    }
    return trimmed;
  }

  const baseUrl = (apiUrl || '').replace(/\/api\/?$/, '');
  return `${baseUrl}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

// ---- Presentational helpers (display only) ----
type SlotPeriod = 'morning' | 'afternoon' | 'evening' | 'other';

// Buckets a slot label like "09:30" / "5:00 PM" into a time-of-day group for display.
const getSlotPeriod = (time: string): SlotPeriod => {
  const raw = String(time || '');
  if (raw.indexOf(':') < 0) return 'other';
  let hour = Number(raw.split(':')[0]);
  if (!Number.isFinite(hour)) return 'other';
  if (/pm/i.test(raw) && hour < 12) hour += 12;
  if (/am/i.test(raw) && hour === 12) hour = 0;
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
};

const SectionTitle = ({ icon: Icon, title, hint, tone = 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' }: { icon: React.ElementType; title: string; hint?: string; tone?: string }) => (
  <div className="flex items-center gap-2.5 mb-4">
    <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{title}</h3>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{hint}</p>}
    </div>
  </div>
);

export const BookAppointmentScreen: React.FC<BookAppointmentScreenProps> = ({ onBack }) => {
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const { apiUrl, token, user } = useAuth();
  const { showToast } = useToast();
  const { pendingRecommendationId, setPendingRecommendationId } = useConsultation();

  const formatDate = (dateStr: string | undefined | null): string => {
    if (!dateStr) return '--';
    try {
      const isPlain = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
      const date = isPlain ? new Date(dateStr + 'T00:00:00') : new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString(activeLocale, { day: '2-digit', month: 'short', year: 'numeric' });
    } catch { return dateStr; }
  };

  const getLocalizedReason = (reasonStr: string) => {
    if (!reasonStr) return '';
    const reasonMap: Record<string, string> = {
      'General Consultation': t('appointment.generalConsultation', 'General Consultation'),
      'Diabetes Consultation': t('appointment.diabetesConsultation', 'Diabetes Consultation'),
      'Endocrinologist Consultation': t('appointment.endocrinologistConsultation', 'Endocrinologist Consultation'),
      'Dentist Consultation': t('appointment.dentistConsultation', 'Dentist Consultation'),
      'Gastric Specialist Consultation': t('appointment.gastricSpecialistConsultation', 'Gastric Specialist Consultation'),
      'Genetic Counselor Consultation': t('appointment.geneticCounselorConsultation', 'Genetic Counselor Consultation'),
      'Sleep Issues': t('appointment.sleepIssues', 'Sleep Issues'),
      'Smoking': t('appointment.smoking', 'Smoking'),
      'Sex Health': t('appointment.sexHealth', 'Sex Health'),
      'Other': t('common.other', 'Other')
    };
    return reasonMap[reasonStr] || reasonStr;
  };

  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<any | null>(null);
  const [profileDoctor, setProfileDoctor] = useState<any | null>(null);
  const [date, setDate] = useState('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('General Consultation');
  const [patientNotes, setPatientNotes] = useState('');

  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showPendingWarning, setShowPendingWarning] = useState(false);
  const [showPaymentDisclaimer, setShowPaymentDisclaimer] = useState(false);

  // Rating states
  const [ratingApptId, setRatingApptId] = useState<string | null>(null);
  const [ratingVal, setRatingVal] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');

  // Download states
  const [downloadingApptInvoiceId, setDownloadingApptInvoiceId] = useState<string | null>(null);
  const [downloadingPrescriptionId, setDownloadingPrescriptionId] = useState<string | null>(null);

  const handleDownloadAppointmentInvoice = async (apptId: string) => {
    if (downloadingApptInvoiceId) return;
    setDownloadingApptInvoiceId(apptId);
    try {
      const url = `${apiUrl}/appointments/${apptId}/invoice`;
      await downloadFile({
        url,
        filename: `Invoice-Consultation-${apptId.slice(-6).toUpperCase()}.pdf`,
        token
      });
      showToast('Invoice downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Error downloading consultation invoice:', err);
      showToast(err.message || 'Failed to download invoice.', 'error');
    } finally {
      setDownloadingApptInvoiceId(null);
    }
  };

  const handleDownloadPrescription = async (apptId: string, prescriptionUrl: string) => {
    if (downloadingPrescriptionId) return;
    setDownloadingPrescriptionId(apptId);
    try {
      const url = prescriptionUrl.startsWith('http')
        ? prescriptionUrl
        : `${apiUrl.replace(/\/api$/, '')}${prescriptionUrl}`;
      // Signed links end in ?exp=..&sig=..; take the extension from the path only
      const pathExt = (prescriptionUrl.split(/[?#]/)[0].split('/').pop() || '').split('.').pop() || '';
      const ext = /^(pdf|png|jpe?g|webp|heic)$/i.test(pathExt) ? pathExt.toLowerCase() : 'pdf';
      await downloadFile({
        url,
        filename: `Prescription-${apptId.slice(-6).toUpperCase()}.${ext}`,
        token
      });
      showToast('Prescription downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Error downloading prescription:', err);
      showToast(err.message || 'Failed to download prescription.', 'error');
    } finally {
      setDownloadingPrescriptionId(null);
    }
  };

  // Generate next 14 days for the date picker
  const upcomingDates = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    // Local calendar date (toISOString() is UTC: before 05:30 IST it gave yesterday's date)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  const defaultReasons = [
    'High Stress',
    'Sleep Issues',
    'Smoking',
    'Sex Health',
    'General Consultation',
    'Diabetes Consultation',
    'Endocrinologist Consultation',
    'Dentist Consultation',
    'Gastric Specialist Consultation',
    'Genetic Counselor Consultation',
    'Other'
  ];
  const [reasons, setReasons] = useState<string[]>(defaultReasons);

  useEffect(() => {
    fetchDoctors();
    fetchAppointments();

    if (pendingRecommendationId) {
      fetchRecommendationMetadata(pendingRecommendationId);
    }
  }, [pendingRecommendationId]);

  const fetchRecommendationMetadata = async (recId: string) => {
    if (recId.startsWith('pending_')) {
      const parsedReason = recId.replace('pending_', '');
      if (parsedReason && !defaultReasons.includes(parsedReason)) {
        setReasons(prev => [...prev, parsedReason]);
      }
      if (parsedReason) setReason(parsedReason);
      return;
    }
    try {
      const res = await apiFetch(`${apiUrl}/patient/consultations/${recId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const recReason = data.recommendation.reason || data.recommendation.recommendedSpecialty;
        if (recReason && !defaultReasons.includes(recReason)) {
          setReasons(prev => [...prev, recReason]);
        }
        if (recReason) setReason(recReason);
      }
    } catch (err) {
      console.error('Failed to fetch recommendation metadata', err);
    }
  };

  useEffect(() => {
    if (selectedDoctor && date) {
      fetchSlots();
    } else {
      setAvailableSlots([]);
    }
  }, [selectedDoctor, date]);

  const isMatchingSpecialty = (doc: any): boolean => {
    const targetSpec = (sessionStorage.getItem('mito_target_specialty') || '').toLowerCase();
    const activeJourney = (user?.cancerJourney || (localStorage.getItem('fastgluco_active_mode') as string) || '').toLowerCase();

    if (!targetSpec && !activeJourney) return false;
    const docText = `${doc.name || ''} ${doc.specialty || ''} ${doc.department || ''} ${doc.qualification || ''} ${doc.description || ''} ${doc.bio || ''}`.toLowerCase();

    if (targetSpec.includes('gynaec') || targetSpec.includes('gynec') || targetSpec.includes('pcod') || activeJourney === 'pcod') {
      return docText.includes('gynaec') || docText.includes('gynec') || docText.includes('obgyn') || docText.includes('endocrin') || docText.includes('women') || docText.includes('pcod');
    }
    if (targetSpec.includes('diabet') || targetSpec.includes('endocrin') || activeJourney === 'diabetes') {
      return docText.includes('diabet') || docText.includes('endocrin') || docText.includes('metabol') || docText.includes('physician');
    }
    if (targetSpec.includes('cardio') || activeJourney === 'hypertension' || activeJourney === 'cardiac') {
      return docText.includes('cardio') || docText.includes('heart') || docText.includes('vascular') || docText.includes('physician');
    }
    if (targetSpec.includes('neuro') || activeJourney === 'parkinson') {
      return docText.includes('neuro') || docText.includes('brain') || docText.includes('movement') || docText.includes('parkinson');
    }
    if (targetSpec.includes('geriat') || targetSpec.includes('preventive') || activeJourney === 'ageing') {
      return docText.includes('geriat') || docText.includes('preventive') || docText.includes('physician') || docText.includes('longevity');
    }
    if (targetSpec.includes('oncol') || targetSpec.includes('cancer') || activeJourney === 'treatment' || activeJourney === 'prevention' || activeJourney === 'secondary_prevention') {
      return docText.includes('oncol') || docText.includes('cancer') || docText.includes('chemo') || docText.includes('radiation') || docText.includes('surgical oncol');
    }
    if (targetSpec.includes('dent') || targetSpec.includes('oral') || targetSpec.includes('mouth')) {
      return docText.includes('dent') || docText.includes('oral') || docText.includes('caries');
    }
    return targetSpec ? docText.includes(targetSpec) : false;
  };

  const isRecommendedDoctor = (doc: any): boolean => {
    if (!doc) return false;
    // Strictly respect the database / admin configuration
    if (typeof doc.isRecommended === 'boolean') {
      return doc.isRecommended;
    }
    return Boolean(doc.isRecommended);
  };

  const getDoctorFee = (doc: any): number => {
    if (!doc) return 0;
    if (doc.consultationFee !== undefined && doc.consultationFee !== null && doc.consultationFee !== '') {
      const f = Number(doc.consultationFee);
      if (!isNaN(f) && f > 0) return f;
    }
    if (doc.onlineConsultationFee !== undefined && doc.onlineConsultationFee !== null && doc.onlineConsultationFee !== '') {
      const f = Number(doc.onlineConsultationFee);
      if (!isNaN(f) && f > 0) return f;
    }
    return 0;
  };

  const fetchDoctors = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/patient/doctors`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();

      const targetSpec = sessionStorage.getItem('mito_target_specialty');
      if (targetSpec) {
        const customReason = `${targetSpec} Consultation`;
        setReasons(prev => prev.includes(customReason) ? prev : [customReason, ...prev]);
        setReason(customReason);
      }

      // Sort: Recommended doctors FIRST, then specialty matches, then highest rated, then most experienced, then lowest fee
      const sorted = [...data].sort((a: any, b: any) => {
        const recA = isRecommendedDoctor(a) ? 1 : 0;
        const recB = isRecommendedDoctor(b) ? 1 : 0;
        if (recB !== recA) return recB - recA;

        const matchA = isMatchingSpecialty(a) ? 1 : 0;
        const matchB = isMatchingSpecialty(b) ? 1 : 0;
        if (matchB !== matchA) return matchB - matchA;

        const ratingA = a.avgRating ?? -1;
        const ratingB = b.avgRating ?? -1;
        if (ratingB !== ratingA) return ratingB - ratingA;

        const expA = a.experience ?? 0;
        const expB = b.experience ?? 0;
        if (expB !== expA) return expB - expA;

        const feeA = getDoctorFee(a);
        const feeB = getDoctorFee(b);
        return feeA - feeB;
      });
      setDoctors(sorted);

      if (sorted.length > 0 && !selectedDoctor) {
        setSelectedDoctor(sorted[0]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAppointments = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/patient/appointments`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setAppointments(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSlots = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/patient/doctors/${selectedDoctor._id}/slots?date=${date}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setAvailableSlots(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleBook = async () => {
    if (!selectedDoctor || !date || !selectedSlot || !reason) {
      showToast(t('appt.fillAllDetails', 'Please fill all appointment details'), 'error');
      return;
    }

    // Check if user already has a pending appointment
    const hasPending = appointments.some(
      (a: any) => a.status === 'pending'
    );
    if (hasPending && !showPendingWarning) {
      setShowPendingWarning(true);
      return;
    }
    setShowPendingWarning(false);

    const fee = getDoctorFee(selectedDoctor);
    if (fee > 0) {
      setShowPaymentDisclaimer(true);
    } else {
      confirmBook();
    }
  };

  const confirmBook = async () => {
    setLoading(true);
    // Appointment created by this attempt; released via cancel-payment if checkout can't be completed
    let createdAppointmentId: string | null = null;
    let checkoutOpened = false;
    const releasePendingAppointment = async (appointmentId: string) => {
      try {
        await apiFetch(`${apiUrl}/patient/appointments/${appointmentId}/cancel-payment`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        fetchAppointments();
      } catch (e) {
        console.error(e);
      }
    };
    try {
      // Load the payment gateway first so a failed script load never leaves a pending slot behind
      if (getDoctorFee(selectedDoctor) > 0) {
        try {
          await ensureRazorpay();
        } catch {
          showToast(t('appt.paymentGatewayUnavailable', 'Could not load the payment gateway. Please check your connection and try again.'), 'error');
          setLoading(false);
          return;
        }
      }

      const res = await apiFetch(`${apiUrl}/patient/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          doctorId: selectedDoctor._id,
          date,
          time: selectedSlot,
          reason,
          patientNotes,
          type: 'online',
          recommendationId: pendingRecommendationId
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || t('appt.errorBooking', 'Error booking appointment'), 'error');
        setLoading(false);
        return;
      }

      const appointment = data.appointment;

      // Handle Razorpay checkout for Appointments
      if (data.razorpayOrder && data.razorpayOrder.amount > 0) {
        // Paid appointment awaiting checkout (free ones are never released)
        createdAppointmentId = appointment?._id || null;
        const options = {
          key: data.razorpayOrder.keyId,
          amount: data.razorpayOrder.amount,
          currency: data.razorpayOrder.currency,
          name: 'Mito_Reboot',
          description: t('appt.consultationDescription', { name: selectedDoctor.name }, `Online Video Consultation with Dr. ${selectedDoctor.name}`),
          order_id: data.razorpayOrder.id,
          handler: async (response: any) => {
            setLoading(true);
            try {
              const verifyRes = await apiFetch(`${apiUrl}/patient/appointments/verify-payment`, { timeoutMs: 180000,
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  appointmentId: appointment._id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature
                })
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok) throw new Error(verifyData.message || t('appt.paymentVerificationFailed', 'Payment verification failed.'));

              showToast(t('appt.paymentConfirmed', 'Payment successful and appointment confirmed!'), 'success');
              setPendingRecommendationId(null);
              await fetchAppointments();
              fetchSlots();
            } catch (err: any) {
              showToast(err.message || t('appt.paymentVerifyError', 'Error verifying Razorpay payment signature.'), 'error');
            } finally {
              setLoading(false);
            }
          },
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
            contact: user?.mobileNumber || ''
          },
          theme: {
            color: '#4F46E5' // Indigo
          },
          modal: {
            ondismiss: async () => {
              setLoading(false);
              await releasePendingAppointment(appointment._id);
            }
          }
        };

        await ensureRazorpay();
        const rzp = new (window as any).Razorpay(options);
        // Razorpay keeps its modal open after a failed attempt so the user can retry;
        // closing it fires ondismiss above, which releases the pending slot.
        rzp.on('payment.failed', (response: any) => {
          const reason = response?.error?.description || '';
          showToast(t('appt.paymentFailedReason', { reason }, `Payment failed: ${reason}`), 'error');
        });
        rzp.open();
        checkoutOpened = true;
      } else {
        // Offline or free online consultation
        showToast(t('appt.requestedSuccess', 'Appointment requested successfully!'), 'success');
        setPendingRecommendationId(null);
        resetForm();
      }
    } catch (e) {
      showToast(t('appt.errorConnecting', 'Error connecting to server'), 'error');
      setLoading(false);
      // Created but checkout never opened: release the pending slot
      if (createdAppointmentId && !checkoutOpened) {
        releasePendingAppointment(createdAppointmentId);
      }
    }
  };

  const resetForm = () => {
    setSelectedDoctor(null);
    setDate('');
    setSelectedSlot('');
    setReason('General Consultation');
    setPatientNotes('');
    setPendingRecommendationId(null);
    setLoading(false);
    fetchAppointments();
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingApptId) return;
    try {
      const res = await apiFetch(`${apiUrl}/patient/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          appointmentId: ratingApptId,
          rating: ratingVal,
          feedbackText
        })
      });
      if (res.ok) {
        showToast('Thank you for your feedback!', 'success');
        setRatingApptId(null);
        setFeedbackText('');
        fetchAppointments();
      } else {
        showToast('Error saving feedback', 'error');
      }
    } catch (e) {
      showToast('Server error during feedback save', 'error');
    }
  };
  // ---- Display-only helpers (presentation; no business logic) ----
  const cardCls = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';
  const labelCls = 'flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2';
  const modalBackdropCls = 'fixed inset-0 bg-slate-950/55 flex items-end sm:items-center justify-center z-50 p-3 sm:p-4';
  const modalPanelCls = 'bg-white dark:bg-slate-900 rounded-2xl w-full border border-slate-200 dark:border-slate-800 shadow-lg';
  const bookingSteps = [
    { label: t('apptUi.stepDoctor', 'Doctor'), done: Boolean(selectedDoctor) },
    { label: t('apptUi.stepDate', 'Date'), done: Boolean(date) },
    { label: t('apptUi.stepTime', 'Time'), done: Boolean(selectedSlot) },
    { label: t('apptUi.stepConfirm', 'Confirm'), done: false }
  ];
  const activeStepIdx = bookingSteps.findIndex(s => !s.done);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="pb-28 pt-3 px-4 max-w-2xl mx-auto min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-3 px-4 pt-5 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800"
      >
        <HealthBandPattern icon={Stethoscope} className="!text-primary dark:!text-blue-400" />
        <div className="relative flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300 text-xs font-medium">
              <Stethoscope className="h-3.5 w-3.5" />
              {t('appointment.consultation', 'Consultation')}
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight mt-2">{t('appointment.bookAppointment', 'Book Appointment')}</h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <Video className="h-3.5 w-3.5 shrink-0" />
              <span>{t('appointment.inAppVideoCall', 'In-app video consultation')}</span>
            </p>
          </div>
          {onBack && (
            <button
              onClick={onBack}
              aria-label={t('common.back', 'Back')}
              className="h-9 w-9 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
        </div>
      </motion.section>

      {/* Step indicator card overlapping the band (derived from current selections; display only) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08, duration: 0.35 }}
        className="relative z-10 -mt-10 mb-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 px-2 py-3.5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)]"
      >
        <div className="grid grid-cols-4 gap-1.5">
          {bookingSteps.map((step, i) => {
            const isActive = i === activeStepIdx;
            return (
              <div
                key={step.label + i}
                className="min-w-0"
              >
                <div className="flex flex-col items-center gap-1 min-w-0">
                  <span
                    className={`h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold ${step.done
                      ? 'bg-emerald-500 text-white'
                      : isActive
                        ? 'bg-primary dark:bg-blue-500 text-white ring-4 ring-blue-100 dark:ring-blue-500/25'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                      }`}
                  >
                    {step.done ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : i + 1}
                  </span>
                  <span className={`max-w-full text-[11px] font-medium truncate leading-tight ${step.done || isActive ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>{step.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>

      <div className="space-y-4">
        {/* Step 1: Choose doctor */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.35 }}
          className={`${cardCls} p-4`}
        >
          <SectionTitle
            icon={Stethoscope}
            tone="bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300"
            title={t('appointment.selectSpecialist', 'Select Specialist')}
            hint={t('apptUi.selectSpecialistHint', 'Tap a card to select. Tap the photo for the full profile.')}
          />
          <div className="grid grid-cols-1 gap-2.5">
            {doctors.map(doc => {
              // "Recommended" only means something when not every doctor has it
              const isRec = isRecommendedDoctor(doc) && doctors.some(d => !isRecommendedDoctor(d));
              const isSelected = selectedDoctor?._id === doc._id;
              const avatarSrc = getAvatarUrl(doc.avatar, apiUrl);
              const effectiveDuration = doc.slotDuration || 30;

              const isDental = Boolean(
                (doc.specialty && /dent|oral/i.test(doc.specialty)) ||
                (doc.qualification && /bds|mds|dent/i.test(doc.qualification)) ||
                (doc.focusTitle && /dent|oral/i.test(doc.focusTitle))
              );

              const isMetabolic = Boolean(
                (doc.specialty && /metabolic|cancer|oncol|radiation/i.test(doc.specialty)) ||
                (doc.qualification && /oncology|metabolic/i.test(doc.qualification)) ||
                (doc.focusTitle && /metabolic|cancer/i.test(doc.focusTitle))
              );

              const isPsychological = Boolean(
                (doc.specialty && /psycho|counsel|mental|addiction/i.test(doc.specialty)) ||
                (doc.qualification && /psycho|counsel|mental/i.test(doc.qualification)) ||
                (doc.focusTitle && /psycho|mental|counsel/i.test(doc.focusTitle))
              );

              const isSleep = Boolean(
                (doc.specialty && /sleep|pulmon|respiratory/i.test(doc.specialty)) ||
                (doc.focusTitle && /sleep/i.test(doc.focusTitle))
              );

              const focusTitle = doc.focusTitle || (
                isDental
                  ? 'Preventive Dentistry Focus'
                  : isMetabolic
                    ? 'Metabolic Lifestyle Modulation Focus'
                    : isPsychological
                      ? 'Psychological Support Focus'
                      : isSleep
                        ? 'Sleep Evaluation Focus'
                        : 'Specialist Consultation Focus'
              );

              const focusIcon = doc.focusIcon || (
                isDental
                  ? '🦷'
                  : isMetabolic
                    ? '🎗️'
                    : isPsychological
                      ? '🧠'
                      : isSleep
                        ? '🌙'
                        : '🩺'
              );

              const noteText = (isDental && (!doc.sleepEvaluationNote || /restorative sleep/i.test(doc.sleepEvaluationNote)))
                ? 'Oral health & preventive dentistry for systemic wellness, early screening, and cavity prevention'
                : (isPsychological && (!doc.sleepEvaluationNote || /restorative sleep/i.test(doc.sleepEvaluationNote)))
                  ? 'for emotional wellbeing, coping strategies, and psychological support'
                  : (isMetabolic && (!doc.sleepEvaluationNote || /restorative sleep/i.test(doc.sleepEvaluationNote)))
                    ? 'Metabolic lifestyle modulation for cancer prevention and cancer therapy'
                    : doc.sleepEvaluationNote;
              // Card summary: drop titles/roles ("Founder and Chairman ...") and keep it to the first sentence;
              // the full text stays in View Profile
              // (no regex lookbehind: unsupported on iOS < 16.4 Safari/WKWebView)
              const cardNote = String(noteText || '')
                .replace(/([.!?])\s+/g, '$1\u0000')
                .split('\u0000')
                .filter((sent: string) => sent && !/founder|chairman|\bceo\b|managing director/i.test(sent))
                .slice(0, 1)
                .join(' ')
                .replace(/[.\s]+$/, '');

              const pillCls = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium';
              const neutralPillCls = `${pillCls} bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300`;

              return (
                <div
                  key={doc._id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDoctor(doc);
                    }
                  }}
                  onClick={() => setSelectedDoctor(doc)}
                  className={`group relative text-left p-3.5 rounded-xl border transition-colors duration-200 flex flex-col cursor-pointer w-full min-w-0 overflow-hidden ${isSelected
                    ? 'border-primary dark:border-blue-500 bg-blue-50/50 dark:bg-blue-500/10 ring-1 ring-primary dark:ring-blue-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                  <div className="w-full min-w-0">
                    {/* Header: Avatar + Details + Selection indicator */}
                    <div className="flex items-start gap-2.5 w-full min-w-0">
                      {/* Avatar (tap opens full profile) */}
                      <div
                        className="relative shrink-0 cursor-pointer group/avatar"
                        style={{ width: 56, height: 56, minWidth: 56, minHeight: 56, maxWidth: 56, maxHeight: 56 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setProfileDoctor(doc);
                        }}
                        title="Click to view full doctor profile"
                      >
                        <div
                          className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-500/10 ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center font-semibold text-primary dark:text-blue-300 overflow-hidden group-hover/avatar:ring-2 group-hover/avatar:ring-primary/40 transition-all"
                          style={{ width: 56, height: 56, minWidth: 56, minHeight: 56, maxWidth: 56, maxHeight: 56 }}
                        >
                          {avatarSrc ? (
                            <img
                              src={avatarSrc}
                              alt={doc.name}
                              loading="lazy"
                              className="w-full h-full object-cover rounded-xl block"
                              style={{ width: 56, height: 56, minWidth: 56, minHeight: 56, maxWidth: 56, maxHeight: 56, objectFit: 'cover' }}
                              onError={(e) => {
                                const target = e.currentTarget as HTMLImageElement;
                                target.style.display = 'none';
                                if (target.nextElementSibling) {
                                  (target.nextElementSibling as HTMLElement).style.display = 'flex';
                                }
                              }}
                            />
                          ) : null}
                          <span
                            className="w-full h-full items-center justify-center font-semibold select-none text-base"
                            style={{ display: avatarSrc ? 'none' : 'flex' }}
                          >
                            {doc.name.replace(/^(Dr\.?|Ms\.?|Mr\.?)\s+/i, '').charAt(0) || 'D'}
                          </span>
                        </div>
                        <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 flex items-center justify-center text-white">
                          <Video className="h-2.5 w-2.5" />
                        </span>
                      </div>

                      {/* Name & Specialty */}
                      <div className="flex-1 min-w-0 pr-7">
                        <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-snug">
                          {doc.name}
                        </h4>
                        <p className="text-xs font-medium text-primary dark:text-blue-300 line-clamp-2 mt-0.5">
                          {doc.specialty}
                        </p>
                        {doc.qualification && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5" title={doc.qualification}>
                            {doc.qualification}
                          </p>
                        )}
                      </div>

                      {/* Selection indicator */}
                      <div className="absolute top-3.5 right-3.5 shrink-0">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${isSelected
                            ? 'bg-primary text-white'
                            : 'border-2 border-slate-300 dark:border-slate-600 bg-transparent group-hover:border-slate-400'
                            }`}
                        >
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Chips: Recommended + Rating + Experience + Duration + Hospital + Languages */}
                    <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                      {isRec && (
                        <span className={`${pillCls} bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300`}>
                          <BadgeCheck className="h-3 w-3" />
                          {t('appointment.recommended', 'Recommended')}
                        </span>
                      )}

                      {doc.avgRating != null && doc.avgRating > 0 && (
                        <span className={`${pillCls} bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200`}>
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          <span>{doc.avgRating.toFixed(1)}</span>
                          <span className="text-slate-500 dark:text-slate-400">({doc.ratingCount || 1})</span>
                        </span>
                      )}

                      {doc.experience != null && (
                        <span className={neutralPillCls}>
                          <GraduationCap className="h-3 w-3" /> {doc.experience} {t('appointment.yrsExpLabel', 'yrs exp')}
                        </span>
                      )}

                      <span className={neutralPillCls}>
                        <Timer className="h-3 w-3" /> {effectiveDuration}m
                      </span>

                      {doc.hospitalName && (
                        <span className={`${neutralPillCls} max-w-[160px]`} title={`Affiliated with ${doc.hospitalName}`}>
                          <Building2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{doc.hospitalName}</span>
                        </span>
                      )}

                      {doc.languagesKnown && doc.languagesKnown.length > 0 && (
                        <span className={`${neutralPillCls} max-w-full`}>
                          <Globe className="h-3 w-3 shrink-0" />
                          <span className="truncate">{doc.languagesKnown.join(', ')}</span>
                        </span>
                      )}
                    </div>

                    {/* Specialist focus callout */}
                    {cardNote && (
                      <div
                        className="mt-3 p-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800/50"
                      >
                        <div
                          className="font-semibold text-xs flex items-center gap-1.5 mb-0.5 text-slate-700 dark:text-slate-200"
                        >
                          <span>{focusIcon}</span>
                          <span className="line-clamp-1">{String(focusTitle).replace(/\s*focus\s*$/i, '')}</span>
                        </div>
                        <p className="text-xs leading-snug text-slate-600 dark:text-slate-300 line-clamp-2">
                          {cardNote}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Fee & actions footer */}
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 w-full">
                    <div className="flex items-baseline gap-1 min-w-0 whitespace-nowrap">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        ₹{getDoctorFee(doc)}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        / {effectiveDuration}m
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setProfileDoctor(doc);
                        }}
                        className="h-8 px-3 whitespace-nowrap rounded-lg text-xs font-semibold text-primary dark:text-blue-300 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-500/10 flex items-center gap-1 transition-colors cursor-pointer"
                        title="View doctor credentials, bio, and consultation info"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>{t('apptUi.viewProfile', 'View Profile')}</span>
                      </button>
                      <span className="h-8 hidden min-[400px]:inline-flex items-center gap-1 px-3 whitespace-nowrap rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800">
                        <Video className="w-3.5 h-3.5" /> {t('apptUi.videoCall', 'Video Call')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>

        {selectedDoctor && (
          <>
            {/* Step 2: Date & time */}
            <section className={`${cardCls} p-4`}>
              <SectionTitle
                icon={CalendarIcon}
                tone="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
                title={t('appointment.appointmentSchedule', 'Appointment Schedule')}
                hint={t('apptUi.scheduleHint', 'Pick a day, then an available time')}
              />

              {/* Online Video Consultation Info */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {t('appointment.inAppVideoCall', 'In-app video consultation')}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {selectedDoctor.slotDuration || 30} mins call with {selectedDoctor.name}
                    </span>
                  </div>
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white shrink-0">
                  ₹{getDoctorFee(selectedDoctor)}
                </span>
              </div>

              {/* Date strip */}
              <div className="mt-4">
                <label className={labelCls}>
                  <CalendarIcon className="h-3.5 w-3.5 text-slate-400" /> {t('appointment.chooseDate', 'Choose a Date')}
                </label>
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar no-scrollbar snap-x">
                  {upcomingDates.map(d => {
                    const dateObj = new Date(`${d}T00:00:00`);
                    const isSelected = date === d;
                    const isHoliday = (selectedDoctor?.holidays || []).includes(d);
                    const dayIdx = dateObj.getDay();
                    const dayKey = dayIdx === 0 ? 'sun' : dayIdx === 1 ? 'mon' : dayIdx === 2 ? 'tue' : dayIdx === 3 ? 'wed' : dayIdx === 4 ? 'thu' : dayIdx === 5 ? 'fri' : 'sat';
                    const dayLabel = t(`appointment.${dayKey}`, dateObj.toLocaleDateString('en-US', { weekday: 'short' }));
                    const monthLabel = dateObj.toLocaleDateString(activeLocale, { month: 'short' });
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => { if (!isHoliday) setDate(d); }}
                        disabled={isHoliday}
                        className={`snap-start flex-shrink-0 flex flex-col items-center justify-center w-[60px] h-[78px] rounded-xl border transition-colors cursor-pointer ${isHoliday
                          ? 'border-rose-100 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 opacity-60 cursor-not-allowed'
                          : isSelected
                            ? 'border-primary bg-primary text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                      >
                        <span className={`text-[11px] font-semibold ${isHoliday ? 'text-rose-400' : isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {dayLabel}
                        </span>
                        <span className={`text-xl font-semibold leading-tight ${isHoliday ? 'text-rose-600 dark:text-rose-400 line-through' : ''}`}>
                          {dateObj.getDate()}
                        </span>
                        <span className={`text-[11px] font-medium ${isHoliday ? 'text-rose-400' : isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'}`}>
                          {monthLabel}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {date && (
                <div className="mt-4">
                  <label className={labelCls}>
                    <Clock className="h-3.5 w-3.5 text-slate-400" /> {t('appointment.selectTime', 'Select Consultation Time')}
                  </label>
                  {availableSlots.length === 0 ? (
                    <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-500/10 rounded-xl p-3 text-xs text-amber-800 dark:text-amber-300 font-medium">
                      <Info className="h-4 w-4 shrink-0 mt-px" />
                      <span>{t('appointment.noSlotsAvailable', 'No slots available on this day. Please pick another date.')}</span>
                    </div>
                  ) : (() => {
                    const renderSlot = (slotObj: any, idx: number) => {
                      const slotTime = slotObj.time || slotObj;
                      let isAvailable = slotObj.isAvailable !== false;

                      // If date is today, disable past timeslots
                      const todayStr = getLocalDateString();
                      if (date === todayStr) {
                        const [sHour, sMin] = slotTime.split(':').map(Number);
                        const now = new Date();
                        const currentHour = now.getHours();
                        const currentMin = now.getMinutes();
                        if (sHour < currentHour || (sHour === currentHour && sMin < currentMin)) {
                          isAvailable = false;
                        }
                      }

                      return (
                        <button
                          key={`${slotTime}-${idx}`}
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => setSelectedSlot(slotTime)}
                          className={`min-h-[40px] px-1 py-2 rounded-xl border text-sm font-medium transition-colors text-center flex flex-col items-center justify-center leading-tight cursor-pointer ${!isAvailable
                            ? 'bg-slate-50 dark:bg-slate-800/40 border-dashed border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                            : selectedSlot === slotTime
                              ? 'bg-primary text-white border-primary'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary/50 dark:hover:border-blue-500/50'
                            }`}
                        >
                          <span className={!isAvailable ? 'line-through decoration-slate-300 dark:decoration-slate-600' : ''}>{slotTime}</span>
                          {!isAvailable && (
                            <span className="text-[11px] font-medium no-underline">
                              {slotObj.isAvailable === false ? t('appointment.booked', 'Booked') : t('appointment.past', 'Past')}
                            </span>
                          )}
                        </button>
                      );
                    };

                    // Display-only grouping by time of day (order inside each group is unchanged)
                    const groups: Record<SlotPeriod, { slotObj: any; idx: number }[]> = { morning: [], afternoon: [], evening: [], other: [] };
                    availableSlots.forEach((slotObj: any, idx) => {
                      groups[getSlotPeriod(String(slotObj?.time || slotObj))].push({ slotObj, idx });
                    });
                    const groupMeta: { key: SlotPeriod; label: string; icon: React.ElementType }[] = [
                      { key: 'morning', label: t('apptUi.morning', 'Morning'), icon: Sunrise },
                      { key: 'afternoon', label: t('apptUi.afternoon', 'Afternoon'), icon: Sun },
                      { key: 'evening', label: t('apptUi.evening', 'Evening'), icon: Moon },
                      { key: 'other', label: '', icon: Clock }
                    ];

                    return (
                      <div className="space-y-3.5">
                        {groupMeta.filter(g => groups[g.key].length > 0).map(g => {
                          const GroupIcon = g.icon;
                          return (
                            <div key={g.key}>
                              {g.label && (
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                                  <GroupIcon className="h-3.5 w-3.5" />
                                  {g.label}
                                  <span className="text-slate-300 dark:text-slate-600">·</span>
                                  <span className="font-medium text-slate-400 dark:text-slate-500">{groups[g.key].length}</span>
                                </p>
                              )}
                              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                {groups[g.key].map(({ slotObj, idx }) => renderSlot(slotObj, idx))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}
            </section>

            {/* Step 3: Details — asked once a time is picked (date -> time -> reason -> notes) */}
            {selectedSlot && (
              <section className={`${cardCls} p-4`}>
                <SectionTitle
                  icon={ClipboardList}
                  tone="bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
                  title={t('apptUi.visitDetails', 'Visit details')}
                  hint={t('apptUi.visitDetailsHint', 'Help the doctor prepare for your call')}
                />
                <div>
                  <label className={labelCls}>{t('appointment.reasonForAppt', 'Reason for Appointment')}</label>
                  <div className="relative">
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full h-10 pl-3.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors cursor-pointer"
                    >
                      {reasons.map(r => (
                        <option key={r} value={r} className="dark:bg-slate-900 dark:text-slate-100">{r}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  </div>
                </div>

                {/* Notes to Doctor — shown after slot selected */}
                <div className="mt-4">
                  <label className={labelCls}>
                    <MessageSquareText className="h-3.5 w-3.5 text-slate-400" /> {t('appointment.notesToDoctor', 'Notes for the Doctor (Optional)')}
                  </label>
                  <textarea
                    value={patientNotes}
                    onChange={e => setPatientNotes(e.target.value)}
                    placeholder={t('appointment.notesPlaceholder', 'Share any symptoms, concerns or context the doctor should know before your visit...')}
                    rows={3}
                    maxLength={500}
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none leading-relaxed transition-colors"
                  />
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 text-right mt-1">{patientNotes.length}/500</p>
                </div>
              </section>
            )}

            {/* Booking summary (display only) */}
            {selectedSlot && (
              <section className={`${cardCls} p-4`}>
                <SectionTitle
                  icon={ShieldCheck}
                  title={t('apptUi.summaryTitle', 'Booking summary')}
                  hint={t('apptUi.summaryHint', 'Check the details before you confirm')}
                />
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="flex items-center justify-between gap-2.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><Stethoscope className="h-3.5 w-3.5" />{t('apptUi.stepDoctor', 'Doctor')}</span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 text-right truncate">{selectedDoctor.name}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><CalendarIcon className="h-3.5 w-3.5" />{t('apptUi.stepDate', 'Date')}</span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 text-right">{formatDate(date)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><Clock className="h-3.5 w-3.5" />{t('apptUi.stepTime', 'Time')}</span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 text-right">{selectedSlot} · {selectedDoctor.slotDuration || 30}m</span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><ClipboardList className="h-3.5 w-3.5" />{t('apptUi.reasonShort', 'Reason')}</span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 text-right truncate">{getLocalizedReason(reason)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2.5 pt-3">
                    <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><CreditCard className="h-3.5 w-3.5" />{t('apptUi.consultationFee', 'Consultation fee')}</span>
                    <span className="text-base font-semibold text-primary dark:text-blue-300">₹{getDoctorFee(selectedDoctor)}</span>
                  </div>
                </div>
              </section>
            )}

            {/* Primary CTA — sticks above the bottom nav */}
            <div className="sticky bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] z-[5] -mx-1 px-1 pt-1">
              <button
                onClick={handleBook}
                disabled={loading || !selectedSlot}
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold disabled:bg-slate-300 dark:disabled:bg-slate-700 transition-colors flex items-center justify-center gap-2 px-4 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                <span className="truncate">
                  {loading
                    ? t('appointment.booking', 'Booking...')
                    : !date
                      ? t('appointment.pickDateToContinue', 'Pick a date to continue')
                      : !selectedSlot
                        ? t('appointment.pickTimeToContinue', 'Pick a time to continue')
                        : t('appointment.confirmBooking', 'Confirm & Book Video Appointment')}
                </span>
              </button>
            </div>

            {/* Pending appointment warning modal */}
            {showPendingWarning && (
              <div className={modalBackdropCls}>
                <div className={`${modalPanelCls} max-w-sm p-5 text-center`}>
                  <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center mx-auto mb-4 text-amber-600 dark:text-amber-300">
                    <AlertTriangle className="h-7 w-7" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">{t('diag.pendingApptExists', 'Pending Appointment Exists')}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                    {t('appt.alreadyHaveA', 'You already have a')} <strong className="text-amber-600 dark:text-amber-400">{t('appt.pendingApptWord', 'pending appointment')}</strong> {t('appt.waitingApprovalConfirm', 'waiting for doctor approval. Are you sure you want to book another one?')}
                  </p>
                  <div className="flex gap-2.5">
                    <button
                      onClick={() => setShowPendingWarning(false)}
                      className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {t('common.cancel', 'Cancel')}
                    </button>
                    <button
                      onClick={() => { setShowPendingWarning(false); confirmBook(); }}
                      className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary-dark text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      {t('appt.bookAnyway', 'Book Anyway')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Appointment history */}
        <section className={`${cardCls} p-4`}>
          <div className="flex items-start justify-between gap-2">
            <SectionTitle
              icon={Clock}
              tone="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              title={t('appointment.upcomingAndPastVisits', 'Upcoming & Past Visits')}
            />
            {appointments.length > 0 && (
              <span className="mt-2 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{appointments.length}</span>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {appointments.map(appt => (
              <div key={appt._id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                <div className="flex justify-between items-start gap-2.5">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-snug">
                      {appt.doctorId?.name
                        ? (/^(Dr|Ms|Mr|Mrs)\.?/i.test(appt.doctorId.name) ? appt.doctorId.name : `Dr. ${appt.doctorId.name}`)
                        : (appt.doctorName || 'Doctor')}
                    </h4>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatDate(appt.date)} {t('common.at', 'at')} {appt.time}</span>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${appt.paymentStatus === 'failed'
                      ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      : (appt.status === 'pending' || appt.status === 'confirmed') && isExpired(appt.date, appt.time)
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        : appt.status === 'confirmed'
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : appt.status === 'completed'
                            ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300'
                            : appt.status === 'cancelled'
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      }`}>
                      {appt.paymentStatus === 'failed'
                        ? t('appointment.paymentFailed', 'Payment Failed')
                        : (appt.status === 'pending' || appt.status === 'confirmed') && isExpired(appt.date, appt.time)
                          ? t('appointment.expired', 'Expired')
                          : appt.status === 'confirmed'
                            ? t('appointment.confirmed', 'Confirmed')
                            : appt.status === 'completed'
                              ? t('appointment.completed', 'Completed')
                              : appt.status === 'cancelled'
                                ? t('appointment.cancelled', 'Cancelled')
                                : t('appointment.pending', 'Pending')}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${appt.type === 'online' ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                      {appt.type === 'online' ? <Video className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                      {appt.type === 'online' ? t('appointment.online', 'Online') : t('appointment.offline', 'Offline')}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300"><span className="font-semibold text-slate-500 dark:text-slate-400">{t('diag.reason', 'Reason:')}</span> {getLocalizedReason(appt.reason)}</p>

                {appt.patientNotes?.trim() && (
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">{t('appt.myNotesToDoctor', '📝 My Notes to Doctor:')}</p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{appt.patientNotes}</p>
                  </div>
                )}

                {appt.meetingLink && appt.status === 'confirmed' && (
                  appt.type === 'online' ? (
                    <a
                      href={appt.meetingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full h-10 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-colors"
                    >
                      <Video className="h-4 w-4" />
                      {appt.meetingLink.includes('calendar.app.google') || appt.meetingLink.includes('calendar.google.com')
                        ? t('appt.openCalendarInvite', 'Open Google Calendar Invite')
                        : t('appt.joinGoogleMeet', 'Join Google Meet')}
                    </a>
                  ) : (
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('appt.clinicInstructions', '🏥 Clinic Instructions from Doctor:')}</p>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{appt.meetingLink}</p>
                    </div>
                  )
                )}

                {appt.notes && (
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 text-xs text-slate-600 dark:text-slate-300">
                    <p className="font-semibold text-slate-500 dark:text-slate-400">{t('diag.consultationNotes', 'Consultation Notes:')}</p>
                    <p className="mt-1 font-mono leading-relaxed">{appt.notes}</p>
                  </div>
                )}

                {appt.prescriptionText && (
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <p className="font-semibold text-slate-500 dark:text-slate-400">{t('diag.prescriptionNotes', 'Prescription Notes:')}</p>
                    <p className="mt-1 font-medium">{appt.prescriptionText}</p>
                  </div>
                )}

                {appt.prescriptionUrl && (
                  <button
                    onClick={() => handleDownloadPrescription(appt._id, appt.prescriptionUrl)}
                    disabled={downloadingPrescriptionId === appt._id}
                    className="flex items-center justify-center gap-2 w-full h-10 bg-primary hover:bg-primary-dark disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition-colors"
                  >
                    {downloadingPrescriptionId === appt._id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t('common.downloading', 'Downloading...')}</span>
                      </>
                    ) : (
                      <>
                        <FileText className="w-4 h-4" />
                        <span>{t('diag.viewPrescriptionAttachment', 'Download Prescription Attachment')}</span>
                      </>
                    )}
                  </button>
                )}

                {(appt.invoiceUrl || appt.status === 'completed' || appt.paymentStatus === 'paid') && (
                  <button
                    onClick={() => handleDownloadAppointmentInvoice(appt._id)}
                    disabled={downloadingApptInvoiceId === appt._id}
                    className="flex items-center justify-center gap-2 w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition-all"
                  >
                    {downloadingApptInvoiceId === appt._id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t('common.downloading', 'Downloading...')}</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4 text-primary dark:text-blue-300" />
                        <span>{t('diag.downloadInvoicePdf', 'Download Invoice PDF')}</span>
                      </>
                    )}
                  </button>
                )}

                {appt.status === 'completed' && !appt.hasFeedback && (
                  <button
                    onClick={() => setRatingApptId(appt._id)}
                    className="flex items-center justify-center gap-2 w-full h-10 text-sm font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors"
                  >
                    <Star className="h-4 w-4" />
                    {t('diag.giveFeedbackRating', 'Give Feedback & Rating')}
                  </button>
                )}

                {appt.feedback && (
                  <div className="bg-amber-50 dark:bg-amber-500/10 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300">
                    <div className="flex items-center gap-1.5 text-amber-500 font-bold mb-1">
                      <span>{'★'.repeat(appt.feedback.rating)}{'☆'.repeat(5 - appt.feedback.rating)}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">({appt.feedback.rating}/5)</span>
                    </div>
                    <p className="italic text-slate-600 dark:text-slate-400">"{appt.feedback.feedbackText}"</p>
                  </div>
                )}
              </div>
            ))}

            {appointments.length === 0 && (
              <div className="flex flex-col items-center text-center py-8">
                <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                  <CalendarIcon className="h-6 w-6" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('diag.noApptHistory', 'No appointment history found.')}</p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Feedback Modal */}
      {ratingApptId && (
        <div className={modalBackdropCls}>
          <div className={`${modalPanelCls} max-w-md p-5`}>
            <div className="flex items-center gap-2.5 mb-5">
              <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-amber-50 dark:bg-amber-500/10 shrink-0">
                <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
              </span>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('diag.consultationFeedback', 'Consultation Feedback')}</h3>
            </div>
            <form onSubmit={handleFeedbackSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">{t('diag.ratingLabel', 'Rating')}</label>
                <div className="flex gap-2 justify-center py-2">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRatingVal(star)}
                      className={`text-4xl leading-none transition-transform hover:scale-110 active:scale-95 ${star <= ratingVal ? 'text-amber-400' : 'text-slate-200 dark:text-slate-700'}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">{t('diag.yourReview', 'Your review')}</label>
                <textarea
                  required
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder={t('shareExperiencePlaceholder')}
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                  rows={3}
                ></textarea>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRatingApptId(null)}
                  className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary-dark text-sm font-semibold text-white transition-colors"
                >
                  {t('common.submit', 'Submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Disclaimer Modal */}
      {showPaymentDisclaimer && (
        <div className={modalBackdropCls}>
          <div className={`${modalPanelCls} max-w-md p-5 space-y-3`}>
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300 flex items-center justify-center shrink-0">
                <CreditCard className="h-5 w-5" />
              </span>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">{t('diag.redirectingPayment', 'Redirecting to Payment Gateway')}</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('apptUi.paymentConfirmPrefix', 'To confirm your online video consultation with')} <strong className="text-slate-900 dark:text-white">{/^(Dr|Ms|Mr|Mrs)\.?\s/i.test(String(selectedDoctor?.name || '')) ? selectedDoctor?.name : `Dr. ${selectedDoctor?.name}`}</strong>, {t('paymentRedirectNote')} <strong className="text-slate-900 dark:text-white">Rs. {getDoctorFee(selectedDoctor)}</strong>.
            </p>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3.5 py-3 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{selectedDoctor?.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{formatDate(date)} · {selectedSlot}</p>
              </div>
              <span className="text-base font-semibold text-slate-900 dark:text-white shrink-0">₹{getDoctorFee(selectedDoctor)}</span>
            </div>
            <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-500/10 p-3 rounded-xl text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-px text-amber-500" />
              <span>{t('apptUi.paymentDoNotClose', "Please do not close the window or hit back while the payment gateway loads. Once payment is confirmed, your appointment request will be saved as pending doctor's confirmation.")}</span>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowPaymentDisclaimer(false)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPaymentDisclaimer(false);
                  confirmBook();
                }}
                className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary-dark text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="h-4 w-4" />
                {t('apptUi.acceptAndPay', 'Accept & Pay')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Full Profile Inspection Modal */}
      {profileDoctor && (
        <div
          className={`${modalBackdropCls} animate-in fade-in duration-200`}
          onClick={() => setProfileDoctor(null)}
        >
          <div
            className={`${modalPanelCls} max-w-xl max-h-[90vh] flex flex-col overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Banner */}
            <div className="relative p-4 border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                className="absolute top-4 right-4 h-9 w-9 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start gap-4 pr-10">
                <div
                  className="rounded-xl bg-blue-50 dark:bg-blue-500/10 ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center font-semibold text-primary dark:text-blue-300 text-xl overflow-hidden shrink-0 relative"
                  style={{ width: 72, height: 72, minWidth: 72, minHeight: 72 }}
                >
                  {getAvatarUrl(profileDoctor.avatar, apiUrl) ? (
                    <img loading="lazy" decoding="async"
                      src={getAvatarUrl(profileDoctor.avatar, apiUrl)!}
                      alt={profileDoctor.name}
                      className="w-full h-full object-cover rounded-xl block"
                      style={{ width: 72, height: 72, objectFit: 'cover' }}
                      onError={(e) => {
                        const target = e.currentTarget as HTMLImageElement;
                        target.style.display = 'none';
                        if (target.nextElementSibling) {
                          (target.nextElementSibling as HTMLElement).style.display = 'flex';
                        }
                      }}
                    />
                  ) : null}
                  <span
                    className="w-full h-full items-center justify-center font-semibold select-none text-2xl"
                    style={{ display: getAvatarUrl(profileDoctor.avatar, apiUrl) ? 'none' : 'flex' }}
                  >
                    {profileDoctor.name.replace(/^(Dr\.?|Ms\.?|Mr\.?)\s+/i, '').charAt(0) || 'D'}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">
                    {profileDoctor.name}
                  </h3>
                  <p className="text-xs font-medium text-primary dark:text-blue-300 mt-1">
                    {profileDoctor.specialty}
                  </p>
                  {profileDoctor.qualification && (
                    <p className="flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <GraduationCap className="h-3.5 w-3.5 shrink-0 mt-px" />
                      <span>{profileDoctor.qualification}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 mt-4 flex-wrap">
                {isRecommendedDoctor(profileDoctor) && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300">
                    <BadgeCheck className="w-3 h-3" /> {t('appointment.recommended', 'Recommended')}
                  </span>
                )}
                {profileDoctor.avgRating != null && profileDoctor.avgRating > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                    <span>{profileDoctor.avgRating.toFixed(1)}</span>
                    <span className="text-slate-500 dark:text-slate-400">({profileDoctor.ratingCount} {profileDoctor.ratingCount === 1 ? t('apptUi.review', 'review') : t('apptUi.reviews', 'reviews')})</span>
                  </span>
                )}
                {profileDoctor.experience != null && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <GraduationCap className="h-3 w-3" /> {profileDoctor.experience} {t('apptUi.yrsExperience', 'yrs experience')}
                  </span>
                )}
                {profileDoctor.slotDuration && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <Timer className="h-3 w-3" /> {profileDoctor.slotDuration} {t('apptUi.minsSession', 'mins session')}
                  </span>
                )}
              </div>
            </div>

            {/* Modal Content - Scrollable */}
            <div className="p-4 space-y-4 overflow-y-auto max-h-[60vh] text-slate-700 dark:text-slate-200 text-xs">
              {/* Focus Banner */}
              {(profileDoctor.focusTitle || profileDoctor.sleepEvaluationNote) && (
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-500/10">
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-blue-700 dark:text-blue-300 mb-1">
                    <span>{profileDoctor.focusIcon || '🩺'}</span>
                    <span>{profileDoctor.focusTitle || t('apptUi.clinicalFocusArea', 'Clinical Focus Area')}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed italic">
                    "{profileDoctor.sleepEvaluationNote || profileDoctor.focusTitle}"
                  </p>
                </div>
              )}

              {/* Clinical Biography / About */}
              {profileDoctor.description && (
                <div>
                  <h4 className={labelCls}>
                    <FileText className="w-3.5 h-3.5 text-slate-400" /> {t('apptUi.aboutSpecialist', 'About Specialist')}
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl">
                    {profileDoctor.description}
                  </p>
                </div>
              )}

              {/* Hospital & Clinical Affiliation (if available) */}
              {(profileDoctor.hospitalName || profileDoctor.address) && (
                <div>
                  <h4 className={labelCls}>
                    <Building2 className="w-3.5 h-3.5 text-slate-400" /> {t('apptUi.hospitalAffiliation', 'Hospital & Clinical Affiliation')}
                  </h4>
                  <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl space-y-2 text-xs">
                    {profileDoctor.hospitalName && (
                      <div className="flex items-start gap-2">
                        <span className="font-semibold text-slate-500 dark:text-slate-400 shrink-0">🏥 {t('apptUi.primaryAffiliation', 'Primary Affiliation:')}</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{profileDoctor.hospitalName}</span>
                      </div>
                    )}
                    {profileDoctor.address && (
                      <div className="flex items-start gap-2 text-slate-500 dark:text-slate-400">
                        <span className="font-semibold shrink-0">📍 {t('apptUi.location', 'Location:')}</span>
                        <span>{profileDoctor.address}</span>
                      </div>
                    )}

                    {/* Notice Clarifying In-Person Visits */}
                    <div className="mt-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong className="block font-semibold text-amber-900 dark:text-amber-100">{t('appt.physicalClinicNotice', 'Physical Clinic Notice')}</strong>
                        {t('appt.physicalClinicNoticeBody', "Doctor's hospital affiliation is shown for professional credentials. For physical check-ups, biopsies, or surgical procedures, please visit the doctor's hospital directly or consult a cancer specialist in your town.")}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Specialist Contact Email */}
              {profileDoctor.email && (
                <div>
                  <h4 className={labelCls}>
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> {t('apptUi.specialistEmail', 'Specialist Email')}
                  </h4>
                  <a
                    href={`mailto:${profileDoctor.email}`}
                    className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 h-10 px-3.5 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-primary dark:hover:text-blue-300 transition-colors"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{profileDoctor.email}</span>
                  </a>
                </div>
              )}

              {/* Languages Spoken */}
              {profileDoctor.languagesKnown && profileDoctor.languagesKnown.length > 0 && (
                <div>
                  <h4 className={labelCls}>
                    <Globe className="w-3.5 h-3.5 text-slate-400" /> {t('apptUi.languagesSpoken', 'Languages Spoken')}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {profileDoctor.languagesKnown.map((lang: string) => (
                      <span
                        key={lang}
                        className="rounded-full px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Consultation Format & Fees */}
              <div>
                <h4 className={labelCls}>
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> {t('apptUi.consultationFormatFee', 'Consultation Format & Fee')}
                </h4>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10">
                        <Video className="w-3 h-3" /> {t('apptUi.onlineVideoConsultation', 'Online Video Consultation')}
                      </span>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 font-medium">
                        {t('apptUi.privateSessionWith', { name: profileDoctor.name }, `1-on-1 private video session with ${profileDoctor.name}`)}
                      </p>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                        {t('apptUi.durationMins', { mins: profileDoctor.slotDuration || 30 }, `Duration: ${profileDoctor.slotDuration || 30} mins`)}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xl font-semibold text-slate-900 dark:text-white">
                        ₹{getDoctorFee(profileDoctor)}
                      </span>
                      <span className="block text-[11px] font-medium text-slate-400">
                        {t('apptUi.perSession', 'per session')}
                      </span>
                    </div>
                  </div>

                  {(profileDoctor.feePolicy || profileDoctor.extraFeePer15Min) && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5">
                      <Info className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-px" />
                      <span>
                        {profileDoctor.feePolicy || `Additional ₹${profileDoctor.extraFeePer15Min}/- per 15 minutes applies if session exceeds ${profileDoctor.slotDuration || 30} mins.`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Patient Guidance Note */}
                <div className="mt-2.5 p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2.5">
                  <Info className="h-4 w-4 shrink-0 mt-px text-primary dark:text-blue-300" />
                  <div className="leading-relaxed">
                    <strong className="block font-semibold text-slate-900 dark:text-white mb-0.5">{t('apptUi.allBookingsOnlineTitle', 'All In-App Bookings are Online Video Calls')}</strong>
                    {t('apptUi.allBookingsOnlineBody', 'Appointments scheduled through this app are delivered via secure online video calls. For physical examinations, biopsies, or in-person treatments, please consult a cancer specialist in your town or visit your local hospital.')}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] sm:pb-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                className="h-10 px-4 rounded-xl font-semibold text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              >
                {t('apptUi.close', 'Close')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDoctor(profileDoctor);
                  setProfileDoctor(null);
                }}
                className="flex-1 h-10 px-4 rounded-xl font-semibold text-sm text-white bg-primary hover:bg-primary-dark flex items-center justify-center gap-2 cursor-pointer transition-colors min-w-0"
              >
                <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span className="truncate">{t('apptUi.selectAndChooseSlot', 'Select Specialist & Choose Slot')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
