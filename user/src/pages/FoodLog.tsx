import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { SyncService } from '../services/syncService';
import { Capacitor } from '@capacitor/core';
import {
  Search,
  Plus,
  Trash2,
  Flame,
  Wheat,
  Calendar,
  CalendarDays,
  Pencil,
  X,
  Coffee,
  Apple,
  Soup,
  Utensils,
  Cookie,
  Salad,
  Camera,
  ScanLine,
  ImagePlus,
  Crop,
  Globe,
  Lock,
  Save,
  ChevronRight,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Minus
} from 'lucide-react';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { motion } from 'framer-motion';
import { apiFetch } from '../utils/apiFetch';
import { toLocalDateStr, localDateStrDaysAgo } from '../utils/localDate';

interface FoodLogProps {
  features?: any;
  onNavigateToTab?: (tab: string) => void;
}

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const FoodLog: React.FC<FoodLogProps> = ({ features, onNavigateToTab }) => {
  const { token, apiUrl, branding, user } = useAuth();
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const isIOSAppStoreBlocked = Capacitor.getPlatform() === 'ios' && !branding.enableIOSExternalPayments;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Beverages':
        return <Coffee className="h-5 w-5 text-sky-500" />;
      case 'Fruits':
      case 'Vegetables':
        return <Apple className="h-5 w-5 text-emerald-500" />;
      case 'Snacks':
      case 'Sweets':
        return <Cookie className="h-5 w-5 text-amber-500" />;
      case 'Non-Veg':
        return <Soup className="h-5 w-5 text-rose-500" />;
      default:
        return <Utensils className="h-5 w-5 text-primary" />;
    }
  };

  const getCategoryIconContainerClass = (category: string) => {
    switch (category) {
      case 'Beverages':
        return 'bg-sky-50 border-sky-100 dark:bg-sky-500/10 dark:border-sky-500/25';
      case 'Fruits':
      case 'Vegetables':
        return 'bg-emerald-50 border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/25';
      case 'Snacks':
      case 'Sweets':
        return 'bg-amber-50 border-amber-100 dark:bg-amber-500/10 dark:border-amber-500/25';
      case 'Non-Veg':
        return 'bg-rose-50 border-rose-100 dark:bg-rose-500/10 dark:border-rose-500/25';
      default:
        return 'bg-blue-50 border-blue-100 dark:bg-blue-500/10 dark:border-blue-500/25';
    }
  };

  const [logs, setLogs] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryFoods, setLibraryFoods] = useState<any[]>([]);
  const [selectedLibraryFood, setSelectedLibraryFood] = useState<any | null>(null);
  const [isExternalFood, setIsExternalFood] = useState(false);

  // FatSecret fallback state
  const [isFatSecretSearching, setIsFatSecretSearching] = useState(false);
  const [fatSecretResults, setFatSecretResults] = useState<any[]>([]);
  const [fatSecretVariants, setFatSecretVariants] = useState<any[] | null>(null); // for picker modal

  // Scanner state
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanningProgress, setScanningProgress] = useState('Initializing Scanner...');
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [hasAiConsent, setHasAiConsent] = useState<boolean>(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropStartY, setCropStartY] = useState(0);     // 0.0 - 1.0
  const [cropEndY, setCropEndY] = useState(1);         // 0.0 - 1.0
  const [originalImageSize, setOriginalImageSize] = useState({ w: 0, h: 0 });

  interface ScannedItemState {
    enabled: boolean;
    portionType: string;
    customGrams: number;
  }
  const [scannedItemsState, setScannedItemsState] = useState<Record<number, ScannedItemState>>({});

  const [scanError, setScanError] = useState<string | null>(null);
  const [scanMealType, setScanMealType] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'>('Breakfast');
  const [scanLoggedAt, setScanLoggedAt] = useState<string>(() => {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [missingItemQuery, setMissingItemQuery] = useState('');
  const [showAddMissingItem, setShowAddMissingItem] = useState(false);
  const [isSearchingMissingItem, setIsSearchingMissingItem] = useState(false);
  const [activeTab, setActiveTab] = useState<'search' | 'manual' | 'scan'>('search');
  const [portionType, setPortionType] = useState<string>('100');
  const [customGrams, setCustomGrams] = useState<number>(100);
  const [quantity, setQuantity] = useState<string>('1');
  const [unit, setUnit] = useState('serving');

  const handlePortionChange = (type: string, customVal?: number) => {
    setPortionType(type);
    const val = type === 'custom' ? (customVal ?? customGrams) : parseFloat(type);
    setQuantity(val.toString());
  };

  // Edit log modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editMealType, setEditMealType] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'>('Breakfast');
  const [editCategory, setEditCategory] = useState<string>('Custom');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editQuantity, setEditQuantity] = useState<string>('1');
  const [editUnit, setEditUnit] = useState('');
  const [editCalories, setEditCalories] = useState<number>(0);
  const [editCarbs, setEditCarbs] = useState<number>(0);
  const [editProtein, setEditProtein] = useState<number>(0);
  const [editFat, setEditFat] = useState<number>(0);
  const [editFiber, setEditFiber] = useState<number>(0);

  const [editBaseCalories, setEditBaseCalories] = useState<number>(0);
  const [editBaseCarbs, setEditBaseCarbs] = useState<number>(0);
  const [editBaseProtein, setEditBaseProtein] = useState<number>(0);
  const [editBaseFat, setEditBaseFat] = useState<number>(0);
  const [editBaseFiber, setEditBaseFiber] = useState<number>(0);

  // Helper to get local date strings
  const getTodayLocalDateStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getCurrentLocalTimeStr = () => {
    const d = new Date();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // Date states
  const [selectedViewDate, setSelectedViewDate] = useState<string>(getTodayLocalDateStr());
  const [isCustomRange, setIsCustomRange] = useState<boolean>(false);
  const [foodRangeStart, setFoodRangeStart] = useState<string>('');
  const [foodRangeEnd, setFoodRangeEnd] = useState<string>('');
  const [showFoodRangeModal, setShowFoodRangeModal] = useState<boolean>(false);
  const [logDate, setLogDate] = useState<string>(getTodayLocalDateStr());
  const [logTime, setLogTime] = useState<string>(getCurrentLocalTimeStr());

  // New log form state
  const [customName, setCustomName] = useState('');
  const [category, setCategory] = useState<'South Indian' | 'North Indian' | 'Snacks' | 'Fruits' | 'Vegetables' | 'Beverages' | 'Dairy' | 'Non-Veg' | 'Sweets' | 'Custom'>('South Indian');
  const [mealType, setMealType] = useState<'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'>('Breakfast');
  const [calories, setCalories] = useState<number>(0);
  const [carbs, setCarbs] = useState<number>(0);
  const [protein, setProtein] = useState<number>(0);
  const [fat, setFat] = useState<number>(0);
  const [fiber, setFiber] = useState<number>(0);

  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchLogs();
  }, [token, selectedViewDate, isCustomRange, foodRangeStart, foodRangeEnd]);

  useEffect(() => {
    const delaySearch = setTimeout(() => {
      searchFoodLibrary();
    }, 300);

    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  const fetchLogs = async () => {
    if (!token) return;
    try {
      let start: Date;
      let end: Date;

      if (isCustomRange && foodRangeStart && foodRangeEnd) {
        const [sY, sM, sD] = foodRangeStart.split('-').map(Number);
        const [eY, eM, eD] = foodRangeEnd.split('-').map(Number);
        start = new Date(sY, sM - 1, sD, 0, 0, 0, 0);
        end = new Date(eY, eM - 1, eD, 23, 59, 59, 999);
      } else {
        const [year, month, day] = selectedViewDate.split('-').map(Number);
        start = new Date(year, month - 1, day, 0, 0, 0, 0);
        end = new Date(year, month - 1, day, 23, 59, 59, 999);
      }

      const response = await apiFetch(`${apiUrl}/food-logs?startDate=${start.toISOString()}&endDate=${end.toISOString()}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setLogs(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const searchFoodLibrary = async () => {
    if (!token) return;
    if (!searchQuery.trim()) {
      setLibraryFoods([]);
      setFatSecretResults([]);
      return;
    }
    try {
      const response = await apiFetch(`${apiUrl}/food-library?q=${encodeURIComponent(searchQuery)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setLibraryFoods(data);
        // Auto-trigger FatSecret fallback if FoodMaster returns nothing
        if (data.length === 0) {
          setFatSecretResults([]);
          setIsFatSecretSearching(true);
          try {
            const fsRes = await apiFetch(`${apiUrl}/food-library/external?q=${encodeURIComponent(searchQuery)}`, {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            if (fsRes.ok) {
              const fsData = await fsRes.json();
              setFatSecretResults(fsData.results || []);
            }
          } catch (fsErr) {
            console.error('FatSecret search error:', fsErr);
          } finally {
            setIsFatSecretSearching(false);
          }
        } else {
          setFatSecretResults([]);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectLibraryFood = (food: any, external = false) => {
    setSelectedLibraryFood(food);
    setIsExternalFood(external);
    setFatSecretVariants(null);
    setCustomName(food.name);
    setCategory(food.category);
    setCalories(food.calories);
    setCarbs(food.carbs);
    setProtein(food.protein);
    setFat(food.fat);
    setFiber(food.fiber || 0);

    const pType = food.portionType || 'weight';
    if (pType === 'count') {
      setPortionType('1');
      setCustomGrams(1);
      setQuantity('1');
      setUnit(food.servingUnit || 'piece');
    } else if (pType === 'volume') {
      setPortionType('100');
      setCustomGrams(100);
      setQuantity('100');
      setUnit('ml');
    } else {
      setPortionType('100');
      setCustomGrams(100);
      setQuantity('100');
      setUnit('g');
    }

    setLibraryFoods([]);
    setFatSecretResults([]);
    setSearchQuery('');
  };

  const handleClearSelected = () => {
    setSelectedLibraryFood(null);
    setIsExternalFood(false);
    setFatSecretVariants(null);
    setCustomName('');
    setCalories(0);
    setCarbs(0);
    setProtein(0);
    setFat(0);
    setFiber(0);
    setQuantity('1');
    setUnit('serving');
    setPortionType('100');
    setCustomGrams(100);
  };
  const validateSanity = (name: string, cal: number, carb: number, prot: number, fatVal: number, fib: number): boolean => {
    if (cal > 2500) {
      showToast(`Calories for "${name}" (${Math.round(cal)} kcal) seem too high. Please verify portion size.`, 'error');
      return false;
    }
    if (carb > 350) {
      showToast(`Carbohydrates for "${name}" (${Math.round(carb)}g) seem too high. Please verify portion size.`, 'error');
      return false;
    }
    if (prot > 150) {
      showToast(`Protein for "${name}" (${Math.round(prot)}g) seems too high. Please verify portion size.`, 'error');
      return false;
    }
    if (fatVal > 150) {
      showToast(`Fat for "${name}" (${Math.round(fatVal)}g) seem too high. Please verify portion size.`, 'error');
      return false;
    }
    if (fib > 50) {
      showToast(`Fiber for "${name}" (${Math.round(fib)}g) seem too high. Please verify portion size.`, 'error');
      return false;
    }
    return true;
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const mealName = selectedLibraryFood ? selectedLibraryFood.name : customName;
    if (!mealName) return;

    let loggedAtStr = new Date().toISOString();
    try {
      if (logDate && logTime) {
        const [year, month, day] = logDate.split('-').map(Number);
        const [hour, minute] = logTime.split(':').map(Number);
        const mealDateTime = new Date(year, month - 1, day, hour, minute);
        loggedAtStr = mealDateTime.toISOString();
      }
    } catch (err) {
      console.error('Error parsing loggedAt date:', err);
    }

    const finalCalories = selectedLibraryFood
      ? (selectedLibraryFood.calories / selectedLibraryFood.servingSize)
      : calories;
    const finalCarbs = selectedLibraryFood
      ? (selectedLibraryFood.carbs / selectedLibraryFood.servingSize)
      : carbs;
    const finalProtein = selectedLibraryFood
      ? (selectedLibraryFood.protein / selectedLibraryFood.servingSize)
      : protein;
    const finalFat = selectedLibraryFood
      ? (selectedLibraryFood.fat / selectedLibraryFood.servingSize)
      : fat;
    const finalFiber = selectedLibraryFood
      ? ((selectedLibraryFood.fiber || 0) / selectedLibraryFood.servingSize)
      : fiber;

    const qty = parseFloat(quantity as any) || 1;
    const calcCalories = finalCalories * qty;
    const calcCarbs = finalCarbs * qty;
    const calcProtein = finalProtein * qty;
    const calcFat = finalFat * qty;
    const calcFiber = finalFiber * qty;

    if (!validateSanity(mealName, calcCalories, calcCarbs, calcProtein, calcFat, calcFiber)) {
      return;
    }

    const payload: any = {
      name: mealName,
      category,
      mealType,
      calories: finalCalories,
      carbs: finalCarbs,
      protein: finalProtein,
      fat: finalFat,
      fiber: finalFiber,
      quantity: qty,
      unit,
      loggedAt: loggedAtStr
    };

    // FatSecret: pass base values + userConfirmed so backend saves to FoodMaster
    if (isExternalFood && selectedLibraryFood) {
      payload.isExternal = true;
      payload.userConfirmed = true;
      payload.baseCalories = selectedLibraryFood.calories;
      payload.baseCarbs = selectedLibraryFood.carbs;
      payload.baseProtein = selectedLibraryFood.protein;
      payload.baseFat = selectedLibraryFood.fat;
      payload.baseFiber = selectedLibraryFood.fiber || 0;
      payload.baseServingSize = selectedLibraryFood.servingSize || 100;
      payload.baseServingUnit = selectedLibraryFood.servingUnit || 'g';
    }

    const res = await SyncService.logMeal(payload, token, apiUrl, user?.id);

    if (res.success) {
      if (res.offline) {
        setMessage('Device offline: Meal saved locally to sync queue.');
      } else {
        showToast('Meal logged successfully!', 'success');
        setMessage('Meal logged successfully.');
      }

      // Reset form
      handleClearSelected();
      setQuantity('1');

      // If user logged meal on a different date, switch view date to match
      if (logDate !== selectedViewDate) {
        setSelectedViewDate(logDate);
      } else {
        fetchLogs();
      }

      setTimeout(() => setMessage(null), 4000);
    } else {
      // Show the server's reason (e.g. validation error) when it provided one
      showToast(res.error || 'Error occurred while logging meal.', 'error');
    }
  };

  const handleOpenEditModal = (log: any) => {
    setEditingLog(log);
    setEditName(log.name);
    setEditMealType(log.mealType);
    setEditCategory(log.category);
    setEditQuantity(log.quantity.toString());
    setEditUnit(log.unit);

    setEditBaseCalories(log.calories);
    setEditBaseCarbs(log.carbs);
    setEditBaseProtein(log.protein);
    setEditBaseFat(log.fat);
    setEditBaseFiber(log.fiber || 0);

    setEditCalories(Math.round(log.calories * log.quantity));
    setEditCarbs(Math.round(log.carbs * log.quantity));
    setEditProtein(Math.round(log.protein * log.quantity));
    setEditFat(Math.round(log.fat * log.quantity));
    setEditFiber(Math.round((log.fiber || 0) * log.quantity));

    const d = new Date(log.loggedAt);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setEditDate(`${year}-${month}-${day}`);

    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    setEditTime(`${hours}:${minutes}`);

    setIsEditModalOpen(true);
  };

  const handleEditQuantityChange = (newQty: any) => {
    setEditQuantity(newQty);
    const qtyNum = parseFloat(newQty) || 0;
    setEditCalories(Math.round(editBaseCalories * qtyNum));
    setEditCarbs(Math.round(editBaseCarbs * qtyNum));
    setEditProtein(Math.round(editBaseProtein * qtyNum));
    setEditFat(Math.round(editBaseFat * qtyNum));
    setEditFiber(Math.round(editBaseFiber * qtyNum));
  };

  const handleEditCaloriesChange = (val: number) => {
    setEditCalories(val);
    const qtyNum = parseFloat(editQuantity) || 0;
    if (qtyNum > 0) setEditBaseCalories(val / qtyNum);
  };

  const handleEditCarbsChange = (val: number) => {
    setEditCarbs(val);
    const qtyNum = parseFloat(editQuantity) || 0;
    if (qtyNum > 0) setEditBaseCarbs(val / qtyNum);
  };

  const handleEditProteinChange = (val: number) => {
    setEditProtein(val);
    const qtyNum = parseFloat(editQuantity) || 0;
    if (qtyNum > 0) setEditBaseProtein(val / qtyNum);
  };

  const handleEditFatChange = (val: number) => {
    setEditFat(val);
    const qtyNum = parseFloat(editQuantity) || 0;
    if (qtyNum > 0) setEditBaseFat(val / qtyNum);
  };

  const handleEditFiberChange = (val: number) => {
    setEditFiber(val);
    const qtyNum = parseFloat(editQuantity) || 0;
    if (qtyNum > 0) setEditBaseFiber(val / qtyNum);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingLog) return;

    let loggedAtStr = editingLog.loggedAt;
    try {
      if (editDate && editTime) {
        const [year, month, day] = editDate.split('-').map(Number);
        const [hour, minute] = editTime.split(':').map(Number);
        const mealDateTime = new Date(year, month - 1, day, hour, minute);
        loggedAtStr = mealDateTime.toISOString();
      }
    } catch (err) {
      console.error('Error parsing loggedAt date:', err);
    }

    const payload = {
      name: editName,
      category: editCategory,
      mealType: editMealType,
      calories: editBaseCalories,
      carbs: editBaseCarbs,
      protein: editBaseProtein,
      fat: editBaseFat,
      fiber: editBaseFiber,
      quantity: parseFloat(editQuantity as any) || 1,
      unit: editUnit,
      loggedAt: loggedAtStr,
      imageUrl: editingLog.imageUrl
    };

    try {
      const response = await apiFetch(`${apiUrl}/food-logs/${editingLog._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        showToast('Meal log updated successfully!', 'success');
        setIsEditModalOpen(false);
        setEditingLog(null);
        fetchLogs();
      } else {
        showToast('Error updating meal log.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error updating meal log.', 'error');
    }
  };

  const handleOpenScanner = () => {
    if (!features?.foodScanner) {
      setIsUpgradeModalOpen(true);
    } else {
      setIsScannerOpen(true);
      setScanFile(null);
      setScanPreviewUrl(null);
      setScanResult(null);
      setScanError(null);
    }
  };

  const handleScanFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const url = URL.createObjectURL(file);
      setScanFile(file);
      setScanPreviewUrl(url);
      setScanResult(null);
      setScanError(null);

      // Auto-detect if image is very tall — offer crop before scanning
      const img = new Image();
      img.onload = () => {
        setOriginalImageSize({ w: img.naturalWidth, h: img.naturalHeight });
        if (img.naturalHeight > img.naturalWidth * 1.6) {
          // Tall portrait image — default crop to center 60%
          setCropStartY(0.15);
          setCropEndY(0.85);
          setShowCropModal(true);
        } else {
          setCropStartY(0);
          setCropEndY(1);
        }
      };
      img.src = url;
    }
  };

  // Capacitor Camera Food Capture handler
  const handleCaptureFoodPhoto = async () => {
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

      const response = await fetch(photo.webPath);
      const blob = await response.blob();
      const file = new File([blob], `food-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const url = URL.createObjectURL(file);

      setScanFile(file);
      setScanPreviewUrl(url);
      setScanResult(null);
      setScanError(null);

      // Auto-detect if image is very tall — offer crop before scanning
      const img = new Image();
      img.onload = () => {
        setOriginalImageSize({ w: img.naturalWidth, h: img.naturalHeight });
        if (img.naturalHeight > img.naturalWidth * 1.6) {
          // Tall portrait image — default crop to center 60%
          setCropStartY(0.15);
          setCropEndY(0.85);
          setShowCropModal(true);
        } else {
          setCropStartY(0);
          setCropEndY(1);
        }
      };
      img.src = url;
    } catch (err: any) {
      console.error('Food capture failed', err);
      if (err.message !== 'User cancelled photos app' && !err.message?.includes('cancelled')) {
        showToast('Error capturing photo. Please try again.', 'error');
      }
    }
  };

  const applyCrop = () => {
    if (!scanPreviewUrl || !originalImageSize.w) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const cropH = Math.round(originalImageSize.h * (cropEndY - cropStartY));
      canvas.width = originalImageSize.w;
      canvas.height = cropH;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(
        img,
        0, Math.round(originalImageSize.h * cropStartY),   // source x, y
        originalImageSize.w, cropH,                         // source w, h
        0, 0,                                               // dest x, y
        originalImageSize.w, cropH                          // dest w, h
      );
      canvas.toBlob((blob) => {
        if (!blob) return;
        const croppedFile = new File([blob], 'cropped_food.jpg', { type: 'image/jpeg' });
        const croppedUrl = URL.createObjectURL(croppedFile);
        setScanFile(croppedFile);
        setScanPreviewUrl(croppedUrl);
        setShowCropModal(false);
      }, 'image/jpeg', 0.92);
    };
    img.src = scanPreviewUrl;
  };


  const triggerScanImage = async () => {
    if (!scanFile || !token) return;
    setIsScanning(true);
    setScanError(null);

    const steps = [
      'Scanning photo dimensions...',
      'Running visual object detection...',
      'Matching food with Indian Database...',
      'Estimating serving size & weight...',
      'Calculating calories & macros...'
    ];

    let stepIdx = 0;
    setScanningProgress(steps[0]);
    const progressInterval = setInterval(() => {
      stepIdx++;
      if (stepIdx < steps.length) {
        setScanningProgress(steps[stepIdx]);
      }
    }, 900);

    const formData = new FormData();
    formData.append('image', scanFile);

    try {
      const response = await apiFetch(`${apiUrl}/food-logs/scan`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      clearInterval(progressInterval);

      if (response.status === 402 || response.status === 403) {
        setIsScannerOpen(false);
        setIsUpgradeModalOpen(true);
        return;
      }

      const data = await response.json();
      if (response.ok && data.success) {
        setScanResult(data);
        const initialStates: Record<number, ScannedItemState> = {};
        if (data.items) {
          data.items.forEach((item: any, idx: number) => {
            const isCount = item.portionType === 'count';
            initialStates[idx] = {
              enabled: !item.requiresManualEntry, // Default: accurately check all detected plate items
              portionType: isCount ? '1' : '100',
              customGrams: isCount ? 1 : 100
            };
          });
        }
        setScannedItemsState(initialStates);
        const detectedCount = data.items ? data.items.length : 0;
        if (detectedCount === 1) {
          showToast(`AI identified: ${data.items[0]?.foodName || 'Food Item'}!`, 'success');
        } else if (detectedCount > 1) {
          showToast(`AI detected ${detectedCount} meal items on plate!`, 'success');
        } else {
          showToast('No distinct items detected.', 'error');
        }
      } else {
        setScanError(data.message || 'AI scanning failed. Please try another image.');
      }
    } catch (err: any) {
      clearInterval(progressInterval);
      setScanError('Connection error during AI scanning.');
      console.error(err);
    } finally {
      setIsScanning(false);
    }
  };

  const handleAddScannedMeal = async () => {
    if (!scanResult || !token) return;
    try {
      const itemsToLog = scanResult.items.filter((_: any, idx: number) => {
        const itemState = scannedItemsState[idx] || { enabled: true, portionType: '100', customGrams: 100 };
        return itemState.enabled;
      });

      if (itemsToLog.length === 0) {
        showToast('No items were selected to log.', 'error');
        return;
      }

      // Check sanity validation for all checked items first
      let allSanityPassed = true;
      scanResult.items.forEach((item: any, idx: number) => {
        const itemState = scannedItemsState[idx] || { enabled: true, portionType: '100', customGrams: 105 };
        if (!itemState.enabled) return;

        const grams = itemState.portionType === 'custom' ? itemState.customGrams : parseFloat(itemState.portionType);
        const baseServingSize = item.servingSize || 100;
        const factor = grams / baseServingSize;

        const calcCalories = item.calories * factor;
        const calcCarbs = item.carbs * factor;
        const calcProtein = item.protein * factor;
        const calcFat = item.fat * factor;
        const calcFiber = (item.fiber || 0) * factor;

        if (!validateSanity(item.foodName, calcCalories, calcCarbs, calcProtein, calcFat, calcFiber)) {
          allSanityPassed = false;
        }
      });

      if (!allSanityPassed) return;

      const logPromises = scanResult.items.map(async (item: any, idx: number) => {
        const isItemCount = item.portionType === 'count';
        const itemState = scannedItemsState[idx] || {
          enabled: !item.requiresManualEntry,
          portionType: isItemCount ? '1' : '100',
          customGrams: isItemCount ? 1 : 100
        };
        if (!itemState.enabled) return null;
        // Skip items without nutrition data (requiresManualEntry)
        if (item.requiresManualEntry) return null;

        const grams = itemState.portionType === 'custom' ? itemState.customGrams : (parseFloat(itemState.portionType) || 1);
        const baseServingSize = item.servingSize || (isItemCount ? 1 : 100);

        const payload: any = {
          name: item.foodName,
          category: item.category || 'Non-Veg',
          mealType: scanMealType,
          calories: item.calories / baseServingSize, // per gram / per piece
          carbs: item.carbs / baseServingSize,
          protein: item.protein / baseServingSize,
          fat: item.fat / baseServingSize,
          fiber: (item.fiber || 0) / baseServingSize,
          quantity: grams,
          unit: isItemCount ? (item.servingUnit || 'piece') : (item.servingUnit === 'ml' ? 'ml' : 'g'),
          loggedAt: new Date(scanLoggedAt).toISOString(),
          imageUrl: scanResult.imageUrl
        };

        // FatSecret items: send confirmation signal to backend so it saves to FoodMaster
        if (item.source === 'FatSecret') {
          payload.isExternal = true;
          payload.userConfirmed = true;
          payload.baseCalories = item.calories;
          payload.baseCarbs = item.carbs;
          payload.baseProtein = item.protein;
          payload.baseFat = item.fat;
          payload.baseFiber = item.fiber || 0;
          payload.baseServingSize = baseServingSize;
          payload.baseServingUnit = item.servingUnit || 'g';
        }

        const response = await apiFetch(`${apiUrl}/food-logs`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error(`Failed to log ${item.foodName}`);
        }
        return response.json();
      });

      // allSettled: one failed item must not hide that the others were saved (a retry would
      // otherwise duplicate them).
      const settled = await Promise.allSettled(logPromises);
      const savedCount = settled.filter(r => r.status === 'fulfilled' && r.value).length;
      const failedCount = settled.filter(r => r.status === 'rejected').length;

      if (savedCount > 0) {
        if (failedCount > 0) {
          showToast(`Saved ${savedCount} of ${savedCount + failedCount} items. ${failedCount} could not be saved — please add them again.`, 'error');
        } else {
          showToast('All checked food items logged successfully!', 'success');
        }
        setIsScannerOpen(false);
        // Show the day the meal was logged for (it may be backdated)
        const scanDay = scanLoggedAt.slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(scanDay) && scanDay !== selectedViewDate) {
          setSelectedViewDate(scanDay);
        } else {
          fetchLogs();
        }
      } else {
        showToast('Error saving scanned meal items.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error saving scanned meal items.', 'error');
    }
  };

  const handleAddMissingItem = async () => {
    const q = missingItemQuery.trim();
    if (!q || !scanResult) return;
    setIsSearchingMissingItem(true);
    try {
      const res = await apiFetch(`${apiUrl}/food/search?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      let newItem: any = null;
      if (data.foods && data.foods.length > 0) {
        const match = data.foods[0];
        newItem = {
          foodName: match.name,
          confidence: 100,
          calories: match.calories,
          carbs: match.carbs,
          protein: match.protein,
          fat: match.fat,
          fiber: match.fiber || 0,
          servingSize: match.servingSize || 100,
          servingUnit: match.servingUnit || 'g',
          portionType: match.portionType || 'weight',
          category: match.category || 'Vegetables',
          source: 'FoodMaster'
        };
      } else {
        const lowerQ = q.toLowerCase();
        const isEgg = lowerQ.includes('egg');
        const isCount = isEgg || lowerQ.includes('roti') || lowerQ.includes('idli') || lowerQ.includes('dosa') || lowerQ.includes('bread');
        const isSambar = lowerQ.includes('sambar') || lowerQ.includes('dal') || lowerQ.includes('curry');
        const isSweetPotato = lowerQ.includes('sweet potato') || lowerQ.includes('yam') || lowerQ.includes('tapioca') || lowerQ.includes('potato');

        newItem = {
          foodName: q.charAt(0).toUpperCase() + q.slice(1),
          confidence: 100,
          calories: isEgg ? 78 : (isSweetPotato ? 86 : (isSambar ? 70 : 100)),
          carbs: isEgg ? 1 : (isSweetPotato ? 20 : (isSambar ? 10 : 15)),
          protein: isEgg ? 6 : (isSweetPotato ? 2 : (isSambar ? 3.5 : 3)),
          fat: isEgg ? 5 : (isSweetPotato ? 0.2 : (isSambar ? 1.8 : 2)),
          fiber: isEgg ? 0 : (isSweetPotato ? 3 : (isSambar ? 3 : 2)),
          servingSize: isCount ? 1 : 100,
          servingUnit: isCount ? (isEgg ? 'egg' : 'piece') : (isSambar ? 'ml' : 'g'),
          portionType: isCount ? 'count' : (isSambar ? 'volume' : 'weight'),
          category: isEgg ? 'Non-Veg' : (isSweetPotato ? 'Vegetables' : 'Custom'),
          source: 'FoodMaster'
        };
      }
      const newIdx = (scanResult.items || []).length;
      setScanResult((prev: any) => ({
        ...prev,
        items: [...(prev.items || []), newItem]
      }));
      setScannedItemsState((prev: any) => ({
        ...prev,
        [newIdx]: {
          enabled: true,
          portionType: newItem.portionType === 'count' ? '1' : '100',
          customGrams: newItem.portionType === 'count' ? 1 : 100
        }
      }));
      setMissingItemQuery('');
      setShowAddMissingItem(false);
      showToast(`Added ${newItem.foodName} to meal!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Could not add item', 'error');
    } finally {
      setIsSearchingMissingItem(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (!token) return;
    try {
      const response = await apiFetch(`${apiUrl}/food-logs/${logId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        fetchLogs();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const totalCalories = logs.reduce((acc, log) => acc + Math.round(log.calories * log.quantity), 0);
  const totalCarbs = logs.reduce((acc, log) => acc + Math.round(log.carbs * log.quantity), 0);
  const totalProtein = logs.reduce((acc, log) => acc + Math.round(log.protein * log.quantity), 0);
  const totalFat = logs.reduce((acc, log) => acc + Math.round(log.fat * log.quantity), 0);
  const totalFiber = logs.reduce((acc, log) => acc + Math.round((log.fiber || 0) * log.quantity), 0);

  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';
  const inputCls = 'w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';
  const pickerCls = `${inputCls} cursor-pointer`;
  const primaryBtnCls = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap transition-colors active:scale-[0.98] disabled:opacity-50';
  const secondaryBtnCls = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold whitespace-nowrap transition-colors';
  const overlayCls = 'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4 animate-in fade-in duration-200';
  const sheetCls = 'w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)] max-h-[92vh] overflow-y-auto text-slate-800 dark:text-slate-100';
  const energyPct = (grams: number, kcalPerGram: number) =>
    totalCalories > 0 ? Math.min(100, Math.round(((grams * kcalPerGram) / totalCalories) * 100)) : 0;
  const mealPeriodOptions = [
    { key: 'Breakfast', label: t('mealBreakfast', 'Breakfast'), Icon: Coffee },
    { key: 'Lunch', label: t('mealLunch', 'Lunch'), Icon: Soup },
    { key: 'Dinner', label: t('mealDinner', 'Dinner'), Icon: Utensils },
    { key: 'Snack', label: t('mealSnack', 'Snack'), Icon: Apple },
  ];
  const mealSections = [
    { key: 'Breakfast', title: t('mealBreakfast', 'Breakfast'), Icon: Coffee, chip: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400' },
    { key: 'Lunch', title: t('mealLunch', 'Lunch'), Icon: Soup, chip: 'bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400' },
    { key: 'Dinner', title: t('mealDinner', 'Dinner'), Icon: Utensils, chip: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400' },
    { key: 'Snack', title: t('mealSnack', 'Snack'), Icon: Apple, chip: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' },
    { key: '__other', title: t('foodLog.otherMeals', 'Other'), Icon: Salad, chip: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  ];
  const knownMealKeys = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pb-24 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
      >
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="mb-5 flex items-center justify-between gap-2.5"
        >
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{t('foodLog.dietLog', 'Diet Log')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('foodLog.identifySpikes', 'Identify meal items causing glucose spikes')}
            </p>
          </div>
          <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-400 flex items-center justify-center">
            <Utensils className="h-5 w-5" />
          </div>
        </motion.div>

        {message && (
          <div className="mb-4 p-3 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-sm font-medium rounded-xl animate-in fade-in duration-200">
            {message}
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="mb-4"
        >
          <button
            type="button"
            onClick={handleOpenScanner}
            className={`${cardCls} w-full p-4 flex items-center gap-2.5 text-left hover:border-primary/40 transition-colors`}
          >
            <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-400 flex items-center justify-center">
              <Camera className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t('foodScannerTitle')}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-2">
                {t('snapPictureMacros', 'Snap a picture of your food to auto-estimate calories & macros!')}
              </p>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-primary text-white text-xs font-semibold whitespace-nowrap">
              <ScanLine className="h-4 w-4" />
              {t('common.scan', 'Scan')}
            </span>
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.4 }}
          className={`${cardCls} p-4 mb-6`}
        >
          <form onSubmit={handleLogSubmit} className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Plus className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('foodLog.logAMeal', 'Log a Meal')}</h3>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('search');
                  setSelectedLibraryFood(null);
                  setQuantity('100');
                  setUnit('g');
                  setCustomName('');
                }}
                className={`h-9 min-w-0 px-2 inline-flex items-center justify-center gap-1.5 text-sm font-semibold rounded-lg transition-colors ${activeTab === 'search' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('common.search')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('manual');
                  setSelectedLibraryFood(null);
                  setQuantity('1');
                  setUnit('serving');
                  setCustomName('');
                }}
                className={`h-9 min-w-0 px-2 inline-flex items-center justify-center gap-1.5 text-sm font-semibold rounded-lg transition-colors ${activeTab === 'manual' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
              >
                <Pencil className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('foodLog.manualEntry')}</span>
              </button>
            </div>

            {activeTab === 'search' && (
              <div className="space-y-4">
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                    <Search className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchLibraryPlaceholder')}
                    className={`${inputCls} pl-9`}
                  />

                  {libraryFoods.length > 0 && (
                    <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl shadow-[0_12px_30px_-10px_rgba(15,23,42,0.25)] max-h-64 overflow-y-auto z-10 divide-y divide-slate-100 dark:divide-slate-800">
                      {libraryFoods.map((food) => (
                        <div
                          key={food._id}
                          onClick={() => handleSelectLibraryFood(food, false)}
                          className="min-h-[42px] px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between items-center gap-2.5 transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="block text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{food.name}</span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{food.category}</span>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                            {food.calories} kcal / {food.servingSize}{food.servingUnit}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {libraryFoods.length === 0 && (isFatSecretSearching || fatSecretResults.length > 0) && (
                    <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl shadow-[0_12px_30px_-10px_rgba(15,23,42,0.25)] max-h-72 overflow-y-auto z-10">
                      <div className="px-3 pt-3 pb-2 flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 px-2 py-0.5 rounded-full">
                          <Globe className="h-3 w-3" />
                          FatSecret
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Not in local DB — showing verified external results</span>
                      </div>
                      {isFatSecretSearching && (
                        <div className="px-3 py-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t('foodLog.searchingFatSecret', 'Searching FatSecret...')}
                        </div>
                      )}
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                      {fatSecretResults.map((food: any, idx: number) => (
                        <div
                          key={idx}
                          onClick={() => {
                            if (fatSecretResults.length > 1 && idx === 0) {
                              setFatSecretVariants(fatSecretResults);
                            } else {
                              handleSelectLibraryFood(food, true);
                            }
                          }}
                          className="min-h-[42px] px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between items-center gap-2.5 transition-colors"
                        >
                          <span className="min-w-0 text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{food.name}</span>
                          <span className="shrink-0 text-[11px] font-medium text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                            {food.calories} kcal / 100{food.servingUnit}
                          </span>
                        </div>
                      ))}
                      </div>
                    </div>
                  )}
                </div>

                {selectedLibraryFood ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                      <div className="min-w-0">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${isExternalFood ? 'text-blue-600 dark:text-blue-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {isExternalFood ? <Globe className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                          {isExternalFood ? 'FatSecret verified' : 'Local database'}
                        </span>
                        <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{selectedLibraryFood.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearSelected}
                        className="shrink-0 h-9 px-3 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-500/25 hover:bg-rose-50 dark:hover:bg-rose-500/10 whitespace-nowrap transition-colors"
                      >
                        {t('common.clear', 'Clear')}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="min-w-0">
                        <label className={labelCls}>{t('foodLog.dateOfMeal', 'Date of Meal')}</label>
                        <input
                          type="date"
                          required
                          value={logDate}
                          onChange={(e) => setLogDate(e.target.value)}
                          className={pickerCls}
                        />
                      </div>
                      <div className="min-w-0">
                        <label className={labelCls}>{t('foodLog.timeOfMeal', 'Time of Meal')}</label>
                        <input
                          type="time"
                          required
                          value={logTime}
                          onChange={(e) => setLogTime(e.target.value)}
                          className={pickerCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>{t('foodLog.mealPeriod', 'Meal Period')}</label>
                      <select
                        value={mealType}
                        onChange={(e: any) => setMealType(e.target.value)}
                        className={pickerCls}
                      >
                        <option value="Breakfast">{t('mealBreakfast')}</option>
                        <option value="Lunch">{t('mealLunch')}</option>
                        <option value="Dinner">{t('mealDinner')}</option>
                        <option value="Snack">{t('mealSnack')}</option>
                      </select>
                    </div>

                    {(() => {
                      const foodPortionType = selectedLibraryFood?.portionType || 'weight';
                      let options: string[] = ['100', '200', '300', 'custom'];
                      let suffix = 'g';
                      let label = 'Enter Grams';
                      let suffixLabel = 'grams';

                      if (foodPortionType === 'count') {
                        options = ['1', '2', '3', 'custom'];
                        suffix = '';
                        label = 'Enter Quantity';
                        suffixLabel = selectedLibraryFood?.servingUnit || 'pieces';
                      } else if (foodPortionType === 'volume') {
                        options = ['100', '200', '300', 'custom'];
                        suffix = 'ml';
                        label = 'Enter Volume';
                        suffixLabel = 'ml';
                      }

                      return (
                        <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                          <span className={labelCls}>{t('foodLog.selectPortionSize', 'Select Portion Size')}</span>
                          <div className="grid grid-cols-4 gap-2">
                            {options.map((type) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => handlePortionChange(type)}
                                className={`h-10 px-1 text-xs font-semibold rounded-xl border whitespace-nowrap truncate transition-colors ${portionType === type
                                  ? 'bg-primary border-primary text-white'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                  }`}
                              >
                                {type === 'custom' ? 'Custom' : `${type}${suffix}`}
                              </button>
                            ))}
                          </div>

                          {portionType === 'custom' && (
                            <div className="animate-in fade-in duration-200 pt-1">
                              <label className={labelCls}>{label}</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  min="1"
                                  value={customGrams}
                                  onChange={(e) => handlePortionChange('custom', parseInt(e.target.value) || 1)}
                                  className={`${inputCls} pr-16`}
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400">{suffixLabel}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <button
                      type="submit"
                      className={`${primaryBtnCls} w-full`}
                    >
                      <Plus className="h-4 w-4 shrink-0" />
                      <span className="truncate">{t('logMealBtn')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center py-6 px-4 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                    <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-2">
                      <Search className="h-5 w-5" />
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 max-w-[260px]">{t('foodLog.searchFoodPrompt', 'Search and select a food template from the library above to get started...')}</span>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'manual' && (
              <div className="space-y-4">
                <div>
                  <label className={labelCls}>{t('foodLog.mealName', 'Meal Name')}</label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={t('riceDalPlaceholder')}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.dateOfMeal', 'Date of Meal')}</label>
                    <input
                      type="date"
                      required
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className={pickerCls}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.timeOfMeal', 'Time of Meal')}</label>
                    <input
                      type="time"
                      required
                      value={logTime}
                      onChange={(e) => setLogTime(e.target.value)}
                      className={pickerCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.mealPeriod', 'Meal Period')}</label>
                    <select
                      value={mealType}
                      onChange={(e: any) => setMealType(e.target.value)}
                      className={pickerCls}
                    >
                      <option value="Breakfast">{t('mealBreakfast')}</option>
                      <option value="Lunch">{t('mealLunch')}</option>
                      <option value="Dinner">{t('mealDinner')}</option>
                      <option value="Snack">{t('mealSnack')}</option>
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.foodCategory', 'Food Category')}</label>
                    <select
                      value={category}
                      onChange={(e: any) => setCategory(e.target.value)}
                      className={pickerCls}
                    >
                      <option value="South Indian">{t('catSouthIndian')}</option>
                      <option value="North Indian">{t('catNorthIndian')}</option>
                      <option value="Snacks">{t('catSnacks')}</option>
                      <option value="Fruits">{t('catFruits')}</option>
                      <option value="Vegetables">{t('catVegetables')}</option>
                      <option value="Beverages">{t('catBeverages')}</option>
                      <option value="Dairy">{t('catDairy')}</option>
                      <option value="Non-Veg">{t('catNonVeg')}</option>
                      <option value="Sweets">{t('catSweets')}</option>
                      <option value="Custom">{t('catCustomEntry')}</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className={labelCls}>{t('foodLog.nutritionalBreakdown', 'Nutritional Breakdown')}</span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    <div className="px-2 py-2 rounded-xl text-center border bg-orange-50/70 dark:bg-orange-500/10 border-orange-200/80 dark:border-orange-500/25 focus-within:border-orange-400">
                      <span className="text-[11px] font-medium text-orange-700 dark:text-orange-300 block truncate">{t('foodLog.calories', 'Calories')}</span>
                      <input
                        type="number"
                        value={calories}
                        onChange={(e) => setCalories(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-semibold text-slate-900 dark:text-slate-100 text-sm mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="px-2 py-2 rounded-xl text-center border bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/25 focus-within:border-amber-400">
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 block truncate">{t('foodLog.carbs', 'Carbs')}</span>
                      <input
                        type="number"
                        value={carbs}
                        onChange={(e) => setCarbs(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-semibold text-slate-900 dark:text-slate-100 text-sm mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="px-2 py-2 rounded-xl text-center border bg-blue-50/70 dark:bg-blue-500/10 border-blue-200/80 dark:border-blue-500/25 focus-within:border-blue-400">
                      <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 block truncate">{t('foodLog.protein', 'Protein')}</span>
                      <input
                        type="number"
                        value={protein}
                        onChange={(e) => setProtein(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-semibold text-slate-900 dark:text-slate-100 text-sm mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="px-2 py-2 rounded-xl text-center border bg-rose-50/70 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/25 focus-within:border-rose-400">
                      <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 block truncate">{t('foodLog.fat', 'Fat')}</span>
                      <input
                        type="number"
                        value={fat}
                        onChange={(e) => setFat(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-semibold text-slate-900 dark:text-slate-100 text-sm mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="px-2 py-2 rounded-xl text-center border bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25 focus-within:border-emerald-400">
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 block truncate">{t('foodLog.fiber', 'Fiber')}</span>
                      <input
                        type="number"
                        value={fiber}
                        onChange={(e) => setFiber(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-semibold text-slate-900 dark:text-slate-100 text-sm mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.servingQty', 'Serving Qty')}</label>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.unit', 'Unit')}</label>
                    <input
                      type="text"
                      required
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className={`${primaryBtnCls} w-full`}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t('logMealBtn')}</span>
                </button>
              </div>
            )}
          </form>
        </motion.div>

        <div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.4 }}
        >
          <div className="mb-4">
            <div className="flex items-center justify-between gap-2.5 mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 min-w-0 truncate">{t('foodLog.mealLogHistory', 'Meal Log History')}</h3>
              <div className="shrink-0 flex items-center gap-1.5 h-10 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl px-2.5">
                <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <input
                  type="date"
                  value={selectedViewDate}
                  onChange={(e) => setSelectedViewDate(e.target.value)}
                  className="text-xs font-medium text-slate-700 dark:text-slate-200 bg-transparent focus:outline-none border-none cursor-pointer"
                />
              </div>
            </div>
            {/* Quick filters */}
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {(() => {
                const todayStr = getTodayLocalDateStr();
                const yesterdayStr = localDateStrDaysAgo(1);
                const weekAgoStr = localDateStrDaysAgo(7);

                const filters = [
                  { label: t('common.today', 'Today'), date: todayStr, custom: false },
                  { label: t('common.yesterday', 'Yesterday'), date: yesterdayStr, custom: false },
                  { label: t('foodLog.sevenDaysAgo', '7 Days Ago'), date: weekAgoStr, custom: false },
                  { label: t('common.customRange', 'Custom Range'), date: '', custom: true }
                ];

                return filters.map(({ label, date, custom }) => {
                  const isActive = custom ? isCustomRange : (!isCustomRange && selectedViewDate === date);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        if (custom) {
                          setShowFoodRangeModal(true);
                        } else {
                          setIsCustomRange(false);
                          setSelectedViewDate(date);
                        }
                      }}
                      className={`shrink-0 h-9 px-3.5 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-primary text-white border-primary'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-primary/50 hover:text-primary'
                      }`}
                    >
                      {custom && <CalendarDays className="h-3.5 w-3.5" />}
                      <span>{label}</span>
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </motion.div>

          {logs.length > 0 && (
            <div className={`${cardCls} p-4 mb-4`}>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">{t('foodLog.dailyNutrientsSummary', 'Daily Nutrients Summary')}</h4>
              <div className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-orange-50/70 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 shrink-0 rounded-xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                    <Flame className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-medium text-orange-700 dark:text-orange-300 truncate">{t('foodLog.calories', 'Calories')}</span>
                    <span className="text-xl leading-none font-semibold text-slate-900 dark:text-slate-100">{totalCalories}</span>
                    <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">kcal</span>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-2 py-0.5 rounded-full whitespace-nowrap">
                  <Wheat className="h-3 w-3" />
                  {t('foodLog.fiber', 'Fiber')} {totalFiber}g
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'protein', label: t('foodLog.protein', 'Protein'), grams: totalProtein, pct: energyPct(totalProtein, 4), tile: 'bg-blue-50/70 border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25', text: 'text-blue-700 dark:text-blue-300', bar: 'bg-blue-500' },
                  { key: 'carbs', label: t('foodLog.carbs', 'Carbs'), grams: totalCarbs, pct: energyPct(totalCarbs, 4), tile: 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25', text: 'text-amber-700 dark:text-amber-300', bar: 'bg-amber-500' },
                  { key: 'fat', label: t('foodLog.fat', 'Fat'), grams: totalFat, pct: energyPct(totalFat, 9), tile: 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25', text: 'text-rose-700 dark:text-rose-300', bar: 'bg-rose-500' },
                ].map((m) => (
                  <div key={m.key} className={`p-2.5 rounded-xl border ${m.tile} min-w-0`}>
                    <span className={`block text-xs font-medium truncate ${m.text}`}>{m.label}</span>
                    <span className="block mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {m.grams}<span className="ml-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">g</span>
                    </span>
                    <div className="mt-2 h-2 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${m.pct}%` }} />
                    </div>
                    <span className="block mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">{m.pct}% {t('foodLog.ofEnergy', 'of energy')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {logs.length === 0 ? (
              <div className={`${cardCls} flex flex-col items-center text-center px-6 py-8`}>
                <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3">
                  <Utensils className="h-5 w-5" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('food.noFoodsLoggedForDate', { date: new Date(selectedViewDate + 'T12:00:00').toLocaleDateString(activeLocale, { dateStyle: 'medium' }), defaultValue: `No foods logged for ${new Date(selectedViewDate + 'T12:00:00').toLocaleDateString(activeLocale, { dateStyle: 'medium' })}.` })}
                </p>
              </div>
            ) : (
              mealSections.map((section) => {
                const sectionLogs = logs.filter((l) => (section.key === '__other' ? !knownMealKeys.includes(l.mealType) : l.mealType === section.key));
                if (sectionLogs.length === 0) return null;
                const sectionKcal = sectionLogs.reduce((acc, l) => acc + Math.round(l.calories * l.quantity), 0);
                const SectionIcon = section.Icon;
                return (
                  <div key={section.key} className={`${cardCls} overflow-hidden`}>
                    <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
                      <div className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${section.chip}`}>
                        <SectionIcon className="h-5 w-5" />
                      </div>
                      <h4 className="flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{section.title}</h4>
                      <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                        <Flame className="h-3 w-3" />
                        {sectionKcal} kcal
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {sectionLogs.map((log) => (
                <div
                  key={log._id}
                  className="px-4 py-3 flex items-start gap-2.5"
                >
                    {log.imageUrl ? (
                      <div className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800">
                        <img loading="lazy" decoding="async"
                          src={log.imageUrl.startsWith('http') ? log.imageUrl : `${apiUrl.replace(/\/api\/?$/, '')}${log.imageUrl}`}
                          alt={log.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            // Fallback to category icon container on load error
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    ) : (
                      <div className={`h-9 w-9 border rounded-xl shrink-0 flex items-center justify-center ${getCategoryIconContainerClass(log.category)}`}>
                        {getCategoryIcon(log.category)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">{log.name}</h4>
                      <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {new Date(log.loggedAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} • {new Date(log.loggedAt).toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit' })} • {log.quantity} {log.unit}
                      </span>
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                          <Flame className="h-3 w-3" />
                          {Math.round(log.calories * log.quantity)} kcal
                        </span>
                        <span className="inline-flex items-center text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                          {Math.round(log.carbs * log.quantity)}g carbs
                        </span>
                        <span className="inline-flex items-center text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                          {Math.round(log.protein * log.quantity)}g pro
                        </span>
                        {log.fiber > 0 && (
                          <span className="inline-flex items-center text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                            {Math.round(log.fiber * log.quantity)}g fib
                          </span>
                        )}
                      </div>
                    </div>

                  <div className="flex items-center gap-1 shrink-0 -mr-1">
                    <button
                      onClick={() => handleOpenEditModal(log)}
                      className="h-9 w-9 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-primary rounded-lg transition-colors"
                      title={t('editLogTitle')}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteLog(log._id)}
                      className="h-9 w-9 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-500/10 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                      title={t('deleteLogTitle')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          type="button"
          onClick={() => onNavigateToTab?.('Recommended Foods')}
          className={`${cardCls} w-full p-4 mt-4 flex items-center gap-2.5 text-left hover:border-emerald-300 dark:hover:border-emerald-500/40 transition-colors`}
        >
          <div className="h-9 w-9 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Salad className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 rounded-full text-[11px] font-medium mb-1">
              <ShieldCheck className="h-3 w-3" />
              <span>{t('foodLog.doctorRecommended', 'Doctor Recommended')}</span>
            </span>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('foodLog.recommendedFoods', 'Recommended Foods')}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              {t('foodLog.recommendedFoodsDesc', 'View genuine food products recommended by doctors for better glucose management.')}
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
        </motion.button>

        {isEditModalOpen && editingLog && (
          <div className={overlayCls}>
            <div className={`${sheetCls} animate-in slide-in-from-bottom sm:zoom-in-95 duration-200`}>
              {/* Header */}
              <div className="sticky top-0 z-10 px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 bg-white dark:bg-slate-900">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-400 flex items-center justify-center">
                    <Pencil className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t('foodLog.editFoodLog', 'Edit Food Log')}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('foodLog.modifyMealDetails', 'Modify meal entry details')}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setIsEditModalOpen(false); setEditingLog(null); }}
                  className="h-9 w-9 shrink-0 flex items-center justify-center text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-4 space-y-3">
                {/* Full Uncropped Meal Photo Preview */}
                {editingLog.imageUrl && (
                  <div className="relative w-full rounded-xl overflow-hidden border border-slate-200/70 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    <div className="relative w-full flex items-center justify-center p-2 min-h-[160px] max-h-[280px]">
                      <img loading="lazy" decoding="async"
                        src={editingLog.imageUrl.startsWith('http') ? editingLog.imageUrl : `${apiUrl.replace(/\/api\/?$/, '')}${editingLog.imageUrl}`}
                        alt={editingLog.name}
                        className="max-h-[260px] w-auto max-w-full rounded-lg object-contain"
                      />
                    </div>
                    <div className="absolute top-3 left-3 px-2.5 py-1 bg-slate-900/80 rounded-full text-[11px] font-medium text-white flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{t('foodLog.scannedMealPhoto', 'Scanned Meal Photo')}</span>
                    </div>
                  </div>
                )}

                {/* Meal Name */}
                <div>
                  <label className={labelCls}>{t('foodLog.mealName', 'Meal Name')}</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {/* Segmented Meal Period Selector */}
                <div>
                  <label className={labelCls}>{t('foodLog.mealPeriod', 'Meal Period')}</label>
                  <div className="grid grid-cols-4 gap-2">
                    {mealPeriodOptions.map((p) => {
                      const isActive = editMealType === p.key;
                      const PeriodIcon = p.Icon;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => setEditMealType(p.key as any)}
                          className={`h-14 px-1 rounded-xl font-medium transition-colors flex flex-col items-center justify-center gap-1 border min-w-0 ${
                            isActive
                              ? 'bg-primary text-white border-primary'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          <PeriodIcon className="h-4 w-4 shrink-0" />
                          <span className="text-[11px] leading-tight w-full truncate text-center">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date & Time of Meal */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.dateOfMeal', 'Date of Meal')}</label>
                    <input
                      type="date"
                      required
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className={pickerCls}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.timeOfMeal', 'Time of Meal')}</label>
                    <input
                      type="time"
                      required
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      className={pickerCls}
                    />
                  </div>
                </div>

                {/* Serving Quantity with Stepper & Food Category */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={`${labelCls} truncate`}>
                      {t('foodLog.servingQty', 'Serving Qty')} ({editUnit || 'serving'})
                    </label>
                    <div className="flex items-center h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(editQuantity as any) || 1;
                          if (cur > 0.5) handleEditQuantityChange((cur - (cur <= 1 ? 0.25 : 1)).toFixed(cur <= 1 ? 2 : 0));
                        }}
                        className="w-9 h-9 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        step="any"
                        min="0.1"
                        required
                        value={editQuantity}
                        onChange={(e) => handleEditQuantityChange(e.target.value)}
                        className="flex-1 min-w-0 text-center text-sm font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(editQuantity as any) || 1;
                          handleEditQuantityChange((cur + (cur < 1 ? 0.25 : 1)).toFixed(cur < 1 ? 2 : 0));
                        }}
                        className="w-9 h-9 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className={labelCls}>{t('foodLog.foodCategory', 'Food Category')}</label>
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className={pickerCls}
                    >
                      <option value="South Indian">{t('catSouthIndian', 'South Indian')}</option>
                      <option value="North Indian">{t('catNorthIndian', 'North Indian')}</option>
                      <option value="Snacks">{t('catSnacks', 'Snacks')}</option>
                      <option value="Fruits">{t('catFruits', 'Fruits')}</option>
                      <option value="Vegetables">{t('catVegetables', 'Vegetables')}</option>
                      <option value="Beverages">{t('catBeverages', 'Beverages')}</option>
                      <option value="Dairy">{t('catDairy', 'Dairy')}</option>
                      <option value="Non-Veg">{t('catNonVeg', 'Non-Veg')}</option>
                      <option value="Sweets">{t('catSweets', 'Sweets')}</option>
                      <option value="Custom">{t('catCustomEntry', 'Custom Entry')}</option>
                    </select>
                  </div>
                </div>

                {/* Nutrition tiles */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                      {t('food.nutritionalValuesTotal', 'Total Nutritional Values')}
                    </span>
                    <span className="shrink-0 text-[11px] font-medium text-primary dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 rounded-full whitespace-nowrap">
                      {editQuantity} {editUnit || 'serving'}
                    </span>
                  </div>

                  {/* Calorie tile */}
                  <div className="mb-2 p-3 rounded-xl bg-orange-50/70 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 shrink-0 rounded-xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                        <Flame className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-orange-700 dark:text-orange-300 block">Total energy</span>
                        <span className="text-xl font-semibold text-slate-900 dark:text-white leading-tight">
                          {Math.round(editCalories)} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">kcal</span>
                        </span>
                      </div>
                    </div>
                    <div className="w-24 shrink-0">
                      <input
                        type="number"
                        value={editCalories}
                        onChange={(e) => handleEditCaloriesChange(parseFloat(e.target.value) || 0)}
                        className="w-full h-10 text-right px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-orange-200 dark:border-orange-500/30 text-sm font-semibold text-orange-700 dark:text-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                      />
                    </div>
                  </div>

                  {/* 4 Macro tiles: Carbs, Protein, Fat, Fiber */}
                  <div className="grid grid-cols-4 gap-2">
                    {/* Carbs */}
                    <div className="px-1.5 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 text-center min-w-0">
                      <span className="block text-[11px] font-medium text-amber-700 dark:text-amber-300 truncate">{t('foodLog.carbs', 'Carbs')}</span>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editCarbs}
                          onChange={(e) => handleEditCarbsChange(parseFloat(e.target.value) || 0)}
                          className="w-full min-w-0 text-center text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">g</span>
                      </div>
                    </div>

                    {/* Protein */}
                    <div className="px-1.5 py-2 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 text-center min-w-0">
                      <span className="block text-[11px] font-medium text-blue-700 dark:text-blue-300 truncate">{t('foodLog.protein', 'Protein')}</span>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editProtein}
                          onChange={(e) => handleEditProteinChange(parseFloat(e.target.value) || 0)}
                          className="w-full min-w-0 text-center text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">g</span>
                      </div>
                    </div>

                    {/* Fat */}
                    <div className="px-1.5 py-2 rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 text-center min-w-0">
                      <span className="block text-[11px] font-medium text-rose-700 dark:text-rose-300 truncate">{t('foodLog.fat', 'Fat')}</span>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editFat}
                          onChange={(e) => handleEditFatChange(parseFloat(e.target.value) || 0)}
                          className="w-full min-w-0 text-center text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">g</span>
                      </div>
                    </div>

                    {/* Fiber */}
                    <div className="px-1.5 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-center min-w-0">
                      <span className="block text-[11px] font-medium text-emerald-700 dark:text-emerald-300 truncate">{t('foodLog.fiber', 'Fiber')}</span>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editFiber}
                          onChange={(e) => handleEditFiberChange(parseFloat(e.target.value) || 0)}
                          className="w-full min-w-0 text-center text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">g</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => { setIsEditModalOpen(false); setEditingLog(null); }}
                    className={secondaryBtnCls}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={primaryBtnCls}
                  >
                    <Save className="h-4 w-4 shrink-0" />
                    <span className="truncate">Save Changes</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isUpgradeModalOpen && (
          <div className={overlayCls.replace('z-50', 'z-[999]')}>
            <div className={`${sheetCls} sm:max-w-sm animate-in slide-in-from-bottom sm:zoom-in-95 duration-200`}>
              <div className="p-4 text-center">
                <div className="h-10 w-10 mx-auto mb-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5">{isIOSAppStoreBlocked ? 'Feature Unavailable' : 'Premium Food Scanner Locked'}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-[280px] mx-auto">
                  {isIOSAppStoreBlocked
                    ? 'This feature is currently unavailable on iOS.'
                    : 'Food Scanner is exclusive to our Premium Plan subscribers. Upgrade to get instant macro estimates and calorie counts from meal photos.'}
                </p>
              </div>
              <div className="px-4 pb-5 space-y-2">
                {!isIOSAppStoreBlocked && (
                  <button
                    onClick={() => {
                      setIsUpgradeModalOpen(false);
                      if (onNavigateToTab) onNavigateToTab('profile');
                    }}
                    className={`${primaryBtnCls} w-full`}
                  >
                    View Upgrade Options
                  </button>
                )}
                <button
                  onClick={() => setIsUpgradeModalOpen(false)}
                  className={`${secondaryBtnCls} w-full`}
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </div>
        )}

        {isScannerOpen && (
          <div
            onClick={() => setIsScannerOpen(false)}
            className={overlayCls}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`${sheetCls} relative p-4 sm:p-4 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200`}
            >
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-400 flex items-center justify-center">
                  <ScanLine className="h-5 w-5" />
                </div>
                <h3 className="flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t('foodLog.foodScanner', 'Food Scanner')}</h3>
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(false)}
                  className="h-9 w-9 shrink-0 flex items-center justify-center rounded-full text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {!scanPreviewUrl ? (
                 <div className="space-y-4">
                   <input
                     type="file"
                     id="scanner-image-input"
                     accept="image/*"
                     onChange={handleScanFileChange}
                     className="hidden"
                     disabled={!hasAiConsent}
                   />
                   <div className="flex flex-col items-center text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl px-4 py-6 bg-slate-50 dark:bg-slate-800/40">
                     <div className="h-10 w-10 bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-400 rounded-xl flex items-center justify-center mb-3">
                       <Camera className="h-6 w-6" />
                     </div>
                     <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block mb-4">{t('foodLog.mealScanningOptions', 'Meal Scanning Options')}</span>

                     <div className="grid grid-cols-2 gap-2 w-full max-w-xs">
                       <button
                         type="button"
                         onClick={() => {
                           if (!hasAiConsent) {
                             showToast('Please check the AI consent box to continue.', 'error');
                             return;
                           }
                           handleCaptureFoodPhoto();
                         }}
                         className={`${primaryBtnCls} px-2 min-w-0 ${!hasAiConsent ? 'opacity-50 cursor-not-allowed' : ''}`}
                       >
                         <Camera className="h-4 w-4 shrink-0" /> <span className="truncate">Take Photo</span>
                       </button>
                       <button
                         type="button"
                         onClick={() => {
                           if (!hasAiConsent) {
                             showToast('Please check the AI consent box to continue.', 'error');
                             return;
                           }
                           document.getElementById('scanner-image-input')?.click();
                         }}
                         className={`${secondaryBtnCls} px-2 min-w-0 ${!hasAiConsent ? 'opacity-50 cursor-not-allowed' : ''}`}
                       >
                         <ImagePlus className="h-4 w-4 shrink-0" /> <span className="truncate">Upload Image</span>
                       </button>
                     </div>
                   </div>

                  <div className="bg-white dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700 text-left flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="ai-consent"
                      checked={hasAiConsent}
                      onChange={(e) => setHasAiConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary border-slate-300 dark:border-slate-600 rounded focus:ring-primary"
                    />
                    <label htmlFor="ai-consent" className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed cursor-pointer">
                      <strong className="font-semibold text-slate-700 dark:text-slate-200">{t('foodLog.privacyConsent', 'Privacy Consent:')}</strong> I agree to securely share this meal image with a third-party AI provider (Google Gemini) solely for estimating nutritional content. Images are analyzed transiently and are never stored or used to personally identify you.
                    </label>
                  </div>
                </div>
              ) : (
                /* PREVIEW & SCANNING INTERFACE */
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden border border-slate-200/70 dark:border-slate-700 w-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center min-h-[180px] max-h-[300px]">
                    <img loading="lazy" decoding="async"
                      src={scanPreviewUrl}
                      alt="Preview"
                      className="relative z-10 w-auto max-w-full max-h-[300px] object-contain block"
                      style={{ objectPosition: `center ${Math.round((cropStartY + cropEndY) / 2 * 100)}%` }}
                    />
                    {/* Crop Mode Overlay */}
                    {showCropModal && !isScanning && (
                      <div className="absolute inset-0 z-20 flex flex-col">
                        {/* Dark mask top */}
                        <div
                          className="bg-black/60 transition-all"
                          style={{ flex: cropStartY }}
                        />
                        {/* Crop selection window */}
                        <div
                          className="border-2 border-white border-dashed relative"
                          style={{ flex: cropEndY - cropStartY }}
                        >
                          <div className="absolute top-0 left-0 w-5 h-5 border-t-4 border-l-4 border-white rounded-tl-lg" />
                          <div className="absolute top-0 right-0 w-5 h-5 border-t-4 border-r-4 border-white rounded-tr-lg" />
                          <div className="absolute bottom-0 left-0 w-5 h-5 border-b-4 border-l-4 border-white rounded-bl-lg" />
                          <div className="absolute bottom-0 right-0 w-5 h-5 border-b-4 border-r-4 border-white rounded-br-lg" />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-white text-xs font-medium bg-black/50 px-2.5 py-1 rounded-full">{t('foodLog.cropArea', 'Crop Area')}</span>
                          </div>
                        </div>
                        {/* Dark mask bottom */}
                        <div
                          className="bg-black/60 transition-all"
                          style={{ flex: 1 - cropEndY }}
                        />
                      </div>
                    )}

                    {isScanning && (
                      <div className="absolute inset-x-0 top-0 z-30 h-1 bg-primary animate-pulse" />
                    )}
                    {isScanning && (
                      <div className="absolute inset-0 z-20 bg-slate-900/60 flex flex-col items-center justify-center text-white px-4 text-center">
                        <Loader2 className="h-8 w-8 animate-spin text-white mb-2" />
                        <span className="text-sm font-medium">{scanningProgress}</span>
                      </div>
                    )}
                  </div>

                  {scanError && (
                    <div className="p-3 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{scanError}</span>
                    </div>
                  )}

                  {/* Crop Controls — shown when image is too tall */}
                  {showCropModal && !isScanning && (
                    <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 rounded-xl p-3 space-y-3">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <Crop className="h-4 w-4 text-primary dark:text-blue-400 shrink-0" />
                        Crop image — adjust the area to scan
                      </p>
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-500 dark:text-slate-400">Top edge ({Math.round(cropStartY * 100)}%)</label>
                        <input
                          type="range" min="0" max="0.6" step="0.01"
                          value={cropStartY}
                          onChange={e => {
                            const v = parseFloat(e.target.value);
                            setCropStartY(v);
                            if (v >= cropEndY - 0.1) setCropEndY(v + 0.1);
                          }}
                          className="w-full h-2 rounded-full accent-primary"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-500 dark:text-slate-400">Bottom edge ({Math.round(cropEndY * 100)}%)</label>
                        <input
                          type="range" min="0.4" max="1" step="0.01"
                          value={cropEndY}
                          onChange={e => {
                            const v = parseFloat(e.target.value);
                            setCropEndY(v);
                            if (v <= cropStartY + 0.1) setCropStartY(v - 0.1);
                          }}
                          className="w-full h-2 rounded-full accent-primary"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCropModal(false)}
                          className={`${secondaryBtnCls} h-10 px-2 min-w-0`}
                        >
                          <span className="truncate">Skip Crop</span>
                        </button>
                        <button
                          type="button"
                          onClick={applyCrop}
                          className={`${primaryBtnCls} h-10 px-2 min-w-0`}
                        >
                          <Crop className="h-4 w-4 shrink-0" />
                          <span className="truncate">Apply Crop</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {!isScanning && !scanResult && (
                    <div className="flex flex-col-reverse sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => { setScanFile(null); setScanPreviewUrl(null); setShowCropModal(false); }}
                        className={`${secondaryBtnCls} sm:flex-1 min-w-0`}
                      >
                        <ImagePlus className="h-4 w-4 shrink-0" />
                        <span className="truncate">Choose Different Photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={triggerScanImage}
                        className={`${primaryBtnCls} sm:flex-1 min-w-0`}
                      >
                        <ScanLine className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t('identifyEstimateBtn')}</span>
                      </button>
                    </div>
                  )}                  {scanResult && (
                    /* SCAN RESULTS */
                    <div className="space-y-4 animate-in slide-in-from-bottom duration-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {t('foodLog.detectedItemsInPlate', 'Detected Items in Plate')}
                        </span>
                        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-2 py-0.5 rounded-full whitespace-nowrap">
                          <ShieldCheck className="h-3 w-3" />
                          AI verified
                        </span>
                      </div>

                      <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
                        {scanResult.items && scanResult.items.map((item: any, idx: number) => {
                          const isItemCount = item.portionType === 'count';
                          const isItemVolume = item.portionType === 'volume';
                          const itemState = scannedItemsState[idx] || {
                            enabled: !item.requiresManualEntry,
                            portionType: isItemCount ? '1' : '100',
                            customGrams: isItemCount ? 1 : 100
                          };

                          const grams = itemState.portionType === 'custom' ? itemState.customGrams : (parseFloat(itemState.portionType) || 1);
                          const baseServingSize = item.servingSize || (isItemCount ? 1 : 100);
                          const factor = grams / baseServingSize;

                          return (
                            <div
                              key={idx}
                              className={`p-3 transition-opacity ${
                                itemState.enabled
                                  ? 'bg-white dark:bg-slate-900'
                                  : 'bg-slate-50 dark:bg-slate-800/40 opacity-60'
                              } space-y-3`}
                            >
                              {/* Header: Checkbox, Name, Match Badge, Calories */}
                              <div className="flex items-center justify-between gap-2">
                                <label className="flex items-center gap-2.5 cursor-pointer select-none min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={itemState.enabled}
                                    onChange={(e) => {
                                      setScannedItemsState(prev => ({
                                        ...prev,
                                        [idx]: { ...itemState, enabled: e.target.checked }
                                      }));
                                    }}
                                    className="h-5 w-5 shrink-0 text-primary border-slate-300 rounded focus:ring-primary/20 cursor-pointer"
                                  />
                                  <div className="min-w-0">
                                    <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">
                                      {item.foodName}
                                    </span>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                      {item.source === 'FatSecret' && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                                          <Globe className="h-3 w-3" />
                                          FatSecret
                                        </span>
                                      )}
                                      {item.source === 'FoodMaster' && (
                                        <span className="text-[11px] font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                                          {Math.round(item.confidence || 0)}% match
                                        </span>
                                      )}
                                      {item.requiresManualEntry && (
                                        <span className="text-[11px] font-medium bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full">
                                          {t('foodLog.notFound', 'Not Found')}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </label>

                                {itemState.enabled && !item.requiresManualEntry && (
                                  <span className="shrink-0 text-xs font-semibold text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 px-2.5 py-1 rounded-full whitespace-nowrap">
                                    {Math.round((item.calories || 0) * factor)} kcal
                                  </span>
                                )}
                              </div>

                              {itemState.enabled && (
                                <>
                                  {item.requiresManualEntry ? (
                                    <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3 text-center border border-dashed border-slate-200 dark:border-slate-700">
                                      <span className="text-xs text-slate-500 dark:text-slate-400">
                                        {t('foodLog.nutritionDataNotFound', 'Nutrition data not found. Search this food manually.')}
                                      </span>
                                    </div>
                                  ) : (
                                    <>
                                      {/* Macro tiles */}
                                      <div className="grid grid-cols-4 gap-1.5">
                                        <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 px-1 py-1.5 rounded-lg text-center min-w-0">
                                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 block truncate">
                                            {t('foodLog.carbs', 'Carbs')}
                                          </span>
                                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                            {Math.round((item.carbs || 0) * factor)}g
                                          </span>
                                        </div>
                                        <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 px-1 py-1.5 rounded-lg text-center min-w-0">
                                          <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 block truncate">
                                            {t('foodLog.protein', 'Protein')}
                                          </span>
                                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                            {Math.round((item.protein || 0) * factor)}g
                                          </span>
                                        </div>
                                        <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 px-1 py-1.5 rounded-lg text-center min-w-0">
                                          <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 block truncate">
                                            {t('foodLog.fat', 'Fat')}
                                          </span>
                                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                            {Math.round((item.fat || 0) * factor)}g
                                          </span>
                                        </div>
                                        <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-1 py-1.5 rounded-lg text-center min-w-0">
                                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 block truncate">
                                            {t('foodLog.fiber', 'Fiber')}
                                          </span>
                                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                            {Math.round((item.fiber || 0) * factor)}g
                                          </span>
                                        </div>
                                      </div>

                                      {/* Portion Size Selection */}
                                      {(() => {
                                        let options: string[] = ['100', '200', '300', 'custom'];
                                        let suffix = 'g';
                                        let label = 'Enter Grams';
                                        let suffixLabel = 'grams';

                                        if (isItemCount) {
                                          options = ['1', '2', '3', 'custom'];
                                          suffix = ` ${item.servingUnit || 'pc'}`;
                                          label = 'Enter Quantity';
                                          suffixLabel = item.servingUnit || 'pieces';
                                        } else if (isItemVolume) {
                                          options = ['100', '200', '300', 'custom'];
                                          suffix = 'ml';
                                          label = 'Enter Volume';
                                          suffixLabel = 'ml';
                                        }

                                        return (
                                          <div className="space-y-1.5">
                                            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                                              Portion size ({isItemCount ? (item.servingUnit || 'piece') : (isItemVolume ? 'ml' : 'g')})
                                            </span>
                                            <div className="grid grid-cols-4 gap-1.5">
                                              {options.map((type) => {
                                                const isSel = itemState.portionType === type;
                                                return (
                                                  <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() => {
                                                      setScannedItemsState(prev => ({
                                                        ...prev,
                                                        [idx]: {
                                                          ...itemState,
                                                          portionType: type,
                                                          customGrams: type !== 'custom' ? (parseFloat(type) || 1) : itemState.customGrams
                                                        }
                                                      }));
                                                    }}
                                                    className={`h-9 px-1 min-w-0 text-xs font-semibold rounded-lg border whitespace-nowrap truncate transition-colors ${
                                                      isSel
                                                        ? 'bg-primary text-white border-primary'
                                                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                                    }`}
                                                  >
                                                    {type === 'custom' ? 'Custom' : `${type}${suffix}`}
                                                  </button>
                                                );
                                              })}
                                            </div>

                                            {itemState.portionType === 'custom' && (
                                              <div className="animate-in fade-in duration-200 mt-2 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700">
                                                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                                                  {label} ({suffixLabel})
                                                </label>
                                                <div className="flex items-center gap-2">
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const cur = itemState.customGrams || 1;
                                                      const step = isItemCount ? 1 : 25;
                                                      const nextVal = Math.max(isItemCount ? 1 : 10, cur - step);
                                                      setScannedItemsState(prev => ({
                                                        ...prev,
                                                        [idx]: { ...itemState, customGrams: nextVal }
                                                      }));
                                                    }}
                                                    className="w-9 h-9 shrink-0 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center border border-slate-200 dark:border-slate-600"
                                                  >
                                                    <Minus className="w-4 h-4" />
                                                  </button>
                                                  <input
                                                    type="number"
                                                    min="1"
                                                    value={itemState.customGrams}
                                                    onChange={(e) => {
                                                      const val = Math.max(1, parseFloat(e.target.value) || 1);
                                                      setScannedItemsState(prev => ({
                                                        ...prev,
                                                        [idx]: { ...itemState, customGrams: val }
                                                      }));
                                                    }}
                                                    className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-center text-slate-900 dark:text-white bg-white dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const cur = itemState.customGrams || 1;
                                                      const step = isItemCount ? 1 : 25;
                                                      setScannedItemsState(prev => ({
                                                        ...prev,
                                                        [idx]: { ...itemState, customGrams: cur + step }
                                                      }));
                                                    }}
                                                    className="w-9 h-9 shrink-0 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center border border-slate-200 dark:border-slate-600"
                                                  >
                                                    <Plus className="w-4 h-4" />
                                                  </button>
                                                  <span className="text-xs text-slate-500 dark:text-slate-400 min-w-[36px] truncate">
                                                    {suffixLabel}
                                                  </span>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Add Missing Item Button / Inline Input */}
                      <div>
                        {!showAddMissingItem ? (
                          <button
                            type="button"
                            onClick={() => setShowAddMissingItem(true)}
                            className="w-full h-10 px-3 border border-dashed border-primary/40 hover:border-primary bg-blue-50/50 dark:bg-blue-500/10 hover:bg-blue-50 dark:hover:bg-blue-500/15 rounded-xl text-sm font-semibold text-primary dark:text-blue-300 flex items-center justify-center gap-1.5 transition-colors min-w-0"
                          >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span className="truncate">Add missing item (e.g. Sweet Potato, Sambar)</span>
                          </button>
                        ) : (
                          <div className="p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700 space-y-2.5 animate-in fade-in duration-200">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                              <Search className="h-4 w-4 text-primary dark:text-blue-400 shrink-0" />
                              Add item to meal plate
                            </span>
                            <input
                              type="text"
                              placeholder="Type food name (e.g. Sweet Potato, Sambar)..."
                              value={missingItemQuery}
                              onChange={(e) => setMissingItemQuery(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddMissingItem(); } }}
                              className={inputCls}
                              autoFocus
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => { setShowAddMissingItem(false); setMissingItemQuery(''); }}
                                className={`${secondaryBtnCls} h-10`}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isSearchingMissingItem || !missingItemQuery.trim()}
                                onClick={handleAddMissingItem}
                                className={`${primaryBtnCls} h-10`}
                              >
                                {isSearchingMissingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                <span>Add</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Total Sum Section */}
                      {(() => {
                        let totalCal = 0;
                        let totalCarb = 0;
                        let totalProt = 0;
                        let totalFatVal = 0;
                        let totalFib = 0;

                        if (scanResult.items) {
                          scanResult.items.forEach((item: any, idx: number) => {
                            const isItemCount = item.portionType === 'count';
                            const itemState = scannedItemsState[idx] || {
                              enabled: !item.requiresManualEntry,
                              portionType: isItemCount ? '1' : '100',
                              customGrams: isItemCount ? 1 : 100
                            };
                            if (!itemState.enabled || item.requiresManualEntry || item.calories == null) return;

                            const grams = itemState.portionType === 'custom' ? itemState.customGrams : (parseFloat(itemState.portionType) || 1);
                            const factor = grams / (item.servingSize || (isItemCount ? 1 : 100));

                            totalCal += (item.calories || 0) * factor;
                            totalCarb += (item.carbs || 0) * factor;
                            totalProt += (item.protein || 0) * factor;
                            totalFatVal += (item.fat || 0) * factor;
                            totalFib += (item.fiber || 0) * factor;
                          });
                        }

                        return (
                          <div className="space-y-2">
                            {/* Combined Energy tile */}
                            <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25 flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 shrink-0 rounded-xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                                  <Flame className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-medium text-orange-700 dark:text-orange-300 block truncate">
                                    {t('foodLog.combinedEnergy', 'Combined Energy')}
                                  </span>
                                  <span className="text-2xl font-semibold text-slate-900 dark:text-white leading-tight">
                                    {Math.round(totalCal)} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">kcal</span>
                                  </span>
                                </div>
                              </div>
                              <span className="shrink-0 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200/80 dark:border-slate-700 whitespace-nowrap">
                                Total meal plate
                              </span>
                            </div>

                            {/* Macro Grid */}
                            <div className="grid grid-cols-4 gap-2 text-center">
                              <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 px-1 py-2 rounded-xl min-w-0">
                                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 block truncate">Carbs</span>
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{Math.round(totalCarb)}g</span>
                              </div>
                              <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 px-1 py-2 rounded-xl min-w-0">
                                <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 block truncate">Protein</span>
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{Math.round(totalProt)}g</span>
                              </div>
                              <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 px-1 py-2 rounded-xl min-w-0">
                                <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 block truncate">Fat</span>
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{Math.round(totalFatVal)}g</span>
                              </div>
                              <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-1 py-2 rounded-xl min-w-0">
                                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 block truncate">Fiber</span>
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{Math.round(totalFib)}g</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Segmented Meal Period Selector */}
                      <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <label className={labelCls}>
                            {t('foodLog.mealPeriod', 'Meal Period')}
                          </label>
                          <div className="grid grid-cols-4 gap-2">
                            {mealPeriodOptions.map((p) => {
                              const isActive = scanMealType === p.key;
                              const PeriodIcon = p.Icon;
                              return (
                                <button
                                  key={p.key}
                                  type="button"
                                  onClick={() => setScanMealType(p.key as any)}
                                  className={`h-14 px-1 rounded-xl font-medium transition-colors flex flex-col items-center justify-center gap-1 border min-w-0 ${
                                    isActive
                                      ? 'bg-primary text-white border-primary'
                                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                                  }`}
                                >
                                  <PeriodIcon className="h-4 w-4 shrink-0" />
                                  <span className="text-[11px] leading-tight w-full truncate text-center">{p.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Date & Time Picker with Local Timezone Support */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="min-w-0">
                            <label className={labelCls}>
                              {t('foodLog.dateOfMeal', 'Date of Meal')}
                            </label>
                            <input
                              type="date"
                              value={scanLoggedAt.slice(0, 10)}
                              max={(() => {
                                const d = new Date();
                                d.setDate(d.getDate() + 1); // Allow up to tomorrow so timezones never lock out user
                                const pad = (n: number) => n.toString().padStart(2, '0');
                                return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
                              })()}
                              onChange={e => setScanLoggedAt(e.target.value + 'T' + scanLoggedAt.slice(11, 16))}
                              className={pickerCls}
                            />
                          </div>
                          <div className="min-w-0">
                            <label className={labelCls}>
                              {t('foodLog.timeOfMeal', 'Time of Meal')}
                            </label>
                            <input
                              type="time"
                              value={scanLoggedAt.slice(11, 16)}
                              onChange={e => setScanLoggedAt(scanLoggedAt.slice(0, 10) + 'T' + e.target.value)}
                              className={pickerCls}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => { setScanResult(null); setScanFile(null); setScanPreviewUrl(null); }}
                          className={`${secondaryBtnCls} sm:flex-1 min-w-0`}
                        >
                          <Camera className="w-4 h-4 shrink-0" />
                          <span className="truncate">Scan Another Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleAddScannedMeal}
                          className={`${primaryBtnCls} sm:flex-1 min-w-0`}
                        >
                          <Utensils className="w-4 h-4 shrink-0" />
                          <span className="truncate">{t('logMealEntryBtn', 'Log Meal Entry')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </motion.div>

      {/* FATSECRET VARIANT PICKER MODAL */}
      {fatSecretVariants && (
        <div className={overlayCls}>
          <div className={`${sheetCls} sm:max-w-sm animate-in slide-in-from-bottom sm:zoom-in-95 duration-200`}>
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 px-2 py-0.5 rounded-full">
                  <Globe className="h-3 w-3" />
                  FatSecret
                </span>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1.5">{t('foodLog.selectCorrectVariant', 'Select Correct Variant')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('foodLog.multipleMatches', 'Multiple matches found. Pick the closest one.')}</p>
              </div>
              <button
                type="button"
                onClick={() => setFatSecretVariants(null)}
                className="h-9 w-9 shrink-0 flex items-center justify-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {fatSecretVariants.map((food: any, idx: number) => (
                <div
                  key={idx}
                  onClick={() => handleSelectLibraryFood(food, true)}
                  className="px-4 py-3 min-h-[42px] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors flex items-center gap-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 block truncate">{food.name}</span>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="text-[11px] font-medium text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-500/10 px-2 py-0.5 rounded-full">{food.calories} kcal</span>
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-full">C: {food.carbs}g</span>
                      <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 rounded-full">P: {food.protein}g</span>
                      <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded-full">F: {food.fat}g</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">per 100{food.servingUnit}</span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* FOOD LOG CUSTOM DATE RANGE MODAL */}
      {showFoodRangeModal && (
        <div className={overlayCls}>
          <div className={`${sheetCls} sm:max-w-sm p-4 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200`}>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="h-9 w-9 shrink-0 bg-blue-50 dark:bg-blue-500/10 rounded-xl text-primary dark:text-blue-400 flex items-center justify-center">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('foodLog.filterHistoryRange', 'Filter Meal History Range')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('foodLog.selectDatesHistory', 'Select start and end dates to view past logged meals.')}</p>
              </div>
            </div>

            <div className="space-y-4 my-5">
              <div>
                <label className={labelCls}>
                  Start date (from)
                </label>
                <input
                  type="date"
                  value={foodRangeStart || localDateStrDaysAgo(13)}
                  onChange={(e) => setFoodRangeStart(e.target.value)}
                  className={pickerCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  End date (to)
                </label>
                <input
                  type="date"
                  value={foodRangeEnd || toLocalDateStr()}
                  onChange={(e) => setFoodRangeEnd(e.target.value)}
                  className={pickerCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowFoodRangeModal(false)}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!foodRangeStart) setFoodRangeStart(localDateStrDaysAgo(13));
                  if (!foodRangeEnd) setFoodRangeEnd(toLocalDateStr());
                  setIsCustomRange(true);
                  setShowFoodRangeModal(false);
                }}
                className={primaryBtnCls}
              >
                Apply Filter
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
