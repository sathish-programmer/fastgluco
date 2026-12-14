import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Stethoscope, Camera, Calendar, History, Info, AlertCircle, Eye, Trash2, Edit2, Check, ExternalLink, ShoppingBag, ChevronRight, ClipboardCheck, ScanLine, X } from 'lucide-react';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from 'recharts';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService } from '../../services/habitsService';
import { apiFetch } from '../../utils/apiFetch';

interface DentalLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  onNavigateToShop?: (query: string) => void;
}

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const DentalLogScreen: React.FC<DentalLogScreenProps> = ({ onBack, onBookAppointment, onNavigateToShop }) => {
  const { user, token, apiUrl } = useAuth();
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  // Dental Consultation state
  const [sharpTooth, setSharpTooth] = useState<boolean | null>(null);
  const [tobacco, setTobacco] = useState<boolean | null>(null);
  const [illFittingDenture, setIllFittingDenture] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  // Tracker state
  const [history, setHistory] = useState<any[]>([]);
  const [trackerLoading, setTrackerLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [selectionMode, setSelectionMode] = useState<'enamel' | 'stain'>('enamel');
  const [enamelPoint, setEnamelPoint] = useState<{ x: number; y: number } | null>(null);
  const [stainPoint, setStainPoint] = useState<{ x: number; y: number } | null>(null);
  const [enamelColor, setEnamelColor] = useState<{ r: number; g: number; b: number } | null>(null);
  const [stainColor, setStainColor] = useState<{ r: number; g: number; b: number } | null>(null);
  const [calculatedScore, setCalculatedScore] = useState<number | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(300);
  const [canvasHeight, setCanvasHeight] = useState(300);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const trackerRef = useRef<HTMLDivElement | null>(null);

  const [selectedHistoryItem, setSelectedHistoryItem] = useState<any | null>(null);
  const [editingLog, setEditingLog] = useState<any | null>(null);

  useEffect(() => {
    if (tobacco === true) {
      setTimeout(() => {
        trackerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 150);
    }
  }, [tobacco]);

  // Load Dental consultation state and Tracker history
  useEffect(() => {
    const initData = async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        // Load consultation values
        const dentalLogs = await HabitsService.getRecentHabits(apiUrl, token, 'Dental', 1);
        if (dentalLogs.length > 0) {
          const val = dentalLogs[0].value;
          if (val.sharpTooth !== undefined) setSharpTooth(val.sharpTooth);
          if (val.tobacco !== undefined) setTobacco(val.tobacco);
          if (val.illFittingDenture !== undefined) setIllFittingDenture(val.illFittingDenture);
        }

        // Load tracker history
        const trackerLogs = await HabitsService.getRecentHabits(apiUrl, token, 'TobaccoStainTracker', 100);
        setHistory(trackerLogs);
      } catch (err) {
        console.error('Failed to load initial data', err);
      } finally {
        setLoading(false);
      }
    };
    initData();
  }, [user]);

  const loadHistory = async () => {
    if (!user?.id) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'TobaccoStainTracker', 100);
      setHistory(logs);
    } catch (err) {
      console.error('Failed to reload tracker logs', err);
    }
  };

  const handleSelectDental = async (fieldName: string, value: boolean) => {
    const nextSharpTooth = fieldName === 'sharpTooth' ? value : sharpTooth;
    const nextTobacco = fieldName === 'tobacco' ? value : tobacco;
    const nextIllFittingDenture = fieldName === 'illFittingDenture' ? value : illFittingDenture;

    if (fieldName === 'sharpTooth') setSharpTooth(value);
    if (fieldName === 'tobacco') setTobacco(value);
    if (fieldName === 'illFittingDenture') setIllFittingDenture(value);

    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Dental', {
        sharpTooth: nextSharpTooth,
        tobacco: nextTobacco,
        illFittingDenture: nextIllFittingDenture
      });
    } catch (err) {
      console.error('Failed to log dental log', err);
    } finally {
      setLoading(false);
    }
  };

  // Image Upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await apiFetch(`${apiUrl}/habits/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) throw new Error('Failed to upload image');
      const data = await response.json();
      setImageUrl(data.imageUrl);

      // Load image onto Canvas
      const img = new Image();
      // Use proxy or crossOrigin to avoid CORS issues
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Calculate aspect-ratio scaling
        const maxDim = 400;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = (maxDim / w) * h;
            w = maxDim;
          } else {
            w = (maxDim / h) * w;
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        setCanvasWidth(w);
        setCanvasHeight(h);

        ctx.drawImage(img, 0, 0, w, h);

        // Reset points
        setEnamelPoint(null);
        setStainPoint(null);
        setEnamelColor(null);
        setStainColor(null);
        setCalculatedScore(null);
        setSelectionMode('enamel');
      };
      // Prepend API URL if it's a relative uploads path
      const baseServerUrl = apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl;
      img.src = data.imageUrl.startsWith('http') ? data.imageUrl : `${baseServerUrl}${data.imageUrl}`;
    } catch (err) {
      console.error('Upload failed', err);
      showToast('Error uploading photo. Please try again.', 'error');
    } finally {
      setUploading(false);
      // Reset the file input values so onChange will trigger again even for the same file
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  // Capacitor Camera Capture handler
  const handleCapturePhoto = async () => {
    try {
      // Check and request camera permissions to prevent native crashes
      const checkPerms = await CapacitorCamera.checkPermissions();
      if (checkPerms.camera !== 'granted') {
        const reqPerms = await CapacitorCamera.requestPermissions({ permissions: ['camera'] });
        if (reqPerms.camera !== 'granted') {
          showToast('Camera permission is required to take photos.', 'error');
          return;
        }
      }

      const photo = await CapacitorCamera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.Uri,
        source: CameraSource.Camera
      });

      if (!photo.webPath) return;

      setUploading(true);
      const response = await fetch(photo.webPath);
      const blob = await response.blob();
      const file = new File([blob], `dental-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });

      const formData = new FormData();
      formData.append('image', file);

      const uploadRes = await apiFetch(`${apiUrl}/habits/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!uploadRes.ok) throw new Error('Failed to upload image');
      const data = await uploadRes.json();
      setImageUrl(data.imageUrl);

      // Load image onto Canvas
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const maxDim = 400;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = (maxDim / w) * h;
            w = maxDim;
          } else {
            w = (maxDim / h) * w;
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        setCanvasWidth(w);
        setCanvasHeight(h);

        ctx.drawImage(img, 0, 0, w, h);

        setEnamelPoint(null);
        setStainPoint(null);
        setEnamelColor(null);
        setStainColor(null);
        setCalculatedScore(null);
        setSelectionMode('enamel');
      };
      const baseServerUrl = apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl;
      img.src = data.imageUrl.startsWith('http') ? data.imageUrl : `${baseServerUrl}${data.imageUrl}`;
    } catch (err: any) {
      console.error('Capture/upload failed', err);
      if (err.message !== 'User cancelled photos app' && !err.message?.includes('cancelled')) {
        showToast('Error capturing or uploading photo. Please try again.', 'error');
      }
    } finally {
      setUploading(false);
    }
  };

  const [draggingMarker, setDraggingMarker] = useState<'enamel' | 'stain' | null>(null);

  const handleMarkerDrag = (clientX: number, clientY: number, type: 'enamel' | 'stain') => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    let x = Math.round(((clientX - rect.left) / rect.width) * canvas.width);
    let y = Math.round(((clientY - rect.top) / rect.height) * canvas.height);

    x = Math.max(0, Math.min(canvas.width, x));
    y = Math.max(0, Math.min(canvas.height, y));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      const rgb = { r: pixel[0], g: pixel[1], b: pixel[2] };

      if (type === 'enamel') {
        setEnamelColor(rgb);
        setEnamelPoint({ x, y });
      } else {
        setStainColor(rgb);
        setStainPoint({ x, y });
      }
    } catch (err) {
      console.error('Error fetching pixel data on drag', err);
      const mockColor = type === 'enamel' ? { r: 240, g: 235, b: 220 } : { r: 120, g: 90, b: 60 };
      if (type === 'enamel') {
        setEnamelColor(mockColor);
        setEnamelPoint({ x, y });
      } else {
        setStainColor(mockColor);
        setStainPoint({ x, y });
      }
    }
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!draggingMarker) return;
      handleMarkerDrag(e.clientX, e.clientY, draggingMarker);
    };

    const handleGlobalMouseUp = () => {
      if (draggingMarker) setDraggingMarker(null);
    };

    const handleGlobalTouchMove = (e: TouchEvent) => {
      if (!draggingMarker || e.touches.length === 0) return;
      handleMarkerDrag(e.touches[0].clientX, e.touches[0].clientY, draggingMarker);
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    window.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
    window.addEventListener('touchend', handleGlobalMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchmove', handleGlobalTouchMove);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  }, [draggingMarker]);

  // Canvas spot selector
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      const rgb = { r: pixel[0], g: pixel[1], b: pixel[2] };

      if (selectionMode === 'enamel') {
        setEnamelColor(rgb);
        const isFirstSelection = !enamelPoint;
        setEnamelPoint({ x, y });
        if (isFirstSelection) {
          setSelectionMode('stain');
        }
      } else {
        setStainColor(rgb);
        setStainPoint({ x, y });
      }
    } catch (err) {
      console.error('Error fetching pixel data', err);
      const mockColor = selectionMode === 'enamel' ? { r: 240, g: 235, b: 220 } : { r: 120, g: 90, b: 60 };
      if (selectionMode === 'enamel') {
        setEnamelColor(mockColor);
        const isFirstSelection = !enamelPoint;
        setEnamelPoint({ x, y });
        if (isFirstSelection) {
          setSelectionMode('stain');
        }
      } else {
        setStainColor(mockColor);
        setStainPoint({ x, y });
      }
    }
  };

  // Calculate score when enamel and stain colors are both selected
  useEffect(() => {
    if (enamelColor && stainColor) {
      const enamelBrightness = 0.299 * enamelColor.r + 0.587 * enamelColor.g + 0.114 * enamelColor.b;
      const stainBrightness = 0.299 * stainColor.r + 0.587 * stainColor.g + 0.114 * stainColor.b;

      if (enamelBrightness <= 0) {
        setCalculatedScore(100);
        return;
      }

      let diff = 1 - stainBrightness / enamelBrightness;
      if (diff < 0) diff = 0;

      // Scale difference to a 0-100 index (e.g. 50% darker = score 100)
      const scoreValue = Math.min(100, Math.max(0, Math.round(diff * 200)));
      setCalculatedScore(scoreValue);
    }
  }, [enamelColor, stainColor]);

  // Score categories
  const getCategoryLabel = (category: string) => {
    const lower = (category || '').toLowerCase();
    if (lower === 'minimal') return t('dental.minimal', 'Minimal');
    if (lower === 'mild') return t('dental.mild', 'Mild');
    if (lower === 'moderate') return t('dental.moderate', 'Moderate');
    if (lower === 'heavy') return t('dental.heavy', 'Heavy');
    return category;
  };

  const getCategory = (scoreVal: number) => {
    if (scoreVal <= 14) return { rawKey: 'Minimal', label: t('dental.minimal', 'Minimal'), color: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-500/10' };
    if (scoreVal <= 34) return { rawKey: 'Mild', label: t('dental.mild', 'Mild'), color: 'text-yellow-700 bg-yellow-50 dark:text-yellow-300 dark:bg-yellow-500/10' };
    if (scoreVal <= 59) return { rawKey: 'Moderate', label: t('dental.moderate', 'Moderate'), color: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-500/10' };
    return { rawKey: 'Heavy', label: t('dental.heavy', 'Heavy'), color: 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-500/10' };
  };

  // Save tracker reading
  const handleSaveReading = async () => {
    if (calculatedScore === null || !imageUrl) return;

    setTrackerLoading(true);
    try {
      const categoryLabel = getCategory(calculatedScore).rawKey;
      const targetDate = editingLog ? editingLog.value.date : new Date().toISOString();
      const payload = {
        score: calculatedScore,
        category: categoryLabel,
        imageUrl,
        enamelPoint,
        stainPoint,
        enamelColor,
        stainColor,
        canvasWidth,
        canvasHeight,
        date: targetDate
      };

      if (editingLog) {
        await HabitsService.deleteHabit(apiUrl, token, editingLog.id);
      }

      await HabitsService.logHabit(apiUrl, token, 'TobaccoStainTracker', payload, targetDate);

      // Reset tracker state
      setImageUrl('');
      setEnamelPoint(null);
      setStainPoint(null);
      setEnamelColor(null);
      setStainColor(null);
      setCalculatedScore(null);
      setEditingLog(null);

      // Reload logs
      await loadHistory();
    } catch (err) {
      console.error('Failed to save reading', err);
      showToast('Failed to save reading. Please try again.', 'error');
    } finally {
      setTrackerLoading(false);
    }
  };

  const [dentalReadingToDelete, setDentalReadingToDelete] = useState<string | null>(null);

  // Delete tracker reading
  const confirmDeleteReading = async () => {
    if (!dentalReadingToDelete) return;
    const id = dentalReadingToDelete;
    setDentalReadingToDelete(null);
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      setSelectedHistoryItem(null);
      showToast('Reading deleted successfully.', 'success');
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete reading', err);
      showToast('Failed to delete reading. Please try again.', 'error');
    }
  };

  // Edit tracker reading
  const handleStartEdit = (log: any) => {
    setSelectedHistoryItem(null);
    setEditingLog(log);

    setImageUrl(log.value.imageUrl);
    setEnamelPoint(log.value.enamelPoint);
    setStainPoint(log.value.stainPoint);
    setEnamelColor(log.value.enamelColor);
    setStainColor(log.value.stainColor);
    setCalculatedScore(log.value.score);
    setCanvasWidth(log.value.canvasWidth || 300);
    setCanvasHeight(log.value.canvasHeight || 300);

    setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        canvas.width = log.value.canvasWidth || 300;
        canvas.height = log.value.canvasHeight || 300;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      const baseServerUrl = apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl;
      img.src = log.value.imageUrl.startsWith('http') ? log.value.imageUrl : `${baseServerUrl}${log.value.imageUrl}`;
    }, 200);

    setTimeout(() => {
      trackerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 300);
  };

  // Date and Lockout calculations
  const latestReading = history.length > 0 ? history[0] : null;
  const lastReadingDate = latestReading ? new Date(latestReading.value.date) : null;
  const nextReadingDate = lastReadingDate ? new Date(lastReadingDate.getTime() + 28 * 24 * 60 * 60 * 1000) : null;
  const daysRemaining = nextReadingDate ? Math.ceil((nextReadingDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 0;
  const isDue = daysRemaining <= 0;

  // Chart data formatting (at least 2 readings)
  const chartData = [...history]
    .reverse()
    .map(log => ({
      date: new Date(log.value.date).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' }),
      score: log.value.score
    }));

  // Presentation helpers (class names only)
  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const pillCls = (active: boolean, tone: 'good' | 'bad') =>
    `flex-1 min-w-0 h-11 px-3 rounded-full text-sm font-semibold border whitespace-nowrap truncate transition-colors disabled:opacity-50 ${
      active
        ? tone === 'good'
          ? 'bg-emerald-500 border-emerald-500 text-white'
          : 'bg-rose-500 border-rose-500 text-white'
        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
    }`;
  const products = [
    {
      brand: 'Cureveda',
      name: 'Cureveda Sparkle Oil Pulling for Mouth, Healthy Teeth & Gums',
      alt: 'Cureveda Sparkle Oil Pulling',
      img: 'https://m.media-amazon.com/images/I/516okkFJFrL.jpg',
      price: '₹755'
    },
    {
      brand: 'Sensodyne',
      name: 'Sensodyne Expert White Toothpaste 70gm X 02, 140GM',
      alt: 'Sensodyne Expert White Toothpaste',
      img: 'https://m.media-amazon.com/images/I/41Opw6qZhdL.jpg',
      price: '₹500'
    },
    {
      brand: 'Oral-B',
      name: 'Oral B Cross Action AA Battery Electric Toothbrush for Adults',
      alt: 'Oral B Cross Action Electric Toothbrush',
      img: 'https://m.media-amazon.com/images/I/413HAuxlHPL.jpg',
      price: '₹480'
    }
  ];
  const productRowCls = 'flex items-center gap-3 px-4 py-3';
  const productImgWrapCls = 'h-16 w-16 shrink-0 rounded-xl bg-white border border-slate-200/70 dark:border-slate-700 flex items-center justify-center p-1.5 overflow-hidden';
  const amazonBtnCls = 'shrink-0 h-8 px-3 bg-amber-400 hover:bg-amber-300 text-slate-900 font-semibold text-xs rounded-lg flex items-center gap-1 whitespace-nowrap transition-colors';

  return (
    <div
      className="pb-24 pt-6 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      {/* Header */}
      <div className="sub-page-internal-header sticky top-0 z-20 -mx-4 px-4 py-3 mb-4 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">{t('dental.dentalHealth', 'Dental Health')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('dental.damageBreadcrumb', 'Damage · Dental')}</p>
        </div>
      </div>

      <div className="space-y-4">
      {/* Info check */}
      <div className={`${cardCls} p-4 flex items-start gap-3`}>
        <span className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 flex items-center justify-center">
          <Stethoscope className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('dental.oralHealthCheck', 'Oral Health Check')}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
            {t('dental.oralHealthDesc', 'Poor dental health, sharp teeth, and tobacco staining are linked to chronic inflammation and increased risk of oral cancers.')}
          </p>
        </div>
      </div>

      {/* Consultation Questions */}
      <div className={`${cardCls} overflow-hidden`}>
        <div className="p-4 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800">
          <span className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-300 flex items-center justify-center">
            <ClipboardCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('dental.selfAssessment', 'Self Assessment')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('dental.selfAssessmentCaption', 'Answer three quick questions about your teeth')}</p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {/* Q1: Sharp Tooth */}
        <div className="p-4">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 mb-3">{t('dental.doYouHaveSharpTooth', 'Do you have any sharp tooth?')}</p>
          <div className="flex gap-2">
            <button
              onClick={() => handleSelectDental('sharpTooth', true)}
              disabled={loading}
              className={pillCls(sharpTooth === true, 'bad')}
            >
              {t('common.yes', 'Yes')}
            </button>
            <button
              onClick={() => handleSelectDental('sharpTooth', false)}
              disabled={loading}
              className={pillCls(sharpTooth === false, 'good')}
            >
              {t('common.no', 'No')}
            </button>
          </div>

          {sharpTooth === true && (
            <ConsultationBanner
              sourceModule="Dental"
              reason="Dentist Consultation"
              triggerCondition="Has sharp tooth"
              riskLevel="Medium"
              recommendedSpecialty="Dentist"
              title={t('recommendationTitle')}
              description={t('dental.sharpToothConsultDesc', 'A sharp tooth can cause chronic irritation which might lead to complications over time. Please consult a dentist.')}
              colorTheme="amber"
              onBookAppointment={onBookAppointment!}
            />
          )}

          {sharpTooth === false && (
            <div className="mt-3 p-3 bg-emerald-50/70 dark:bg-emerald-500/10 rounded-xl border border-emerald-200/80 dark:border-emerald-500/25">
              <p className="text-emerald-700 dark:text-emerald-300 text-[13px] font-medium">{t('dental.goodMaintainHygiene', 'Good! Keep maintaining your oral hygiene.')}</p>
            </div>
          )}
        </div>

        {/* Q2: Tobacco Staining */}
        <div className="p-4">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 mb-3">{t('dental.tobaccoStaining', 'Do you have tobacco staining on your teeth?')}</p>
          <div className="flex gap-2">
            <button
              onClick={() => handleSelectDental('tobacco', true)}
              disabled={loading}
              className={pillCls(tobacco === true, 'bad')}
            >
              {t('common.yes', 'Yes')}
            </button>
            <button
              onClick={() => handleSelectDental('tobacco', false)}
              disabled={loading}
              className={pillCls(tobacco === false, 'good')}
            >
              {t('common.no', 'No')}
            </button>
          </div>

          {tobacco === true && (
            <>
              <ConsultationBanner
                sourceModule="Dental"
                reason="Dentist Consultation"
                triggerCondition="Has tobacco staining"
                riskLevel="Medium"
                recommendedSpecialty="Dentist"
                title={t('recommendationTitle')}
                description={t('dental.tobaccoConsultDesc', 'Tobacco staining requires professional cleaning and evaluation to prevent further damage.')}
                colorTheme="amber"
                onBookAppointment={onBookAppointment!}
              />

              {/* TOBACCO STAIN TRACKER (Rendered inline directly under Tobacco staining banner) */}
              <div ref={trackerRef} className="mt-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-600 dark:text-teal-300 flex items-center justify-center">
                      <ScanLine className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">{t('dental.tobaccoStainTracker', 'Tobacco Stain Tracker')}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('dental.trackerCaption', 'Photo check every 4 weeks')}</p>
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/10 px-2 py-0.5 rounded-full">
                    Mito Reboot
                  </span>
                </div>

                {/* Tracker Guide */}
                <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-300 text-xs leading-relaxed flex gap-2">
                  <Info className="h-4 w-4 text-primary dark:text-blue-300 shrink-0 mt-0.5" />
                  <div>
                    {t('dental.trackerGuide', 'Photograph the same front teeth using consistent light, angle, and distance every 4 weeks. Select the enamel and stained areas to track shade differences over time.')}
                  </div>
                </div>

                {/* Locked / Due State Display */}
                {!latestReading ? (
                  <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl p-3 text-center">
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300 block mb-0.5">{t('dental.noReadingsYet', 'NO READINGS YET')}</span>
                    <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">{t('dental.takeFirstPhoto', 'Take your first photo below')}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 p-2.5 rounded-xl">
                      <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 block mb-0.5 truncate">{t('dental.lastReading', 'Last Reading')}</span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {lastReadingDate ? lastReadingDate.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' }) : '-'}
                      </p>
                    </div>
                    <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-2.5 rounded-xl">
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 block mb-0.5 truncate">{t('dental.currentScore', 'Current Score')}</span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {latestReading.value.score} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">({getCategoryLabel(latestReading.value.category)})</span>
                      </p>
                    </div>
                    <div className={`p-2.5 rounded-xl border ${isDue ? 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25' : 'bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25'}`}>
                      <span className={`text-[11px] font-medium block mb-0.5 truncate ${isDue ? 'text-rose-700 dark:text-rose-300' : 'text-teal-700 dark:text-teal-300'}`}>
                        {t('dental.nextDue', 'Next Due')}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {isDue ? t('dental.readingDueNow', 'Reading due now') : t('dental.daysRemainingCount', { days: daysRemaining }, `${daysRemaining} days`)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Photo Capture / Analysis section */}
                {(!latestReading || isDue || imageUrl || editingLog) ? (
                  <div className="space-y-3">
                    {editingLog && (
                      <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl p-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Edit2 className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0" />
                          <span className="text-xs font-medium text-amber-800 dark:text-amber-200">
                            {t('dental.editingReadingFrom', 'Editing reading from')} {new Date(editingLog.value.date).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLog(null);
                            setImageUrl('');
                            setEnamelPoint(null);
                            setStainPoint(null);
                            setEnamelColor(null);
                            setStainColor(null);
                            setCalculatedScore(null);
                          }}
                          className="shrink-0 h-8 px-3 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-100 hover:bg-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 rounded-lg whitespace-nowrap transition-colors"
                        >
                          {t('common.cancel', 'Cancel')}
                        </button>
                      </div>
                    )}
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">{t('dental.stepAddPhoto', '1. Add a photo')}</span>

                    {imageUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl('');
                          setEnamelPoint(null);
                          setStainPoint(null);
                          setEnamelColor(null);
                          setStainColor(null);
                          setCalculatedScore(null);
                        }}
                        className="w-full h-11 px-4 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/25 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                      >
                        <Trash2 className="h-4 w-4 shrink-0" /> <span className="truncate">{t('dental.removeRetakePhoto', 'Remove & Retake Photo')}</span>
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          ref={fileInputRef}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={handleCapturePhoto}
                          disabled={uploading || trackerLoading}
                          className="flex-1 min-w-0 h-11 px-3 bg-primary hover:bg-primary-dark text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50"
                        >
                          <Camera className="h-4 w-4 shrink-0" /> <span className="truncate">{t('dental.takePhoto', 'Take Photo')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading || trackerLoading}
                          className="flex-1 min-w-0 h-11 px-3 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50"
                        >
                          <span className="truncate">{t('dental.uploadPhoto', 'Upload Photo')}</span>
                        </button>
                      </div>
                    )}

                    {uploading && (
                      <div className="text-center py-4">
                        <div className="w-5 h-5 border-2 border-slate-200 dark:border-slate-700 border-t-primary rounded-full animate-spin mx-auto mb-2"></div>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{t('dental.uploadingPhoto', 'Uploading dental photo...')}</span>
                      </div>
                    )}

                    {/* Interactive Canvas */}
                    {imageUrl && (
                      <div className="border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 bg-white dark:bg-slate-900 space-y-3">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">{t('dental.stepSelectAreas', '2. Select tooth areas')}</span>

                        {/* Selector Toggle */}
                        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                          <button
                            type="button"
                            onClick={() => setSelectionMode('enamel')}
                            className={`flex-1 min-w-0 h-9 px-2 text-[13px] font-semibold rounded-lg whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${selectionMode === 'enamel' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'}`}
                          >
                            <span className="truncate">{t('dental.enamelArea', 'Enamel Area')}</span>
                            {enamelColor && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectionMode('stain')}
                            className={`flex-1 min-w-0 h-9 px-2 text-[13px] font-semibold rounded-lg whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${selectionMode === 'stain' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'}`}
                          >
                            <span className="truncate">{t('dental.stainedArea', 'Stained Area')}</span>
                            {stainColor && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg">
                          {selectionMode === 'enamel'
                            ? t('dental.tapEnamelInstruction', 'Tap on a clean, normal enamel part of your front teeth.')
                            : t('dental.tapStainInstruction', 'Tap on a stained part of your front teeth to measure discoloration.')}
                        </p>

                        <div className="flex justify-center">
                          <div className="relative inline-block max-w-full">
                            <canvas
                              ref={canvasRef}
                              onClick={handleCanvasClick}
                              className="max-w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700 cursor-crosshair bg-white"
                            />
                            {enamelPoint && (
                              <div
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setDraggingMarker('enamel');
                                }}
                                onTouchStart={(e) => {
                                  e.stopPropagation();
                                  setDraggingMarker('enamel');
                                }}
                                className="absolute w-6 h-6 border-2 border-emerald-500 rounded-full flex items-center justify-center -translate-x-1/2 -translate-y-1/2 bg-emerald-500/20 text-[11px] font-semibold text-emerald-800 shadow-md cursor-grab active:cursor-grabbing select-none"
                                style={{
                                  left: `${(enamelPoint.x / canvasWidth) * 100}%`,
                                  top: `${(enamelPoint.y / canvasHeight) * 100}%`
                                }}
                              >
                                E
                              </div>
                            )}
                            {stainPoint && (
                              <div
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setDraggingMarker('stain');
                                }}
                                onTouchStart={(e) => {
                                  e.stopPropagation();
                                  setDraggingMarker('stain');
                                }}
                                className="absolute w-6 h-6 border-2 border-amber-600 rounded-full flex items-center justify-center -translate-x-1/2 -translate-y-1/2 bg-amber-600/20 text-[11px] font-semibold text-amber-800 shadow-md cursor-grab active:cursor-grabbing select-none"
                                style={{
                                  left: `${(stainPoint.x / canvasWidth) * 100}%`,
                                  top: `${(stainPoint.y / canvasHeight) * 100}%`
                                }}
                              >
                                S
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Selected Shade Previews */}
                        {(enamelColor || stainColor) && (
                          <div className="flex flex-wrap gap-2 justify-center">
                            {enamelColor && (
                              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                <span className="w-3 h-3 rounded-full border border-slate-200 dark:border-slate-600" style={{ backgroundColor: `rgb(${enamelColor.r}, ${enamelColor.g}, ${enamelColor.b})` }} />
                                {t('dental.enamelShade', 'Enamel Shade')}
                              </div>
                            )}
                            {stainColor && (
                              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                <span className="w-3 h-3 rounded-full border border-slate-200 dark:border-slate-600" style={{ backgroundColor: `rgb(${stainColor.r}, ${stainColor.g}, ${stainColor.b})` }} />
                                {t('dental.stainShade', 'Stain Shade')}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Calculated Results */}
                        {calculatedScore !== null && (
                          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 rounded-xl p-4 text-center">
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
                              {t('dental.calculatedStainScore', 'Calculated Stain Score')}
                            </span>
                            <div className="flex items-center justify-center gap-2 mb-4">
                              <span className="text-[28px] leading-none font-semibold text-slate-900 dark:text-slate-100">
                                {calculatedScore}
                              </span>
                              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${getCategory(calculatedScore).color}`}>
                                {getCategory(calculatedScore).label}
                              </span>
                            </div>

                            {/* Score Indicator */}
                            <div className="px-2 mb-4">
                              <div className="relative w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full flex overflow-hidden">
                                <div className="h-full bg-emerald-500" style={{ width: '15%' }} />
                                <div className="h-full bg-yellow-400" style={{ width: '20%' }} />
                                <div className="h-full bg-amber-500" style={{ width: '25%' }} />
                                <div className="h-full bg-rose-500" style={{ width: '40%' }} />
                              </div>
                              <div className="relative w-full h-3">
                                <div
                                  className="absolute -top-3 w-4 h-4 bg-slate-900 dark:bg-white border-2 border-white dark:border-slate-900 rounded-full shadow-md -translate-x-1/2 transition-all duration-500 ease-out"
                                  style={{ left: `${calculatedScore}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1 px-1">
                                <span>{t('dental.minimal', 'Minimal')}</span>
                                <span>{t('dental.mild', 'Mild')}</span>
                                <span>{t('dental.moderate', 'Moderate')}</span>
                                <span>{t('dental.heavy', 'Heavy')}</span>
                              </div>
                            </div>

                            <button
                              onClick={handleSaveReading}
                              disabled={trackerLoading}
                              className="w-full h-11 px-4 bg-primary hover:bg-primary-dark text-white rounded-xl font-semibold text-sm whitespace-nowrap truncate transition-colors disabled:opacity-50"
                            >
                              {trackerLoading ? t('dental.savingReading', 'Saving reading...') : t('dental.saveReading', 'Save Reading')}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/25 rounded-xl p-3 text-center text-teal-800 dark:text-teal-200 font-medium text-[13px]">
                    {t('dental.nextReadingDueIn', { days: daysRemaining }, `Next reading due in ${daysRemaining} days.`)}
                  </div>
                )}

                {/* Trend Chart (At least 2 readings) */}
                {chartData.length >= 2 && (
                  <div className="space-y-2">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">{t('dental.stainingTrend', 'Staining Score Trend')}</span>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-3 h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                          <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickLine={false} />
                          <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} tickLine={false} />
                          <Tooltip
                            contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 6px 20px -8px rgba(15,23,42,0.15)', fontSize: '12px' }}
                            labelStyle={{ color: '#64748B', fontSize: '11px', fontWeight: 600 }}
                          />
                          <Area type="monotone" dataKey="score" stroke="#0D9488" strokeWidth={2} fillOpacity={0.12} fill="#0D9488" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* History List */}
                {(() => {
                  const filteredHistory = history.filter((log) => !editingLog || log.id !== editingLog.id);
                  if (filteredHistory.length === 0) return null;
                  return (
                    <div className="space-y-2">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><History className="h-4 w-4 text-slate-500 dark:text-slate-400" /> {t('dental.previousReadings', 'Previous Readings (Tap to view details)')}</span>

                      <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredHistory.map((log) => {
                          const logDate = new Date(log.value.date);
                          const logScore = log.value.score;
                          const cat = getCategory(logScore);
                          return (
                            <div
                              key={log.id}
                              onClick={() => setSelectedHistoryItem(log)}
                              className="flex justify-between items-center gap-2 min-h-[56px] px-3 py-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="h-8 w-8 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center">
                                  <Calendar className="h-4 w-4" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{logDate.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} · {logDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('dental.scoreLabel', 'Score:')} {logScore}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${cat.color}`}>
                                  {cat.label}
                                </span>
                                <Eye className="h-4 w-4 text-slate-400" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Disclaimer */}
                <div className="flex gap-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  <p>
                    <strong className="font-semibold text-slate-600 dark:text-slate-300">{t('dental.disclaimer', 'Disclaimer:')}</strong> {t('dental.disclaimerText', 'This tool gives an informal, photo-based approximation for personal tracking only, is not a validated diagnostic device, and does not replace a professional dental examination.')}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Q3: Ill-fitting Dentures */}
        <div className="p-4">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 mb-3">{t('dental.illFittingDentureQ', 'Do you have ill fitting denture?')}</p>
          <div className="flex gap-2">
            <button
              onClick={() => handleSelectDental('illFittingDenture', true)}
              disabled={loading}
              className={pillCls(illFittingDenture === true, 'bad')}
            >
              {t('common.yes', 'Yes')}
            </button>
            <button
              onClick={() => handleSelectDental('illFittingDenture', false)}
              disabled={loading}
              className={pillCls(illFittingDenture === false, 'good')}
            >
              {t('common.no', 'No')}
            </button>
          </div>

          {illFittingDenture === true && (
            <ConsultationBanner
              sourceModule="Dental"
              reason="Dentist Consultation"
              triggerCondition="Has ill-fitting denture"
              riskLevel="Medium"
              recommendedSpecialty="Dentist"
              title={t('recommendationTitle')}
              description={t('dental.dentureConsultDesc', 'An ill-fitting denture can cause chronic mucosal irritation, ulcers, or other long-term oral health issues. Please consult a dentist.')}
              colorTheme="amber"
              onBookAppointment={onBookAppointment!}
            />
          )}

          {illFittingDenture === false && (
            <div className="mt-3 p-3 bg-emerald-50/70 dark:bg-emerald-500/10 rounded-xl border border-emerald-200/80 dark:border-emerald-500/25">
              <p className="text-emerald-700 dark:text-emerald-300 text-[13px] font-medium">{t('dental.goodDentures', 'Good! Well-fitting dentures ensure chewing comfort and oral health.')}</p>
            </div>
          )}
        </div>
        </div>
      </div>

        {/* Recommended Oral & Dental Care Essentials */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="p-4 flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                  {t('dental.recommendedProductsTitle', 'Recommended Dental & Oral Care')}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('dental.recommendedProductsSubtitle', 'Clinically curated oral hygiene essentials for gum & enamel health')}
                </p>
              </div>
            </div>
            {onNavigateToShop && (
              <button
                type="button"
                onClick={() => onNavigateToShop('Dental health')}
                className="text-[13px] font-semibold text-primary dark:text-blue-300 hover:underline flex items-center gap-0.5 shrink-0 whitespace-nowrap cursor-pointer"
              >
                <span>{t('dental.viewAll', 'View in Shop')}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* Item 1: Cureveda Sparkle Oil Pulling */}
            <div className={productRowCls}>
              <div className={productImgWrapCls}>
                <img src={products[0].img} alt={products[0].alt} className="max-h-full max-w-full object-contain" loading="lazy" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{products[0].brand}</span>
                <h5 className="text-[13px] font-medium text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">{products[0].name}</h5>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{products[0].price}</span>
              </div>
              <a
                href="https://www.amazon.in/Cureveda-Sparkle-Immunity-essential-Whitening/dp/B08C5HKS1R?tag=mitoreboot-21&linkCode=ll2"
                target="_blank"
                rel="noopener noreferrer"
                className={amazonBtnCls}
              >
                <span>Amazon</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {/* Item 2: Sensodyne Expert White Toothpaste */}
            <div className={productRowCls}>
              <div className={productImgWrapCls}>
                <img src={products[1].img} alt={products[1].alt} className="max-h-full max-w-full object-contain" loading="lazy" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{products[1].brand}</span>
                <h5 className="text-[13px] font-medium text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">{products[1].name}</h5>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{products[1].price}</span>
              </div>
              <a
                href="https://www.amazon.in/Sensodyne-Expert-White-Toothpaste-140GM/dp/B0GYZ7WH1F?tag=mitoreboot-21&linkCode=ll2"
                target="_blank"
                rel="noopener noreferrer"
                className={amazonBtnCls}
              >
                <span>Amazon</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {/* Item 3: Oral B Cross Action Battery Toothbrush */}
            <div className={productRowCls}>
              <div className={productImgWrapCls}>
                <img src={products[2].img} alt={products[2].alt} className="max-h-full max-w-full object-contain" loading="lazy" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{products[2].brand}</span>
                <h5 className="text-[13px] font-medium text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">{products[2].name}</h5>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{products[2].price}</span>
              </div>
              <a
                href="https://www.amazon.in/Oral-Crossaction-Battery-Powered-Toothbrush/dp/B018IE1XSM?tag=mitoreboot-21&linkCode=ll2"
                target="_blank"
                rel="noopener noreferrer"
                className={amazonBtnCls}
              >
                <span>Amazon</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Modal for viewing details of a previous reading */}
      {selectedHistoryItem && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 max-w-md w-full border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 min-w-0">
                {t('dental.readingDetails', 'Reading Details')} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">({new Date(selectedHistoryItem.value.date).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })})</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                aria-label={t('common.close', 'Close')}
                className="h-9 w-9 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex justify-center mb-4">
              <div className="relative inline-block max-w-full">
                <img
                  src={selectedHistoryItem.value.imageUrl.startsWith('http')
                    ? selectedHistoryItem.value.imageUrl
                    : `${apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl}${selectedHistoryItem.value.imageUrl}`}
                  alt={t('savedDentalCheck')}
                  className="max-w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700"
                  style={{ width: `${selectedHistoryItem.value.canvasWidth || 300}px` }}
                />
                {selectedHistoryItem.value.enamelPoint && (
                  <div
                    className="absolute w-5 h-5 border-2 border-emerald-500 rounded-full flex items-center justify-center -translate-x-1/2 -translate-y-1/2 bg-emerald-500/20 text-[11px] font-semibold text-emerald-800 shadow-md"
                    style={{
                      left: `${(selectedHistoryItem.value.enamelPoint.x / (selectedHistoryItem.value.canvasWidth || 300)) * 100}%`,
                      top: `${(selectedHistoryItem.value.enamelPoint.y / (selectedHistoryItem.value.canvasHeight || 300)) * 100}%`
                    }}
                  >
                    E
                  </div>
                )}
                {selectedHistoryItem.value.stainPoint && (
                  <div
                    className="absolute w-5 h-5 border-2 border-amber-600 rounded-full flex items-center justify-center -translate-x-1/2 -translate-y-1/2 bg-amber-600/20 text-[11px] font-semibold text-amber-800 shadow-md"
                    style={{
                      left: `${(selectedHistoryItem.value.stainPoint.x / (selectedHistoryItem.value.canvasWidth || 300)) * 100}%`,
                      top: `${(selectedHistoryItem.value.stainPoint.y / (selectedHistoryItem.value.canvasHeight || 300)) * 100}%`
                    }}
                  >
                    S
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 rounded-xl p-4 text-center">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
                {t('dental.stainScore', 'Stain Score')}
              </span>
              <div className="flex items-center justify-center gap-2 mb-4">
                <span className="text-[28px] leading-none font-semibold text-slate-900 dark:text-slate-100">
                  {selectedHistoryItem.value.score}
                </span>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${getCategory(selectedHistoryItem.value.score).color}`}>
                  {getCategory(selectedHistoryItem.value.score).label}
                </span>
              </div>

              {/* Progress/Indicator bar in modal */}
              <div className="px-2">
                <div className="relative w-full h-2 bg-slate-200/70 dark:bg-slate-700 rounded-full flex overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: '15%' }} />
                  <div className="h-full bg-yellow-400" style={{ width: '20%' }} />
                  <div className="h-full bg-amber-500" style={{ width: '25%' }} />
                  <div className="h-full bg-rose-500" style={{ width: '40%' }} />
                </div>
                <div className="relative w-full h-2">
                  <div
                    className="absolute -top-3 w-3.5 h-3.5 bg-slate-900 dark:bg-white border border-white dark:border-slate-900 rounded-full shadow-sm -translate-x-1/2"
                    style={{ left: `${selectedHistoryItem.value.score}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setDentalReadingToDelete(selectedHistoryItem.id)}
                className="flex-1 min-w-0 h-10 px-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/25 rounded-xl font-semibold text-sm whitespace-nowrap transition-colors flex items-center justify-center gap-1.5"
              >
                <Trash2 className="h-4 w-4 shrink-0" /> <span className="truncate">{t('common.delete', 'Delete')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleStartEdit(selectedHistoryItem)}
                className="flex-1 min-w-0 h-10 px-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-sm whitespace-nowrap transition-colors flex items-center justify-center gap-1.5"
              >
                <Edit2 className="h-4 w-4 shrink-0" /> <span className="truncate">{t('common.edit', 'Edit')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                className="flex-1 min-w-0 h-10 px-2 bg-primary hover:bg-primary-dark text-white rounded-xl font-semibold text-sm whitespace-nowrap truncate transition-colors"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {dentalReadingToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] animate-scaleIn text-slate-800 dark:text-slate-100 text-center">
            <div className="mx-auto w-12 h-12 bg-rose-50 dark:bg-rose-500/10 text-rose-500 rounded-xl flex items-center justify-center mb-3">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{t('dental.deleteReadingQ', 'Delete Reading?')}</h3>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed mb-5">
              {t('dental.deleteReadingConfirm', 'Are you sure you want to delete this stain reading? This action cannot be undone.')}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDentalReadingToDelete(null)}
                className="flex-1 h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl whitespace-nowrap transition-colors"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDeleteReading}
                className="flex-1 h-11 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl whitespace-nowrap transition-colors"
              >
                {t('dental.yesDelete', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
