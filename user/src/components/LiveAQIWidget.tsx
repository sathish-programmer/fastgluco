import React, { useState, useEffect, useRef } from 'react';
import { MapPin, RefreshCw, AlertTriangle, Info, Wind, Clock, TrendingUp, Search, ShieldAlert, ShoppingBag, ExternalLink, MapPinOff, Navigation } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { useLanguage } from '../context/LanguageContext';

import { getDeviceLocation } from '../utils/geolocationHelper';

interface LiveAQIWidgetProps {
  className?: string;
  compact?: boolean;
  onNavigateToShop?: (query: string) => void;
}

interface HourlyAQIPoint {
  time: string; // e.g. "09:00 PM"
  hourLabel: string; // e.g. "09 PM"
  fullTime: string;
  inAqi: number;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  ozone: number;
}

interface AQIData {
  inAqi: number;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  ozone: number;
  cityName: string;
  lat: number;
  lon: number;
  updatedAt: string;
  hourly: HourlyAQIPoint[];
  hoursBelow50: number;
  hoursBelow100: number;
  hoursBelow150: number;
  hoursAbove150: number;
}

// Convert PM2.5 (ug/m3) to official Indian Air Quality Index (CPCB Formula)
const calcIndianAQIFromPM25 = (pm25: number): number => {
  if (pm25 <= 0) return 0;
  if (pm25 <= 30) return Math.round((50 / 30) * pm25);
  if (pm25 <= 60) return Math.round(50 + (50 / 30) * (pm25 - 30));
  if (pm25 <= 90) return Math.round(100 + (100 / 30) * (pm25 - 60));
  if (pm25 <= 120) return Math.round(200 + (100 / 30) * (pm25 - 90));
  if (pm25 <= 250) return Math.round(300 + (100 / 130) * (pm25 - 120));
  return Math.round(400 + (100 / 100) * (pm25 - 250));
};

// Reverse Geocoding helper to fetch live city/locality name from GPS coordinates
const fetchCityNameFromCoords = async (lat: number, lon: number): Promise<string> => {
  try {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
    if (res.ok) {
      const data = await res.json();
      const place = data.locality || data.city || data.principalSubdivision;
      if (place) {
        const state = data.principalSubdivision && data.principalSubdivision !== place ? `, ${data.principalSubdivision}` : '';
        return `${place}${state}`;
      }
    }
  } catch (err) {
    console.warn('Reverse geocoding error:', err);
  }
  return `Live Location (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
};

export const LiveAQIWidget: React.FC<LiveAQIWidgetProps> = ({ className = '', compact = false, onNavigateToShop }) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [aqiData, setAqiData] = useState<AQIData | null>(null);
  const [searchCity, setSearchCity] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [standard, setStandard] = useState<'IN' | 'US'>('IN');

  const [isLocationGranted, setIsLocationGranted] = useState<boolean>(true);

  // Preset Indian cities
  const presetCities = [
    { name: 'Bangalore', lat: 12.9716, lon: 77.5946 },
    { name: 'Mumbai', lat: 19.0760, lon: 72.8777 },
    { name: 'New Delhi', lat: 28.6139, lon: 77.2090 },
    { name: 'Chennai', lat: 13.0827, lon: 80.2707 },
    { name: 'Hyderabad', lat: 17.3850, lon: 78.4867 },
    { name: 'Kolkata', lat: 22.5726, lon: 88.3639 }
  ];

  // Latest data / fetcher for the long-lived refresh interval (avoids the first-render closure)
  const aqiDataRef = useRef<AQIData | null>(null);
  aqiDataRef.current = aqiData;
  const fetchAQIRef = useRef<(lat: number, lon: number, label: string, isAutoReload?: boolean) => void>(() => {});

  useEffect(() => {
    detectLocationAndFetchAQI();

    // Live background auto-reload every 60 seconds
    const interval = setInterval(() => {
      const current = aqiDataRef.current;
      if (current?.lat && current?.lon) {
        fetchAQIRef.current(current.lat, current.lon, current.cityName, true);
      }
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const detectLocationAndFetchAQI = async () => {
    setLoading(true);
    setError(null);

    const loc = await getDeviceLocation();
    if (loc) {
      setIsLocationGranted(true);
      const livePlaceName = await fetchCityNameFromCoords(loc.lat, loc.lon);
      await fetchAQIByCoords(loc.lat, loc.lon, livePlaceName, false, false);
    } else {
      console.warn('Geolocation unavailable/denied, falling back to default city');
      setIsLocationGranted(false);
      await fetchAQIByCoords(12.9716, 77.5946, 'Bangalore, Karnataka', false, true);
    }
  };

  const fetchAQIByCoords = async (lat: number, lon: number, locationLabel: string, isAutoReload = false, isFallback = false) => {
    if (!isAutoReload) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const res = await fetch(
        `https air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=pm2_5,pm10,nitrogen_dioxide,ozone,us_aqi&forecast_days=1`
          .replace('https ', 'https://')
      );

      if (!res.ok) throw new Error('Failed to fetch live air quality data');

      const data = await res.json();
      const current = data.current || {};
      const hourlyRaw = data.hourly || {};

      const currentPM25 = Number((current.pm2_5 || 10).toFixed(1));
      const currentInAQI = calcIndianAQIFromPM25(currentPM25);
      const currentUsAQI = Math.round(current.us_aqi || 40);

      // Process 24-Hour Hourly Points
      const hourlyPoints: HourlyAQIPoint[] = [];
      let below50 = 0;
      let below100 = 0;
      let below150 = 0;
      let above150 = 0;

      if (hourlyRaw.time && Array.isArray(hourlyRaw.time)) {
        for (let i = 0; i < Math.min(24, hourlyRaw.time.length); i++) {
          const timeStr = hourlyRaw.time[i];
          const dateObj = new Date(timeStr);
          const timeLabel = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
          const hourLabel = dateObj.toLocaleTimeString([], { hour: '2-digit', hour12: true });

          const pm25Val = Number((hourlyRaw.pm2_5[i] || 0).toFixed(1));
          const inAqiVal = calcIndianAQIFromPM25(pm25Val);
          const usAqiVal = Math.round(hourlyRaw.us_aqi[i] || 0);

          hourlyPoints.push({
            time: timeLabel,
            hourLabel,
            fullTime: timeStr,
            inAqi: inAqiVal,
            usAqi: usAqiVal,
            pm25: pm25Val,
            pm10: Number((hourlyRaw.pm10[i] || 0).toFixed(1)),
            no2: Number((hourlyRaw.nitrogen_dioxide[i] || 0).toFixed(1)),
            ozone: Number((hourlyRaw.ozone[i] || 0).toFixed(1))
          });

          // Categorize hours based on Indian AQI
          if (inAqiVal <= 50) below50++;
          else if (inAqiVal <= 100) below100++;
          else if (inAqiVal <= 150) below150++;
          else above150++;
        }
      }

      const parsedAQIData: AQIData = {
        inAqi: currentInAQI,
        usAqi: currentUsAQI,
        pm25: currentPM25,
        pm10: Number((current.pm10 || 0).toFixed(1)),
        no2: Number((current.nitrogen_dioxide || 0).toFixed(1)),
        ozone: Number((current.ozone || 0).toFixed(1)),
        cityName: locationLabel,
        lat,
        lon,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        hourly: hourlyPoints,
        hoursBelow50: below50,
        hoursBelow100: below100,
        hoursBelow150: below150,
        hoursAbove150: above150
      };

      setAqiData(parsedAQIData);

      try {
        const aqiCategory = currentInAQI <= 50 ? 'Good (Clean)' : currentInAQI <= 100 ? 'Satisfactory / Moderate' : currentInAQI <= 200 ? 'Moderate Pollution' : currentInAQI <= 300 ? 'Poor' : 'Severe';
        localStorage.setItem('mito_live_aqi', JSON.stringify({
          inAqi: currentInAQI,
          usAqi: currentUsAQI,
          pm25: currentPM25,
          cityName: locationLabel,
          status: aqiCategory,
          isFallback: isFallback,
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }));
      } catch (e) {}
    } catch (err: any) {
      console.error('Error fetching AQI:', err);
      setError('Unable to load live AQI data. Tap refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  fetchAQIRef.current = (lat, lon, label, isAutoReload) => { fetchAQIByCoords(lat, lon, label, isAutoReload); };

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCity.trim()) return;

    setSearching(true);
    try {
      const res = await fetch(
        `https geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchCity.trim())}&count=1`
          .replace('https ', 'https://')
      );
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const result = data.results[0];
        const label = `${result.name}${result.admin1 ? ', ' + result.admin1 : ''}`;
        await fetchAQIByCoords(result.latitude, result.longitude, label);
        setSearchCity('');
      } else {
        alert(t('cityNotFound'));
      }
    } catch (err) {
      console.error('Geocoding error:', err);
    } finally {
      setSearching(false);
    }
  };

  // Indian Air Quality Categories & User-Friendly Styling
  const getIndianAQIInfo = (score: number) => {
    if (score <= 50) {
      return {
        label: 'Good',
        badgeBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
        accentBg: 'bg-emerald-500',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        tint: 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25',
        chip: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
        ringColor: 'border-emerald-500',
        gradientStart: '#10b981',
        advice: 'Minimal impact. Air quality is clean and safe for deep breathing and outdoor activity.'
      };
    }
    if (score <= 100) {
      return {
        label: 'Satisfactory',
        badgeBg: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200',
        accentBg: 'bg-emerald-600',
        textColor: 'text-emerald-700 dark:text-emerald-300',
        tint: 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25',
        chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        ringColor: 'border-emerald-600',
        gradientStart: '#059669',
        advice: 'Minor breathing discomfort to sensitive individuals. Generally safe for daily activities.'
      };
    }
    if (score <= 200) {
      return {
        label: 'Moderate',
        badgeBg: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
        accentBg: 'bg-amber-500',
        textColor: 'text-amber-600 dark:text-amber-400',
        tint: 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25',
        chip: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
        ringColor: 'border-amber-500',
        gradientStart: '#f59e0b',
        advice: 'Breathing discomfort to asthmatics or people with lung/heart disease.'
      };
    }
    if (score <= 300) {
      return {
        label: 'Poor',
        badgeBg: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
        accentBg: 'bg-orange-500',
        textColor: 'text-orange-600 dark:text-orange-400',
        tint: 'bg-orange-50/70 border-orange-200/80 dark:bg-orange-500/10 dark:border-orange-500/25',
        chip: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
        ringColor: 'border-orange-500',
        gradientStart: '#f97316',
        advice: 'Breathing discomfort to most people on prolonged exposure. Wear an N95 mask outdoors.'
      };
    }
    if (score <= 400) {
      return {
        label: 'Very Poor',
        badgeBg: 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300',
        accentBg: 'bg-rose-500',
        textColor: 'text-rose-600 dark:text-rose-400',
        tint: 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25',
        chip: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
        ringColor: 'border-rose-500',
        gradientStart: '#f43f5e',
        advice: 'Respiratory illness on prolonged exposure. Minimize outdoor exercise and run HEPA purifiers.'
      };
    }
    return {
      label: 'Severe',
      badgeBg: 'bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200',
      accentBg: 'bg-rose-700',
      textColor: 'text-rose-700 dark:text-rose-300',
      tint: 'bg-rose-50/70 border-rose-300/80 dark:bg-rose-500/15 dark:border-rose-500/35',
      chip: 'bg-rose-200 text-rose-800 dark:bg-rose-500/25 dark:text-rose-200',
      ringColor: 'border-rose-700',
      gradientStart: '#be123c',
      advice: 'Affects healthy people and seriously impacts those with existing medical conditions.'
    };
  };

  const currentScore = aqiData ? (standard === 'IN' ? aqiData.inAqi : aqiData.usAqi) : 35;
  const currentInfo = getIndianAQIInfo(currentScore);

  // Transform hourly points for Recharts
  const chartData = aqiData ? aqiData.hourly.map(p => ({
    time: p.hourLabel,
    aqi: standard === 'IN' ? p.inAqi : p.usAqi,
    pm25: p.pm25,
    pm10: p.pm10,
    no2: p.no2
  })) : [];

  const segBtnCls = (active: boolean) =>
    `h-7 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
      active ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-300 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
    }`;

  if (compact && aqiData) {
    return (
      <div className={`bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] ${className}`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-semibold text-sm text-white ${currentInfo.accentBg}`}>
            {currentScore}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{t('aqi.indianStandard', 'Indian Standard')}</span>
              <span className={`shrink-0 whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-full ${currentInfo.badgeBg}`}>
                {currentInfo.label}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary dark:text-blue-300" /> <span className="truncate">{aqiData.cityName}</span>
            </p>
          </div>
        </div>

        <button
          onClick={() => fetchAQIByCoords(aqiData.lat, aqiData.lon, aqiData.cityName)}
          aria-label={t('common.refresh', 'Refresh')}
          className="h-9 w-9 shrink-0 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 rounded-xl cursor-pointer transition-colors"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    );
  }

  return (
    <div className={`bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] relative overflow-hidden font-sans antialiased ${className}`}>
      
      {/* Top Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
            <Wind className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">{t('aqi.liveAirQuality', 'Live Air Quality')}</span>
              <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                </span>
                Live
              </span>
            </div>
            {aqiData && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{aqiData.updatedAt}</p>
            )}
          </div>
        </div>

        {/* Controls: Standard Switcher & Refresh Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl flex gap-0.5">
            <button
              onClick={() => setStandard('IN')}
              className={segBtnCls(standard === 'IN')}
            >
              India
            </button>
            <button
              onClick={() => setStandard('US')}
              className={segBtnCls(standard === 'US')}
            >
              US
            </button>
          </div>

          <button
            onClick={() => detectLocationAndFetchAQI()}
            disabled={loading || refreshing}
            aria-label={t('refreshLocationAqi')}
            className="h-9 w-9 inline-flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-primary dark:text-blue-300 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            title={t('refreshLocationAqi')}
          >
            <RefreshCw className={`h-4 w-4 ${loading || refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10 space-y-2">
          <div className="w-8 h-8 border-[3px] border-slate-200 dark:border-slate-700 border-t-primary rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('aqi.detectingLiveGps', 'Detecting live GPS location & air quality data...')}</p>
        </div>
      ) : error ? (
        <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-xl p-4 text-center space-y-2">
          <AlertTriangle className="h-6 w-6 text-rose-500 mx-auto" />
          <p className="text-[13px] font-medium text-rose-700 dark:text-rose-300">{error}</p>
          <button
            onClick={detectLocationAndFetchAQI}
            className="h-10 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            {t('aqi.retryLiveGps', 'Retry Live GPS')}
          </button>
        </div>
      ) : aqiData ? (
        <div className="space-y-4">
          
          {/* Location Access Prompt Banner if GPS is not enabled / denied */}
          {!isLocationGranted && (
            <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 flex items-center justify-center bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 rounded-xl shrink-0">
                  <MapPinOff className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-amber-900 dark:text-amber-200">
                    {t('aqi.locationAccessDisabled', 'Location Access Disabled')} • {t('aqi.showingDefault', 'Showing Default')} ({aqiData.cityName})
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300 leading-snug mt-0.5">
                    {t('aqi.enableDeviceLocationDesc', 'Enable device location to track live real-time AQI and pollution exposure for your exact area.')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={detectLocationAndFetchAQI}
                className="w-full sm:w-auto h-10 px-3.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Navigation className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('enableLiveLocation')}</span>
              </button>
            </div>
          )}

          {/* Main Hero Card */}
          <div className={`border rounded-xl p-3.5 space-y-3 ${currentInfo.tint}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 ${currentInfo.chip}`}>
                  <Wind className="h-5 w-5" />
                  <span className="text-[11px] font-medium leading-none mt-0.5">{standard}</span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-[28px] leading-none font-semibold ${currentInfo.textColor}`}>
                      {currentScore}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">AQI</span>
                    <span className={`whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-full ${currentInfo.badgeBg}`}>
                      {currentInfo.label}
                    </span>
                  </div>
                  <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 mt-1 flex items-center gap-1 min-w-0">
                    <MapPin className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span className="truncate">{aqiData.cityName}</span>
                  </p>
                </div>
              </div>

              {/* Standard Switcher (Indian CPCB vs US EPA) */}
              <div className="flex items-center bg-white/80 dark:bg-slate-900 p-0.5 rounded-xl shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setStandard('IN')}
                  className={segBtnCls(standard === 'IN')}
                >
                  India (CPCB)
                </button>
                <button
                  type="button"
                  onClick={() => setStandard('US')}
                  className={segBtnCls(standard === 'US')}
                >
                  US (EPA)
                </button>
              </div>
            </div>

            {/* Health Guidance Advice */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-3 rounded-xl flex items-start gap-2">
              <Info className="h-4 w-4 text-primary dark:text-blue-300 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong className="font-semibold">{t('healthGuidanceTitle')} </strong>{currentInfo.advice}
              </p>
            </div>
          </div>

          {/* Elevated AQI Recommendations & Personal Air Protection Suggestions */}
          {currentScore > 50 && (
            <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-sm">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{t('elevatedAirPollutionTitle')}</span>
              </div>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 leading-relaxed list-disc pl-5 marker:text-amber-500">
                <li>
                  <span><strong className="font-semibold">{t('useHepaPurifierTitle')}</strong> {t('useHepaPurifierDesc')}</span>
                </li>
                <li>
                  <span><strong className="font-semibold">{t('pocketAqiTrackerTitle')}</strong> {t('pocketAqiTrackerDesc')}</span>
                </li>
              </ul>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateToShop?.('Air Purifier')}
                  className="h-10 px-3 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ShoppingBag className="h-4 w-4 shrink-0 text-primary dark:text-blue-300" />
                  <span className="truncate">{t('buyAirPurifier')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToShop?.('Pocket AQI Tracker')}
                  className="h-10 px-3 min-w-0 bg-primary hover:bg-primary-dark text-white rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ShoppingBag className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t('buyPocketAqiTracker')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Today's 24-Hour Summary Breakdown Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                <Clock className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" /> <span className="truncate">{t('aqi.exposureHoursTitle', "Today's 24-Hour Exposure Hours")}</span>
              </h4>
              <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{t('aqi.total24Hours', 'Total 24 Hours')}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-xl p-3">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 block">{t('aqi.below50Good', 'Below 50 (Good)')}</span>
                <span className="text-2xl font-semibold text-emerald-700 dark:text-emerald-300 block leading-tight mt-1">{aqiData.hoursBelow50} <span className="text-xs font-normal">{t('common.hoursAbbr', 'hrs')}</span></span>
              </div>
              <div className="bg-lime-50/70 dark:bg-lime-500/10 border border-lime-200/80 dark:border-lime-500/25 rounded-xl p-3">
                <span className="text-xs font-medium text-lime-800 dark:text-lime-300 block">{t('aqi.satisfactory51to100', '51 - 100 (Satisfactory)')}</span>
                <span className="text-2xl font-semibold text-lime-800 dark:text-lime-300 block leading-tight mt-1">{aqiData.hoursBelow100} <span className="text-xs font-normal">{t('common.hoursAbbr', 'hrs')}</span></span>
              </div>
              <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl p-3">
                <span className="text-xs font-medium text-amber-700 dark:text-amber-300 block">{t('aqi.moderate101to150', '101 - 150 (Moderate)')}</span>
                <span className="text-2xl font-semibold text-amber-700 dark:text-amber-300 block leading-tight mt-1">{aqiData.hoursBelow150} <span className="text-xs font-normal">{t('common.hoursAbbr', 'hrs')}</span></span>
              </div>
              <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-xl p-3">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300 block">{t('aqi.above150Unhealthy', 'Above 150 (Unhealthy)')}</span>
                <span className="text-2xl font-semibold text-rose-700 dark:text-rose-300 block leading-tight mt-1">{aqiData.hoursAbove150} <span className="text-xs font-normal">{t('common.hoursAbbr', 'hrs')}</span></span>
              </div>
            </div>
          </div>

          {/* 24-Hour AQI Trend Chart */}
          <div className="border border-slate-200/70 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 min-w-0">
                <TrendingUp className="h-4 w-4 shrink-0 text-primary dark:text-blue-300" /> <span className="truncate">{t('aqi.interactiveCurve', '24-Hour Interactive AQI Curve')}</span>
              </h4>
              <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{t('aqi.hourlyTrend', 'Hourly Trend (Today)')}</span>
            </div>

            {/* Recharts Area Chart */}
            <div className="w-full h-44 pt-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis 
                    dataKey="time" 
                    tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} 
                    axisLine={false} 
                    tickLine={false} 
                    interval={3}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }} 
                    axisLine={false} 
                    tickLine={false} 
                    domain={[0, 'auto']}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                          <div className="bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100 text-xs p-2 rounded-xl shadow-[0_6px_20px_-8px_rgba(15,23,42,0.25)] border border-slate-200 dark:border-slate-700 space-y-0.5">
                            <p className="font-semibold">{d.time}</p>
                            <p className="font-semibold text-primary dark:text-blue-300">AQI: {d.aqi}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">PM2.5: {d.pm25} µg/m³ • PM10: {d.pm10}</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <ReferenceLine y={50} stroke="#10b981" strokeDasharray="3 3" />
                  <ReferenceLine y={100} stroke="#f59e0b" strokeDasharray="3 3" />
                  <Area 
                    type="monotone" 
                    dataKey="aqi" 
                    stroke={currentInfo.gradientStart} 
                    strokeWidth={2}
                    fillOpacity={0.12} 
                    fill={currentInfo.gradientStart} 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Threshold Legend */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
              <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> 0-50 {t('aqi.good', 'Good')}</span>
              <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded-full bg-lime-500"></span> 51-100 {t('aqi.satisfactoryLegend', 'Satisfactory')}</span>
              <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded-full bg-amber-500"></span> 101-200 {t('aqi.moderateLegend', 'Moderate')}</span>
              <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded-full bg-rose-500"></span> 200+ {t('aqi.poor', 'Poor')}</span>
            </div>
          </div>

          {/* City Search Form & Presets */}
          <div className="space-y-2">
            <form onSubmit={handleCitySearch} className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={t('searchCityPlaceholder')}
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  className="w-full h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="h-10 px-3.5 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {searching ? t('common.searching', 'Searching...') : t('aqi.checkAqi', 'Check AQI')}
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-0.5">{t('aqi.presets', 'Presets:')}</span>
              {presetCities.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => fetchAQIByCoords(c.lat, c.lon, `${c.name}, India`)}
                  className="text-[11px] font-medium px-2.5 py-1 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-full whitespace-nowrap transition-colors cursor-pointer"
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {/* Data Source Attribution & Medical Disclaimer */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1">
            <p className="flex flex-wrap items-center gap-1">
              <span>{t('dataReferenceTitle')}</span>
              <a
                href="https://www.aqi.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary dark:text-blue-300 font-medium hover:underline inline-flex items-center gap-0.5"
              >
                AQI Air Quality Index (aqi.in) <ExternalLink className="h-3 w-3" />
              </a>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('aqi.lifestyleGuidanceDisclaimer', 'Provided for lifestyle guidance; not formal medical advice.')}
            </p>
          </div>

        </div>
      ) : null}

    </div>
  );
};
