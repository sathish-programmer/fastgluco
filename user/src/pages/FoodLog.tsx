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
  Scale,
  Flame,
  ShoppingBag,
  Activity,
  Wheat,
  Calendar,
  Pencil,
  X,
  Coffee,
  Apple,
  Soup,
  Utensils,
  Cookie,
  Sparkles,
  Camera,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Minus
} from 'lucide-react';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { motion } from 'framer-motion';
import { apiFetch } from '../utils/apiFetch';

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
  const { token, apiUrl, branding } = useAuth();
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
        return 'bg-sky-50 border-sky-100';
      case 'Fruits':
      case 'Vegetables':
        return 'bg-emerald-50 border-emerald-100';
      case 'Snacks':
      case 'Sweets':
        return 'bg-amber-50 border-amber-100';
      case 'Non-Veg':
        return 'bg-rose-50 border-rose-100';
      default:
        return 'bg-primary/5 border-primary/10';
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

    const res = await SyncService.logMeal(payload, token, apiUrl);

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
      showToast('Error occurred while logging meal.', 'error');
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

      const loggedResults = await Promise.all(logPromises);
      const activeLogs = loggedResults.filter(Boolean);

      if (activeLogs.length > 0) {
        showToast('All checked food items logged successfully!', 'success');
        setIsScannerOpen(false);
        fetchLogs();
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

  return (
    <>
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pb-24 pt-4 px-4 max-w-5xl mx-auto bg-slate-50/70 dark:bg-slate-950/70 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
      >
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="mb-6 flex items-center justify-between"
        >
          <div>
            <h2 className="text-xl font-bold text-slate-850 dark:text-slate-100">{t('foodLog.dietLog', 'Diet Log')}</h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold mt-1">
              {t('foodLog.identifySpikes', 'Identify meal items causing glucose spikes')}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 p-2 rounded-2xl shadow-sm text-primary">
            <Activity className="h-5 w-5" />
          </div>
        </motion.div>

        {message && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-bold rounded-2xl shadow-sm animate-in fade-in duration-200">
            {message}
          </div>
        )}

        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          type="button"
          onClick={() => onNavigateToTab?.('Recommended Foods')}
          className="w-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800/50 p-4 rounded-3xl mb-6 flex items-center justify-between text-left transition-colors hover:bg-emerald-100/50 dark:hover:bg-emerald-900/50"
        >
          <div>
            <div className="inline-flex items-center space-x-1 px-2 py-0.5 bg-emerald-100 dark:bg-emerald-800/80 text-emerald-700 dark:text-emerald-200 rounded-full text-[10px] uppercase tracking-wider font-extrabold mb-1">
              <ShieldCheck className="h-3 w-3" />
              <span>{t('foodLog.doctorRecommended', 'Doctor Recommended')}</span>
            </div>
            <h4 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-100">{t('foodLog.recommendedFoods', 'Recommended Foods')}</h4>
            <p className="text-[10px] text-emerald-700 dark:text-emerald-300/70 font-medium mt-0.5 leading-tight pr-4">
              {t('foodLog.recommendedFoodsDesc', 'View genuine food products recommended by doctors for better glucose management.')}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-sm text-emerald-600 dark:text-emerald-400 shrink-0">
            <Utensils className="h-5 w-5" />
          </div>
        </motion.button>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="flex gap-3 mb-6"
        >
          <button
            type="button"
            onClick={handleOpenScanner}
            className="flex-1 bg-gradient-to-r from-indigo-600 via-indigo-500 to-primary dark:from-indigo-900 dark:via-indigo-800 dark:to-primary-dark p-4 rounded-3xl text-white shadow-soft hover:shadow-md relative overflow-hidden flex items-center justify-between group transition-all"
          >
            <div className="absolute -right-4 -bottom-4 opacity-10 pointer-events-none">
              <Sparkles className="h-24 w-24" />
            </div>
            <div className="max-w-[70%] text-left">
              <h4 className="text-sm font-extrabold tracking-tight">{t('foodScannerTitle')}</h4>
              <p className="text-[10px] text-indigo-100 font-semibold mt-0.5 leading-tight">
                {t('snapPictureMacros', 'Snap a picture of your food to auto-estimate calories & macros!')}
              </p>
            </div>
            <div className="shrink-0 bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] px-3.5 py-2.5 rounded-2xl shadow-soft transition-all">
              {t('common.scan', 'Scan')}
            </div>
          </button>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.4 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-[0_12px_24px_rgba(0,0,0,0.02)] rounded-3xl p-5 mb-6"
        >
          <form onSubmit={handleLogSubmit} className="space-y-4">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">{t('foodLog.logAMeal', 'Log a Meal')}</h3>
            <div className="flex space-x-1.5 p-1 bg-slate-100/80 dark:bg-slate-950/80 rounded-2xl mb-4 border border-slate-200/20 dark:border-slate-800/50">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('search');
                  setSelectedLibraryFood(null);
                  setQuantity('100');
                  setUnit('g');
                  setCustomName('');
                }}
                className={`flex-1 py-2 text-center text-xs font-bold rounded-xl transition-all ${activeTab === 'search' ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-soft' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
              >
                🔍 {t('common.search')}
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
                className={`flex-1 py-2 text-center text-xs font-bold rounded-xl transition-all ${activeTab === 'manual' ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-soft' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
              >
                ✍️ {t('foodLog.manualEntry')}
              </button>
            </div>

            {activeTab === 'search' && (
              <div className="space-y-4">
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Search className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchLibraryPlaceholder')}
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-sm font-semibold bg-slate-50/30 dark:bg-slate-800/60 dark:text-slate-100 dark:placeholder-slate-500 transition-all"
                  />

                  {libraryFoods.length > 0 && (
                    <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-[0_12px_30px_rgba(0,0,0,0.08)] max-h-56 overflow-y-auto z-10 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                      {libraryFoods.map((food) => (
                        <div
                          key={food._id}
                          onClick={() => handleSelectLibraryFood(food, false)}
                          className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between items-center text-sm transition-all"
                        >
                          <span className="font-bold text-slate-700 dark:text-slate-200">{food.name}</span>
                          <span className="text-[10px] font-extrabold text-slate-400 bg-slate-100/80 dark:bg-slate-800 px-2 py-1 rounded-lg flex items-center gap-1.5">
                            {food.category}
                            <span className="text-[9px] bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-1 py-0.5 rounded font-black text-primary">
                              {food.calories} kcal / {food.servingSize}{food.servingUnit}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {libraryFoods.length === 0 && (isFatSecretSearching || fatSecretResults.length > 0) && (
                    <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-900/30 rounded-3xl shadow-[0_12px_30px_rgba(0,0,0,0.08)] max-h-64 overflow-y-auto z-10 overflow-hidden">
                      <div className="px-3 pt-2.5 pb-1 flex items-center gap-1.5">
                        <span className="text-[9px] font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 px-2 py-0.5 rounded-full uppercase tracking-wider">🌐 FatSecret</span>
                        <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold">Not in local DB — showing verified external results</span>
                      </div>
                      {isFatSecretSearching && (
                        <div className="px-3 py-3 flex items-center gap-2 text-xs text-slate-400 font-semibold">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {t('foodLog.searchingFatSecret', 'Searching FatSecret...')}
                        </div>
                      )}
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
                          className="p-3 hover:bg-blue-50/50 dark:hover:bg-slate-850 cursor-pointer flex justify-between items-center text-sm transition-all border-t border-slate-100 dark:border-slate-800 first:border-0"
                        >
                          <span className="font-bold text-slate-700 dark:text-slate-200">{food.name}</span>
                          <span className="text-[10px] font-extrabold text-blue-500 bg-blue-50 dark:bg-blue-950/30 px-2 py-1 rounded-lg flex items-center gap-1.5">
                            {food.calories} kcal / 100{food.servingUnit}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedLibraryFood ? (
                  <div className="space-y-3.5 bg-slate-50/30 dark:bg-slate-800/30 p-4 rounded-2xl border border-slate-100/70 dark:border-slate-700/50">
                    <div className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-150 dark:border-slate-700 rounded-xl">
                      <div>
                        <span className={`text-[9px] font-bold uppercase tracking-wider block ${isExternalFood ? 'text-blue-600 dark:text-blue-400' : 'text-primary'}`}>
                          {isExternalFood ? '🌐 FatSecret Verified' : 'Local Database'}
                        </span>
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{selectedLibraryFood.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearSelected}
                        className="text-xs font-bold text-rose-500 hover:text-rose-600 transition-all bg-white dark:bg-slate-900 shadow-sm px-2.5 py-1 rounded-lg border border-rose-100 dark:border-rose-900/30 cursor-pointer"
                      >
                        {t('common.clear', 'Clear')}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.dateOfMeal', 'Date of Meal')}</label>
                        <input
                          type="date"
                          required
                          value={logDate}
                          onChange={(e) => setLogDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.timeOfMeal', 'Time of Meal')}</label>
                        <input
                          type="time"
                          required
                          value={logTime}
                          onChange={(e) => setLogTime(e.target.value)}
                          className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.mealPeriod', 'Meal Period')}</label>
                        <select
                          value={mealType}
                          onChange={(e: any) => setMealType(e.target.value)}
                          className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
                        >
                          <option value="Breakfast">{t('mealBreakfast')}</option>
                          <option value="Lunch">{t('mealLunch')}</option>
                          <option value="Dinner">{t('mealDinner')}</option>
                          <option value="Snack">{t('mealSnack')}</option>
                        </select>
                      </div>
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
                        <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('foodLog.selectPortionSize', 'Select Portion Size')}</span>
                          <div className="grid grid-cols-4 gap-2">
                            {options.map((type) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => handlePortionChange(type)}
                                className={`py-2 text-xs font-bold rounded-xl border transition-all ${portionType === type
                                  ? 'bg-primary/10 border-primary text-primary'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                  }`}
                              >
                                {type === 'custom' ? 'Custom' : `${type}${suffix}`}
                              </button>
                            ))}
                          </div>

                          {portionType === 'custom' && (
                            <div className="animate-in fade-in duration-200">
                              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">{label}</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  min="1"
                                  value={customGrams}
                                  onChange={(e) => handlePortionChange('custom', parseInt(e.target.value) || 1)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary/20"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-slate-400">{suffixLabel}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary/95 text-white font-bold py-3 px-4 rounded-2xl shadow-soft flex items-center justify-center space-x-2 transition-all"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{t('logMealBtn')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8 border border-dashed border-slate-200 dark:border-slate-700 rounded-3xl bg-transparent dark:bg-transparent">
                    <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 block">{t('foodLog.searchFoodPrompt', 'Search and select a food template from the library above to get started...')}</span>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'manual' && (
              <div className="space-y-3.5 bg-slate-50/30 dark:bg-slate-800/30 p-4 rounded-2xl border border-slate-100/70 dark:border-slate-700/50">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.mealName', 'Meal Name')}</label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={t('riceDalPlaceholder')}
                    className="w-full px-3.5 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-sm font-semibold bg-white dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.dateOfMeal', 'Date of Meal')}</label>
                    <input
                      type="date"
                      required
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.timeOfMeal', 'Time of Meal')}</label>
                    <input
                      type="time"
                      required
                      value={logTime}
                      onChange={(e) => setLogTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.mealPeriod', 'Meal Period')}</label>
                    <select
                      value={mealType}
                      onChange={(e: any) => setMealType(e.target.value)}
                      className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
                    >
                      <option value="Breakfast">{t('mealBreakfast')}</option>
                      <option value="Lunch">{t('mealLunch')}</option>
                      <option value="Dinner">{t('mealDinner')}</option>
                      <option value="Snack">{t('mealSnack')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.foodCategory', 'Food Category')}</label>
                    <select
                      value={category}
                      onChange={(e: any) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 cursor-pointer"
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

                <div className="pt-3 border-t border-slate-200/60 dark:border-slate-700/60">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">{t('foodLog.nutritionalBreakdown', 'Nutritional Breakdown')}</span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    <div className="p-2 rounded-xl text-center border bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 focus-within:border-primary/40">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.calories', 'Calories')}</span>
                      <input
                        type="number"
                        value={calories}
                        onChange={(e) => setCalories(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-bold text-slate-700 text-xs mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="p-2 rounded-xl text-center border bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 focus-within:border-primary/40">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.carbs', 'Carbs')}</span>
                      <input
                        type="number"
                        value={carbs}
                        onChange={(e) => setCarbs(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-bold text-slate-700 text-xs mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="p-2 rounded-xl text-center border bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 focus-within:border-primary/40">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.protein', 'Protein')}</span>
                      <input
                        type="number"
                        value={protein}
                        onChange={(e) => setProtein(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-bold text-slate-700 text-xs mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="p-2 rounded-xl text-center border bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 focus-within:border-primary/40">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.fat', 'Fat')}</span>
                      <input
                        type="number"
                        value={fat}
                        onChange={(e) => setFat(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-bold text-slate-700 text-xs mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                    <div className="p-2 rounded-xl text-center border bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 focus-within:border-primary/40">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.fiber', 'Fiber')}</span>
                      <input
                        type="number"
                        value={fiber}
                        onChange={(e) => setFiber(parseFloat(e.target.value) || 0)}
                        className="w-full text-center font-bold text-slate-700 text-xs mt-0.5 bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.servingQty', 'Serving Qty')}</label>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-sm font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.unit', 'Unit')}</label>
                    <input
                      type="text"
                      required
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full px-3 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary text-sm font-semibold bg-white dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/95 text-white font-bold py-3 px-4 rounded-2xl shadow-soft flex items-center justify-center space-x-2 transition-all hover:shadow-md active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('logMealBtn')}</span>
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
          <div className="mb-4 mt-8">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">{t('foodLog.mealLogHistory', 'Meal Log History')}</h3>
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl px-2.5 py-1.5 shadow-sm">
                <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <input
                  type="date"
                  value={selectedViewDate}
                  onChange={(e) => setSelectedViewDate(e.target.value)}
                  className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-transparent focus:outline-none border-none cursor-pointer"
                />
              </div>
            </div>
            {/* Quick filters */}
            <div className="flex gap-2 flex-wrap">
              {(() => {
                const todayStr = getTodayLocalDateStr();
                const yesterdayObj = new Date(); yesterdayObj.setDate(yesterdayObj.getDate() - 1);
                const yesterdayStr = yesterdayObj.toISOString().split('T')[0];
                const weekAgoObj = new Date(); weekAgoObj.setDate(weekAgoObj.getDate() - 7);
                const weekAgoStr = weekAgoObj.toISOString().split('T')[0];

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
                      className={`px-3.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all duration-200 active:scale-95 flex items-center gap-1 ${
                        isActive
                          ? 'bg-primary dark:bg-blue-600 text-white border-primary dark:border-blue-500 shadow-md shadow-primary/20 dark:shadow-blue-900/40'
                          : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-primary/50 hover:text-primary dark:hover:text-slate-200'
                      }`}
                    >
                      {custom && <Calendar className="h-3 w-3 inline" />}
                      <span>{label}</span>
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </motion.div>

          {logs.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-[0_12px_24px_rgba(0,0,0,0.02)] rounded-3xl p-4 mb-4">
              <h4 className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider mb-3">{t('foodLog.dailyNutrientsSummary', 'Daily Nutrients Summary')}</h4>
              <div className="grid grid-cols-5 gap-2 text-center">
                <div className="bg-slate-50/50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-100/60 dark:border-slate-700/60">
                  <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.calories', 'Calories')}</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-0.5">{totalCalories}</span>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-100/60 dark:border-slate-700/60">
                  <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.carbs', 'Carbs')}</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-0.5">{totalCarbs}g</span>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-100/60 dark:border-slate-700/60">
                  <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.protein', 'Protein')}</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-0.5">{totalProtein}g</span>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-100/60 dark:border-slate-700/60">
                  <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.fat', 'Fat')}</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-0.5">{totalFat}g</span>
                </div>
                <div className="bg-slate-50/50 dark:bg-slate-800/50 p-1.5 rounded-xl border border-slate-100/60 dark:border-slate-700/60">
                  <span className="text-[8px] font-bold text-slate-400 block uppercase">{t('foodLog.fiber', 'Fiber')}</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-0.5">{totalFiber}g</span>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3.5">
            {logs.length === 0 ? (
              <div className="text-center p-8 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl text-xs font-semibold text-slate-400 shadow-[0_12px_24px_rgba(0,0,0,0.02)]">
                {t('food.noFoodsLoggedForDate', { date: new Date(selectedViewDate + 'T12:00:00').toLocaleDateString(activeLocale, { dateStyle: 'medium' }), defaultValue: `No foods logged for ${new Date(selectedViewDate + 'T12:00:00').toLocaleDateString(activeLocale, { dateStyle: 'medium' })}.` })}
              </div>
            ) : (
              logs.map((log) => (
                <div
                  key={log._id}
                  className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_12px_24px_rgba(0,0,0,0.02)] flex items-center justify-between transition-all hover:shadow-md"
                >
                  <div className="flex items-center space-x-3.5 max-w-[82%]">
                    {log.imageUrl ? (
                      <div className="w-12 h-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800">
                        <img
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
                      <div className={`p-3 border rounded-2xl shrink-0 ${getCategoryIconContainerClass(log.category)}`}>
                        {getCategoryIcon(log.category)}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight leading-tight">{log.name}</h4>
                        <span className="text-[9px] text-slate-500 dark:text-slate-300 font-extrabold bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                          {new Date(log.loggedAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} • {new Date(log.loggedAt).toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mt-0.5">
                        {log.mealType} • {log.quantity} {log.unit}
                      </span>
                      <div className="flex items-center space-x-2 mt-2 flex-wrap gap-y-1">
                        <span className="inline-flex items-center text-[10px] text-orange-600 dark:text-orange-400 font-bold bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2 py-0.5 rounded-full">
                          <Flame className="h-2.5 w-2.5 mr-0.5 fill-orange-100" />
                          {Math.round(log.calories * log.quantity)} kcal
                        </span>
                        <span className="inline-flex items-center text-[10px] text-blue-600 dark:text-blue-400 font-bold bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2 py-0.5 rounded-full">
                          <Scale className="h-2.5 w-2.5 mr-0.5" />
                          {Math.round(log.carbs * log.quantity)}g carbs
                        </span>
                        <span className="inline-flex items-center text-[10px] text-indigo-600 dark:text-indigo-400 font-bold bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2 py-0.5 rounded-full">
                          <ShoppingBag className="h-2.5 w-2.5 mr-0.5" />
                          {Math.round(log.protein * log.quantity)}g pro
                        </span>
                        {log.fiber > 0 && (
                          <span className="inline-flex items-center text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2 py-0.5 rounded-full">
                            <Wheat className="h-2.5 w-2.5 mr-0.5" />
                            {Math.round(log.fiber * log.quantity)}g fib
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      onClick={() => handleOpenEditModal(log)}
                      className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-400 hover:text-primary rounded-xl transition-all"
                      title={t('editLogTitle')}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteLog(log._id)}
                      className="p-2 hover:bg-rose-50 dark:hover:bg-rose-900/20 text-slate-400 hover:text-rose-600 rounded-xl transition-all"
                      title={t('deleteLogTitle')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {isEditModalOpen && editingLog && (
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden transform transition-all animate-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                    <Pencil className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-tight">{t('foodLog.editFoodLog', 'Edit Food Log')}</h3>
                    <p className="text-[11px] text-slate-450 dark:text-slate-400 font-medium">{t('foodLog.modifyMealDetails', 'Modify meal entry details')}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setIsEditModalOpen(false); setEditingLog(null); }}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                {/* Full Uncropped Meal Photo Preview */}
                {editingLog.imageUrl && (
                  <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/80 bg-slate-950/5 dark:bg-slate-950/60 shadow-inner group">
                    {/* Blurred dynamic backdrop to gracefully fill aspect ratio letterbox */}
                    <div
                      className="absolute inset-0 bg-cover bg-center filter blur-xl opacity-35 scale-110 pointer-events-none"
                      style={{
                        backgroundImage: `url(${editingLog.imageUrl.startsWith('http') ? editingLog.imageUrl : `${apiUrl.replace(/\/api\/?$/, '')}${editingLog.imageUrl}`})`
                      }}
                    />
                    <div className="relative w-full flex items-center justify-center p-2 min-h-[160px] max-h-[280px]">
                      <img
                        src={editingLog.imageUrl.startsWith('http') ? editingLog.imageUrl : `${apiUrl.replace(/\/api\/?$/, '')}${editingLog.imageUrl}`}
                        alt={editingLog.name}
                        className="max-h-[260px] w-auto max-w-full rounded-xl object-contain shadow-md transition-transform duration-300 group-hover:scale-[1.01]"
                      />
                    </div>
                    <div className="absolute top-3 left-3 px-3 py-1 bg-slate-900/75 backdrop-blur-md rounded-full text-[10px] font-bold text-white flex items-center gap-1.5 shadow-sm border border-white/10">
                      <Camera className="w-3.5 h-3.5 text-primary-light" />
                      <span>{t('foodLog.scannedMealPhoto', 'Scanned Meal Photo')}</span>
                    </div>
                  </div>
                )}

                {/* Meal Name */}
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">{t('foodLog.mealName', 'Meal Name')}</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-sm font-bold text-slate-800 dark:text-white bg-slate-50/60 dark:bg-slate-800/40 transition-all"
                  />
                </div>

                {/* Modern Segmented Meal Period Selector */}
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">{t('foodLog.mealPeriod', 'Meal Period')}</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { key: 'Breakfast', label: t('mealBreakfast', 'Breakfast'), icon: '🌅' },
                      { key: 'Lunch', label: t('mealLunch', 'Lunch'), icon: '☀️' },
                      { key: 'Dinner', label: t('mealDinner', 'Dinner'), icon: '🌙' },
                      { key: 'Snack', label: t('mealSnack', 'Snack'), icon: '🍿' },
                    ].map((p) => {
                      const isActive = editMealType === p.key;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => setEditMealType(p.key as any)}
                          className={`py-2 px-1 rounded-2xl text-xs font-bold transition-all flex flex-col items-center gap-0.5 border ${
                            isActive
                              ? 'bg-primary text-white border-primary shadow-soft shadow-primary/20 scale-[1.02]'
                              : 'bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750'
                          }`}
                        >
                          <span className="text-sm">{p.icon}</span>
                          <span className="text-[10px] leading-tight">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date & Time of Meal */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.dateOfMeal', 'Date of Meal')}</label>
                    <input
                      type="date"
                      required
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.timeOfMeal', 'Time of Meal')}</label>
                    <input
                      type="time"
                      required
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Serving Quantity with Stepper & Food Category */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
                      {t('foodLog.servingQty', 'Serving Qty')} ({editUnit || 'serving'})
                    </label>
                    <div className="flex items-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(editQuantity as any) || 1;
                          if (cur > 0.5) handleEditQuantityChange((cur - (cur <= 1 ? 0.25 : 1)).toFixed(cur <= 1 ? 2 : 0));
                        }}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-slate-700 hover:bg-slate-100 text-slate-600 dark:text-slate-200 font-bold flex items-center justify-center transition-all shadow-xs"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        step="any"
                        min="0.1"
                        required
                        value={editQuantity}
                        onChange={(e) => handleEditQuantityChange(e.target.value)}
                        className="flex-1 text-center text-sm font-black text-slate-800 dark:text-white bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(editQuantity as any) || 1;
                          handleEditQuantityChange((cur + (cur < 1 ? 0.25 : 1)).toFixed(cur < 1 ? 2 : 0));
                        }}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-slate-700 hover:bg-slate-100 text-slate-600 dark:text-slate-200 font-bold flex items-center justify-center transition-all shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">{t('foodLog.foodCategory', 'Food Category')}</label>
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer h-[42px]"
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

                {/* Modern Vibrant Nutrition Cards */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                      {t('food.nutritionalValuesTotal', 'Total Nutritional Values')}
                    </span>
                    <span className="text-[10px] font-bold text-primary">
                      {editQuantity} {editUnit || 'serving'}
                    </span>
                  </div>

                  {/* Main Calorie Banner Card */}
                  <div className="mb-2.5 p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-red-500/10 border border-amber-200/60 dark:border-amber-700/40 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                        <Flame className="w-4 h-4 fill-amber-500" />
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-400 tracking-wider block">Total Energy</span>
                        <span className="text-base font-black text-slate-800 dark:text-white leading-tight">
                          {Math.round(editCalories)} <span className="text-xs font-bold text-slate-500">kcal</span>
                        </span>
                      </div>
                    </div>
                    <div className="w-24">
                      <input
                        type="number"
                        value={editCalories}
                        onChange={(e) => handleEditCaloriesChange(parseFloat(e.target.value) || 0)}
                        className="w-full text-right px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-700/60 text-xs font-black text-amber-700 dark:text-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-xs"
                      />
                    </div>
                  </div>

                  {/* 4 Macro Cards: Carbs, Protein, Fat, Fiber */}
                  <div className="grid grid-cols-4 gap-2">
                    {/* Carbs */}
                    <div className="p-2.5 rounded-2xl bg-blue-50/60 dark:bg-blue-900/15 border border-blue-100 dark:border-blue-800/40 text-center">
                      <div className="flex items-center justify-center gap-1 text-blue-600 dark:text-blue-400 mb-1">
                        <Scale className="w-3 h-3" />
                        <span className="text-[9px] font-black uppercase tracking-wider">{t('foodLog.carbs', 'Carbs')}</span>
                      </div>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editCarbs}
                          onChange={(e) => handleEditCarbsChange(parseFloat(e.target.value) || 0)}
                          className="w-12 text-center text-xs font-black text-blue-700 dark:text-blue-300 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[10px] font-bold text-blue-500/80">g</span>
                      </div>
                    </div>

                    {/* Protein */}
                    <div className="p-2.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-900/15 border border-indigo-100 dark:border-indigo-800/40 text-center">
                      <div className="flex items-center justify-center gap-1 text-indigo-600 dark:text-indigo-400 mb-1">
                        <ShoppingBag className="w-3 h-3" />
                        <span className="text-[9px] font-black uppercase tracking-wider">{t('foodLog.protein', 'Protein')}</span>
                      </div>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editProtein}
                          onChange={(e) => handleEditProteinChange(parseFloat(e.target.value) || 0)}
                          className="w-12 text-center text-xs font-black text-indigo-700 dark:text-indigo-300 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[10px] font-bold text-indigo-500/80">g</span>
                      </div>
                    </div>

                    {/* Fat */}
                    <div className="p-2.5 rounded-2xl bg-rose-50/60 dark:bg-rose-900/15 border border-rose-100 dark:border-rose-800/40 text-center">
                      <div className="flex items-center justify-center gap-1 text-rose-600 dark:text-rose-400 mb-1">
                        <Activity className="w-3 h-3" />
                        <span className="text-[9px] font-black uppercase tracking-wider">{t('foodLog.fat', 'Fat')}</span>
                      </div>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editFat}
                          onChange={(e) => handleEditFatChange(parseFloat(e.target.value) || 0)}
                          className="w-12 text-center text-xs font-black text-rose-700 dark:text-rose-300 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[10px] font-bold text-rose-500/80">g</span>
                      </div>
                    </div>

                    {/* Fiber */}
                    <div className="p-2.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-900/15 border border-emerald-100 dark:border-emerald-800/40 text-center">
                      <div className="flex items-center justify-center gap-1 text-emerald-600 dark:text-emerald-400 mb-1">
                        <Wheat className="w-3 h-3" />
                        <span className="text-[9px] font-black uppercase tracking-wider">{t('foodLog.fiber', 'Fiber')}</span>
                      </div>
                      <div className="flex items-center justify-center">
                        <input
                          type="number"
                          value={editFiber}
                          onChange={(e) => handleEditFiberChange(parseFloat(e.target.value) || 0)}
                          className="w-12 text-center text-xs font-black text-emerald-700 dark:text-emerald-300 bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-800 rounded py-0.5"
                        />
                        <span className="text-[10px] font-bold text-emerald-500/80">g</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-3 pt-3">
                  <button
                    type="button"
                    onClick={() => { setIsEditModalOpen(false); setEditingLog(null); }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 font-bold py-3 px-4 rounded-2xl text-xs transition-all shadow-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-primary to-primary-dark hover:brightness-105 active:scale-[0.98] text-white font-black py-3 px-4 rounded-2xl text-xs shadow-soft shadow-primary/25 transition-all"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isUpgradeModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6 text-center text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/20 blur-2xl"></div>
                <Sparkles className="h-10 w-10 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-900 mb-2">{isIOSAppStoreBlocked ? 'Feature Unavailable' : 'Premium Food Scanner Locked'}</h3>
                <p className="text-xs text-white/90 font-medium leading-relaxed max-w-[250px] mx-auto">
                  {isIOSAppStoreBlocked 
                    ? 'This feature is currently unavailable on iOS.' 
                    : 'Food Scanner is exclusive to our Premium Plan subscribers. Upgrade to get instant macro estimates and calorie counts from meal photos.'}
                </p>
              </div>
              <div className="p-5 space-y-3">
                {!isIOSAppStoreBlocked && (
                  <button
                    onClick={() => {
                      setIsUpgradeModalOpen(false);
                      if (onNavigateToTab) onNavigateToTab('profile');
                    }}
                    className="w-full bg-slate-900 hover:bg-black text-white text-sm font-extrabold py-3.5 rounded-2xl transition-all shadow-md"
                  >
                    View Upgrade Options
                  </button>
                )}
                <button
                  onClick={() => setIsUpgradeModalOpen(false)}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-bold py-3.5 rounded-2xl transition-all"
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
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-start p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 rounded-3xl p-5 max-w-md w-full border border-slate-100 dark:border-slate-800 shadow-2xl relative my-8"
            >
              <button
                type="button"
                onClick={() => setIsScannerOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>

              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center space-x-1.5 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
                <Sparkles className="h-4 w-4 text-indigo-500 fill-indigo-500 animate-pulse" />
                <span>{t('foodLog.foodScanner', 'Food Scanner')}</span>
              </h3>

              {!scanPreviewUrl ? (
                 <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center bg-slate-50/50 dark:bg-slate-800/40 space-y-4">
                   <input
                     type="file"
                     id="scanner-image-input"
                     accept="image/*"
                     onChange={handleScanFileChange}
                     className="hidden"
                     disabled={!hasAiConsent}
                   />
                   <div className="flex flex-col items-center">
                     <div className="h-12 w-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-3 border border-indigo-100 dark:border-indigo-800/50">
                       <Camera className="h-5 w-5" />
                     </div>
                     <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-4">{t('foodLog.mealScanningOptions', 'Meal Scanning Options')}</span>
                     
                     <div className="flex gap-3 w-full max-w-xs">
                       <button
                         type="button"
                         onClick={() => {
                           if (!hasAiConsent) {
                             showToast('Please check the AI consent box to continue.', 'error');
                             return;
                           }
                           handleCaptureFoodPhoto();
                         }}
                         className={`flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 ${!hasAiConsent ? 'opacity-50 cursor-not-allowed' : ''}`}
                       >
                         <Camera className="h-3.5 w-3.5" /> Take Photo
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
                         className={`flex-1 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 ${!hasAiConsent ? 'opacity-50 cursor-not-allowed' : ''}`}
                       >
                         Upload Image
                       </button>
                     </div>
                   </div>
                  
                  <div className="mt-6 bg-slate-100 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left flex items-start space-x-3">
                    <input 
                      type="checkbox" 
                      id="ai-consent"
                      checked={hasAiConsent}
                      onChange={(e) => setHasAiConsent(e.target.checked)}
                      className="mt-1 h-4 w-4 text-primary border-slate-300 dark:border-slate-600 rounded focus:ring-primary"
                    />
                    <label htmlFor="ai-consent" className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed cursor-pointer">
                      <strong className="text-slate-700 dark:text-slate-300">{t('foodLog.privacyConsent', 'Privacy Consent:')}</strong> I agree to securely share this meal image with a third-party AI provider (Google Gemini) solely for estimating nutritional content. Images are analyzed transiently and are never stored or used to personally identify you.
                    </label>
                  </div>
                </div>
              ) : (
                /* PREVIEW & SCANNING INTERFACE */
                <div className="space-y-4">
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/80 w-full bg-slate-950/20 dark:bg-slate-950/60 shadow-inner flex items-center justify-center min-h-[180px] max-h-[300px] group">
                    {/* Blurred dynamic backdrop to prevent clipping */}
                    <div
                      className="absolute inset-0 bg-cover bg-center filter blur-xl opacity-40 scale-110 pointer-events-none"
                      style={{ backgroundImage: `url(${scanPreviewUrl})` }}
                    />
                    <img
                      src={scanPreviewUrl}
                      alt="Preview"
                      className="relative z-10 w-auto max-w-full max-h-[300px] object-contain block rounded-xl shadow-md transition-transform duration-300 group-hover:scale-[1.01]"
                      style={{ objectPosition: `center ${Math.round((cropStartY + cropEndY) / 2 * 100)}%` }}
                    />
                    {/* Crop Mode Overlay */}
                    {showCropModal && !isScanning && (
                      <div className="absolute inset-0 flex flex-col">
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
                            <span className="text-white text-xs font-bold bg-black/40 px-2 py-1 rounded-full">{t('foodLog.cropArea', 'Crop Area')}</span>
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
                      <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_12px_rgba(37,99,235,0.8)] top-0 animate-bounce" />
                    )}
                    {isScanning && (
                      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px] flex flex-col items-center justify-center text-white">
                        <Loader2 className="h-8 w-8 animate-spin text-white mb-2" />
                        <span className="text-xs font-bold uppercase tracking-wider animate-pulse">{scanningProgress}</span>
                      </div>
                    )}
                  </div>

                  {scanError && (
                    <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-bold flex items-start space-x-2">
                      <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                      <span>{scanError}</span>
                    </div>
                  )}

                  {/* Crop Controls — shown when image is too tall */}
                  {showCropModal && !isScanning && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
                      <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        ✂️ Crop Image — Adjust the area to scan
                      </p>
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Top edge ({Math.round(cropStartY * 100)}%)</label>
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
                        <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">Bottom edge ({Math.round(cropEndY * 100)}%)</label>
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
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCropModal(false)}
                          className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition-all"
                        >
                          Skip Crop
                        </button>
                        <button
                          type="button"
                          onClick={applyCrop}
                          className="flex-1 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold shadow-soft transition-all"
                        >
                          ✂️ Apply Crop
                        </button>
                      </div>
                    </div>
                  )}

                  {!isScanning && !scanResult && (
                    <div className="flex space-x-3">
                      <button
                        type="button"
                        onClick={() => { setScanFile(null); setScanPreviewUrl(null); setShowCropModal(false); }}
                        className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                      >
                        Choose Different Photo
                      </button>
                      <button
                        type="button"
                        onClick={triggerScanImage}
                        className="flex-1 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold shadow-soft flex items-center justify-center space-x-1.5 transition-all"
                      >
                        <Sparkles className="h-4 w-4 fill-white" />
                        <span>{t('identifyEstimateBtn')}</span>
                      </button>
                    </div>
                  )}                  {scanResult && (
                    /* MODERN SCAN RESULTS CARD */
                    <div className="bg-slate-50/70 dark:bg-slate-900/60 rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 space-y-4 animate-in slide-in-from-bottom duration-250">
                      <div className="flex items-center justify-between">
                        <span className="block text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          {t('foodLog.detectedItemsInPlate', 'Detected Items in Plate')}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                          AI Verified
                        </span>
                      </div>

                      <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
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
                              className={`rounded-2xl p-4 border transition-all ${
                                itemState.enabled
                                  ? 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 shadow-sm'
                                  : 'bg-slate-100/70 dark:bg-slate-850/40 border-slate-200/60 dark:border-slate-800 opacity-60'
                              } space-y-3.5`}
                            >
                              {/* Header: Checkbox, Name, Match Badge, Calories */}
                              <div className="flex items-center justify-between gap-2">
                                <label className="flex items-center space-x-3 cursor-pointer select-none min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={itemState.enabled}
                                    onChange={(e) => {
                                      setScannedItemsState(prev => ({
                                        ...prev,
                                        [idx]: { ...itemState, enabled: e.target.checked }
                                      }));
                                    }}
                                    className="h-5 w-5 text-primary border-slate-300 rounded-lg focus:ring-primary/20 cursor-pointer"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-sm font-black text-slate-850 dark:text-white truncate">
                                        {item.foodName}
                                      </span>
                                      {item.source === 'FatSecret' && (
                                        <span className="text-[8px] font-extrabold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                          🌐 FatSecret
                                        </span>
                                      )}
                                      {item.source === 'FoodMaster' && (
                                        <span className="text-[8px] font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                          {Math.round(item.confidence || 0)}% MATCH
                                        </span>
                                      )}
                                      {item.requiresManualEntry && (
                                        <span className="text-[8px] font-extrabold bg-slate-200 text-slate-600 dark:text-slate-400 border border-slate-300 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                          {t('foodLog.notFound', 'Not Found')}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </label>

                                {itemState.enabled && !item.requiresManualEntry && (
                                  <div className="text-right shrink-0">
                                    <span className="text-xs font-black text-primary bg-primary/10 px-2.5 py-1 rounded-xl">
                                      {Math.round((item.calories || 0) * factor)} kcal
                                    </span>
                                  </div>
                                )}
                              </div>

                              {itemState.enabled && (
                                <>
                                  {item.requiresManualEntry ? (
                                    <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3 text-center border border-dashed border-slate-200 dark:border-slate-700">
                                      <span className="text-[11px] text-slate-450 dark:text-slate-400 font-semibold">
                                        {t('foodLog.nutritionDataNotFound', 'Nutrition data not found. Search this food manually.')}
                                      </span>
                                    </div>
                                  ) : (
                                    <>
                                      {/* Modern Color-coded Macro Cards */}
                                      <div className="grid grid-cols-4 gap-1.5">
                                        <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-900/60 p-2 rounded-xl text-center">
                                          <span className="text-[9px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block">
                                            {t('foodLog.carbs', 'Carbs')}
                                          </span>
                                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                                            {Math.round((item.carbs || 0) * factor)}g
                                          </span>
                                        </div>
                                        <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 p-2 rounded-xl text-center">
                                          <span className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">
                                            {t('foodLog.protein', 'Protein')}
                                          </span>
                                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                                            {Math.round((item.protein || 0) * factor)}g
                                          </span>
                                        </div>
                                        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60 p-2 rounded-xl text-center">
                                          <span className="text-[9px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
                                            {t('foodLog.fat', 'Fat')}
                                          </span>
                                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                                            {Math.round((item.fat || 0) * factor)}g
                                          </span>
                                        </div>
                                        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 p-2 rounded-xl text-center">
                                          <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                                            {t('foodLog.fiber', 'Fiber')}
                                          </span>
                                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">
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
                                          <div className="space-y-1.5 pt-1">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                                                Portion Size ({isItemCount ? (item.servingUnit || 'piece') : (isItemVolume ? 'ml' : 'g')})
                                              </span>
                                            </div>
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
                                                    className={`py-1.5 text-[10px] font-black rounded-xl border transition-all ${
                                                      isSel
                                                        ? 'bg-primary text-white border-primary shadow-xs scale-[1.02]'
                                                        : 'bg-white dark:bg-slate-700/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                    }`}
                                                  >
                                                    {type === 'custom' ? 'Custom' : `${type}${suffix}`}
                                                  </button>
                                                );
                                              })}
                                            </div>

                                            {itemState.portionType === 'custom' && (
                                              <div className="animate-in fade-in duration-200 mt-2 bg-slate-100/70 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                                                <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">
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
                                                    className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center border border-slate-200 dark:border-slate-600 shadow-xs"
                                                  >
                                                    <Minus className="w-3.5 h-3.5" />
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
                                                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-black text-center text-slate-800 dark:text-white bg-white dark:bg-slate-700 focus:outline-none focus:ring-1 focus:ring-primary"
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
                                                    className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center border border-slate-200 dark:border-slate-600 shadow-xs"
                                                  >
                                                    <Plus className="w-3.5 h-3.5" />
                                                  </button>
                                                  <span className="text-[11px] font-bold text-slate-400 min-w-[36px]">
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

                      {/* + Add Missing Item Button / Inline Input */}
                      <div className="pt-1">
                        {!showAddMissingItem ? (
                          <button
                            type="button"
                            onClick={() => setShowAddMissingItem(true)}
                            className="w-full py-2.5 px-3 border border-dashed border-primary/40 hover:border-primary bg-primary/5 hover:bg-primary/10 rounded-2xl text-xs font-bold text-primary flex items-center justify-center gap-1.5 transition-all active:scale-98"
                          >
                            <Plus className="w-4 h-4" />
                            <span>+ Add Missing Item (e.g. Sweet Potato, Sambar)</span>
                          </button>
                        ) : (
                          <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-primary/30 space-y-2.5 animate-in fade-in duration-200">
                            <span className="text-[10px] font-extrabold text-primary uppercase tracking-wider block">
                              Add Item to Meal Plate
                            </span>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Type food name (e.g. Sweet Potato, Sambar)..."
                                value={missingItemQuery}
                                onChange={(e) => setMissingItemQuery(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddMissingItem(); } }}
                                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-white bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                autoFocus
                              />
                              <button
                                type="button"
                                disabled={isSearchingMissingItem || !missingItemQuery.trim()}
                                onClick={handleAddMissingItem}
                                className="px-4 py-2 bg-primary hover:bg-primary-dark disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1"
                              >
                                {isSearchingMissingItem ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                                <span>Add</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => { setShowAddMissingItem(false); setMissingItemQuery(''); }}
                                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition-all"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Total Sum Section — Matching Modernized Macro Design */}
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
                          <div className="space-y-3 pt-1">
                            {/* Combined Energy Card */}
                            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-transparent border border-amber-500/20 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
                                  <Flame className="w-5 h-5 fill-white" />
                                </div>
                                <div>
                                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
                                    {t('foodLog.combinedEnergy', 'Combined Energy')}
                                  </span>
                                  <span className="text-xl font-black text-slate-900 dark:text-white">
                                    {Math.round(totalCal)} <span className="text-xs font-bold text-slate-400">kcal</span>
                                  </span>
                                </div>
                              </div>
                              <span className="text-[11px] font-bold text-slate-400 bg-white dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200/80 dark:border-slate-700">
                                Total Meal Plate
                              </span>
                            </div>

                            {/* Macro Grid */}
                            <div className="grid grid-cols-4 gap-2 text-center">
                              <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 p-2.5 rounded-2xl">
                                <span className="text-[9px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block">Carbs</span>
                                <span className="text-sm font-black text-slate-800 dark:text-slate-100">{Math.round(totalCarb)}g</span>
                              </div>
                              <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 p-2.5 rounded-2xl">
                                <span className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block">Protein</span>
                                <span className="text-sm font-black text-slate-800 dark:text-slate-100">{Math.round(totalProt)}g</span>
                              </div>
                              <div className="bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40 p-2.5 rounded-2xl">
                                <span className="text-[9px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">Fat</span>
                                <span className="text-sm font-black text-slate-800 dark:text-slate-100">{Math.round(totalFatVal)}g</span>
                              </div>
                              <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 p-2.5 rounded-2xl">
                                <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">Fiber</span>
                                <span className="text-sm font-black text-slate-800 dark:text-slate-100">{Math.round(totalFib)}g</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Segmented Meal Period Selector */}
                      <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                        <div>
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">
                            {t('foodLog.mealPeriod', 'Meal Period')}
                          </label>
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { key: 'Breakfast', label: t('mealBreakfast', 'Breakfast'), icon: '🌅' },
                              { key: 'Lunch', label: t('mealLunch', 'Lunch'), icon: '☀️' },
                              { key: 'Dinner', label: t('mealDinner', 'Dinner'), icon: '🌙' },
                              { key: 'Snack', label: t('mealSnack', 'Snack'), icon: '🍿' },
                            ].map((p) => {
                              const isActive = scanMealType === p.key;
                              return (
                                <button
                                  key={p.key}
                                  type="button"
                                  onClick={() => setScanMealType(p.key as any)}
                                  className={`py-2 px-1 rounded-2xl text-xs font-bold transition-all flex flex-col items-center gap-0.5 border ${
                                    isActive
                                      ? 'bg-primary text-white border-primary shadow-soft shadow-primary/20 scale-[1.02]'
                                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  <span className="text-sm">{p.icon}</span>
                                  <span className="text-[10px] leading-tight">{p.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Date & Time Picker with Local Timezone Support */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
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
                              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
                              {t('foodLog.timeOfMeal', 'Time of Meal')}
                            </label>
                            <input
                              type="time"
                              value={scanLoggedAt.slice(11, 16)}
                              onChange={e => setScanLoggedAt(scanLoggedAt.slice(0, 10) + 'T' + e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex space-x-3 pt-3">
                        <button
                          type="button"
                          onClick={() => { setScanResult(null); setScanFile(null); setScanPreviewUrl(null); }}
                          className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 rounded-2xl text-xs font-bold transition-all"
                        >
                          Scan Another Photo
                        </button>
                        <button
                          type="button"
                          onClick={handleAddScannedMeal}
                          className="flex-1 py-3 bg-primary hover:bg-primary-dark text-white rounded-2xl text-xs font-bold shadow-soft flex items-center justify-center space-x-1.5 transition-all active:scale-98"
                        >
                          <Utensils className="w-4 h-4" />
                          <span>{t('logMealEntryBtn', 'Log Meal Entry')}</span>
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
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <span className="text-[9px] font-extrabold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full uppercase tracking-wider">🌐 FatSecret</span>
                <h3 className="text-sm font-bold text-slate-800 mt-1">{t('foodLog.selectCorrectVariant', 'Select Correct Variant')}</h3>
                <p className="text-[10px] text-slate-400 font-medium">{t('foodLog.multipleMatches', 'Multiple matches found. Pick the closest one.')}</p>
              </div>
              <button
                type="button"
                onClick={() => setFatSecretVariants(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {fatSecretVariants.map((food: any, idx: number) => (
                <div
                  key={idx}
                  onClick={() => handleSelectLibraryFood(food, true)}
                  className="p-4 hover:bg-blue-50/40 cursor-pointer transition-all"
                >
                  <span className="text-sm font-bold text-slate-800 block">{food.name}</span>
                  <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-orange-500">{food.calories} kcal</span>
                    <span className="text-[10px] text-slate-400 font-semibold">C: {food.carbs}g</span>
                    <span className="text-[10px] text-slate-400 font-semibold">P: {food.protein}g</span>
                    <span className="text-[10px] text-slate-400 font-semibold">F: {food.fat}g</span>
                    <span className="text-[9px] text-slate-400">per 100{food.servingUnit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* FOOD LOG CUSTOM DATE RANGE MODAL */}
      {showFoodRangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-sm border border-slate-150 dark:border-slate-800 shadow-2xl animate-scaleIn text-slate-800 dark:text-slate-100">
            <div className="flex items-center space-x-3 mb-2">
              <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100">{t('foodLog.filterHistoryRange', 'Filter Meal History Range')}</h3>
                <p className="text-xs text-slate-400 font-semibold">{t('foodLog.selectDatesHistory', 'Select start and end dates to view past logged meals.')}</p>
              </div>
            </div>

            <div className="space-y-4 my-5">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Start Date (From)
                </label>
                <input
                  type="date"
                  value={foodRangeStart || '2025-03-26'}
                  onChange={(e) => setFoodRangeStart(e.target.value)}
                  className="w-full text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  End Date (To)
                </label>
                <input
                  type="date"
                  value={foodRangeEnd || '2025-04-08'}
                  onChange={(e) => setFoodRangeEnd(e.target.value)}
                  className="w-full text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
            </div>

            <div className="flex space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowFoodRangeModal(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-extrabold py-3.5 rounded-2xl transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!foodRangeStart) setFoodRangeStart('2025-03-26');
                  if (!foodRangeEnd) setFoodRangeEnd('2025-04-08');
                  setIsCustomRange(true);
                  setShowFoodRangeModal(false);
                }}
                className="flex-1 bg-primary hover:bg-primary-dark text-white text-xs font-extrabold py-3.5 rounded-2xl transition-all shadow-md shadow-primary/20"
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
