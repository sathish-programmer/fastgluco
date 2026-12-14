import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { ArrowLeft, Home, Building2, Calendar as CalendarIcon, Clock, MapPin, CalendarOff } from 'lucide-react';

interface BookingSlotScreenProps {
  lab: any;
  testPrice: number;
  onBack: () => void;
  onContinue: (bookingData: any) => void;
}

export const BookingSlotScreen: React.FC<BookingSlotScreenProps> = ({ lab, testPrice, onBack, onContinue }) => {
  const { t } = useLanguage();
  const [collectionType, setCollectionType] = useState<'HOME' | 'LAB_VISIT'>('LAB_VISIT');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [instructions, setInstructions] = useState('');

  const homeCollectionFee = 200; // Fixed for demo, normally comes from lab config

  const handleContinue = () => {
    onContinue({
      collectionType,
      collectionAddress: address,
      preferredDate: date,
      preferredTime: time,
      specialInstructions: instructions,
      homeCollectionFee: collectionType === 'HOME' ? homeCollectionFee : 0
    });
  };

  const isFormValid = date && time && (collectionType === 'LAB_VISIT' || (collectionType === 'HOME' && address.trim().length >= 3));

  // Generate next 7 days for the date picker
  const upcomingDates = Array.from({length: 7}, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return d.toISOString().split('T')[0];
  });

  const timeSlots = lab.availableSlots && lab.availableSlots.length > 0 
    ? lab.availableSlots 
    : [];

  return (
    <div className="pb-32 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased">
      <div className="flex items-center gap-3 mb-5">
        <button 
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('diag.step2of3', 'Step 2 of 3')}</span>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white leading-tight">{t('diag.collectionDetails', 'Collection Details')}</h2>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3 text-base">{t('diag.howToGiveSample', 'How would you like to give your sample?')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setCollectionType('HOME')}
            disabled={!lab.isHomeCollectionAvailable}
            className={`p-3.5 rounded-xl border-2 text-left transition-all ${
              collectionType === 'HOME' 
                ? 'border-primary bg-blue-50 dark:bg-blue-500/10' 
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-white dark:bg-slate-900'
            } ${!lab.isHomeCollectionAvailable ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Home className={`h-6 w-6 mb-2 ${collectionType === 'HOME' ? 'text-primary' : 'text-slate-400'}`} />
            <span className={`block text-sm font-semibold ${collectionType === 'HOME' ? 'text-blue-900 dark:text-blue-200' : 'text-slate-700 dark:text-slate-200'}`}>{t('diag.homeVisit', 'Home Visit')}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block leading-snug">Trained phlebotomist visits your home (₹{homeCollectionFee})</span>
            {!lab.isHomeCollectionAvailable && <span className="text-[11px] font-medium text-rose-600 mt-1 block">{t('diag.notAvailableForLab', 'Not available for this lab')}</span>}
          </button>
          
          <button
            onClick={() => setCollectionType('LAB_VISIT')}
            className={`p-3.5 rounded-xl border-2 text-left transition-all ${
              collectionType === 'LAB_VISIT' 
                ? 'border-primary bg-blue-50 dark:bg-blue-500/10' 
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-white dark:bg-slate-900'
            }`}
          >
            <Building2 className={`h-6 w-6 mb-2 ${collectionType === 'LAB_VISIT' ? 'text-primary' : 'text-slate-400'}`} />
            <span className={`block text-sm font-semibold ${collectionType === 'LAB_VISIT' ? 'text-blue-900 dark:text-blue-200' : 'text-slate-700 dark:text-slate-200'}`}>{t('diag.visitCenter', 'Visit Center')}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block leading-snug">{t('diag.visitCenterFree', 'You walk into the diagnostic center (Free)')}</span>
          </button>
        </div>
      </div>

      {collectionType === 'HOME' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-3 text-base flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" /> {t('diagnostics.collectionAddress', 'Collection Address')}
          </h3>
          <textarea 
            placeholder={t('homeAddressPlaceholder')}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 min-h-[100px] resize-none"
          />
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3 text-base flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-primary" /> {t('diagnostics.chooseDate', 'Choose a Date')}
        </h3>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {upcomingDates.map(d => {
            const dateObj = new Date(d);
            const isSelected = date === d;
            const isHoliday = (lab.holidays || []).includes(d);
            return (
              <button
                key={d}
                onClick={() => { if (!isHoliday) setDate(d); }}
                disabled={isHoliday}
                className={`flex-shrink-0 flex flex-col items-center justify-center p-2.5 rounded-xl border-2 min-w-[64px] transition-all ${
                  isHoliday ? 'border-rose-200 bg-rose-50 dark:border-rose-500/25 dark:bg-rose-500/10 opacity-60 cursor-not-allowed' :
                  isSelected ? 'border-primary bg-primary text-white' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                }`}
              >
                <span className={`text-[11px] font-medium ${isHoliday ? 'text-rose-500' : isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {dateObj.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className={`text-xl font-semibold mt-0.5 ${isHoliday ? 'text-rose-700' : ''}`}>
                  {dateObj.getDate()}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3 text-base flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" /> {t('diagnostics.chooseTimeSlot', 'Choose a Time Slot')}
        </h3>
        
        {(lab.holidays || []).includes(date) ? (
          <div className="py-6 px-4 text-center bg-rose-50/70 dark:bg-rose-500/10 rounded-xl border border-rose-200/80 dark:border-rose-500/25">
            <div className="h-10 w-10 rounded-xl bg-white dark:bg-slate-900 text-rose-600 flex items-center justify-center mx-auto mb-2">
              <CalendarOff className="h-5 w-5" />
            </div>
            <h4 className="font-semibold text-rose-800 dark:text-rose-300 text-base">{t('diag.labClosed', 'Lab Closed')}</h4>
            <p className="text-rose-600 dark:text-rose-400 text-sm mt-1">{t('diag.labHoliday', 'This laboratory is on holiday for the selected date.')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {timeSlots.length > 0 ? (
              timeSlots.map(tSlot => (
              <button
                key={tSlot}
                onClick={() => setTime(tSlot)}
                className={`h-11 px-2 rounded-xl border text-sm font-semibold whitespace-nowrap truncate transition-all ${
                  time === tSlot 
                    ? 'border-primary bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' 
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                }`}
              >
                {tSlot}
              </button>
            ))
          ) : (
            <div className="col-span-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 border-dashed">
              {t('diagnostics.noTimeSlotsLab', 'No time slots available for this lab.')}
            </div>
          )}
        </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3 text-base">{t('diag.specialInstructions', 'Special Instructions (Optional)')}</h3>
        <input 
          type="text" 
          placeholder={t('specialInstructionsPlaceholder')}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {/* Floating Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-6px_20px_-8px_rgba(15,23,42,0.15)] max-w-5xl mx-auto z-40">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block whitespace-nowrap">{t('diag.totalAmount', 'Total Amount')}</span>
            <span className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              ₹{testPrice + (collectionType === 'HOME' ? homeCollectionFee : 0)}
            </span>
          </div>
          <button 
            onClick={handleContinue}
            disabled={!isFormValid}
            className="flex-1 h-11 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl whitespace-nowrap transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Review & Pay
          </button>
        </div>
      </div>
    </div>
  );
};
