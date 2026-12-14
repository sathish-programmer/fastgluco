import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { ChevronLeft, ShieldCheck, BadgeCheck, Stethoscope, Leaf, Salad } from 'lucide-react';
import { apiFetch } from '../utils/apiFetch';

interface RecommendedFood {
  _id: string;
  category: string;
  productName: string;
  image?: string;
  nutritionDetails: string;
  ingredients: string;
  pesticideInfo: string;
  certifications?: string;
  doctorNotes?: string;
}

interface Props {
  onBack: () => void;
}

export const RecommendedFoodsScreen: React.FC<Props> = ({ onBack }) => {
  const { apiUrl, token } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [foods, setFoods] = useState<RecommendedFood[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFoods = async () => {
      try {
        const response = await apiFetch(`${apiUrl}/recommended-foods`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          setFoods(data);
        } else {
          showToast('Failed to load recommended foods.', 'error');
        }
      } catch (err) {
        console.error('Error fetching recommended foods', err);
        showToast('Error loading recommended foods.', 'error');
      } finally {
        setLoading(false);
      }
    };
    
    if (token) {
      fetchFoods();
    }
  }, [apiUrl, token, showToast]);

  const categories = Array.from(new Set(foods.map(f => f.category)));

  return (
    <div className="pb-28 pt-3 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors">
      {/* Sub-Header Navigation Bar */}
      <div className="mb-5 flex items-center justify-between bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
        <div className="flex items-center gap-3 min-w-0">
          <button 
            onClick={onBack}
            className="h-10 w-10 flex items-center justify-center shrink-0 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/80 active:scale-95 transition-all cursor-pointer"
            title={t('common.back')}
            aria-label={t('common.back', 'Back')}
          >
            <ChevronLeft className="h-[18px] w-[18px] text-slate-700 dark:text-slate-300" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-tight truncate">
                {t('recFoods.title', 'Doctor Recommended')}
              </h2>
              <span className="text-[11px] font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25 px-2 py-0.5 rounded-full flex items-center gap-1 whitespace-nowrap shrink-0">
                <BadgeCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {t('recFoods.verified', 'Verified')}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('recFoods.subtitle', 'Clean food products for optimal glucose & metabolic stability')}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent"></div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('recFoods.loading', 'Loading recommended foods...')}</span>
        </div>
      ) : foods.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
          <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
            <Leaf className="h-6 w-6" />
          </div>
          <h4 className="text-base font-semibold text-slate-900 dark:text-white">{t('recFoods.noRecs', 'No Recommendations Yet')}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            {t('recFoods.comingSoonDesc', 'Our clinical nutrition specialists will publish verified genuine foods for your profile soon.')}
          </p>
        </div>
      ) : (
        categories.map(category => (
          <div key={category} className="mb-6">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Leaf className="h-4 w-4" />
              </span>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {category}
              </h3>
            </div>

            <div className="space-y-3">
              {foods.filter(f => f.category === category).map(food => (
                <div 
                  key={food._id} 
                  className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-[18px] shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative w-16 h-16 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 overflow-hidden flex items-center justify-center">
                      {food.image ? (
                        <img 
                          src={food.image} 
                          alt={food.productName} 
                          loading="lazy" 
                          className="absolute inset-0 w-full h-full object-cover z-10" 
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : null}
                      <Salad className="h-6 w-6 text-emerald-500" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base leading-snug">
                        {food.productName}
                      </h4>
                      {food.certifications && (
                        <div className="inline-flex items-center gap-1 max-w-full px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25 rounded-full text-[11px] font-medium mt-1">
                          <ShieldCheck className="h-3 w-3 shrink-0" />
                          <span className="truncate">{food.certifications}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-1.5 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700">
                    <div className="flex items-start gap-2">
                      <span className="font-medium text-slate-500 dark:text-slate-400 w-24 shrink-0">{t('recFoods.nutrition', 'Nutrition:')}</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium flex-1">{food.nutritionDetails}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="font-medium text-slate-500 dark:text-slate-400 w-24 shrink-0">{t('recFoods.ingredients', 'Ingredients:')}</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium flex-1">{food.ingredients}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="font-medium text-slate-500 dark:text-slate-400 w-24 shrink-0">{t('recFoods.cultivation', 'Cultivation:')}</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium flex-1">{food.pesticideInfo}</span>
                    </div>
                  </div>

                  {food.doctorNotes && (
                    <div className="p-3 bg-blue-50/70 dark:bg-blue-500/10 rounded-xl border border-blue-200/80 dark:border-blue-500/25 flex items-start gap-2.5">
                      <Stethoscope className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <p className="text-xs text-blue-950 dark:text-blue-200 font-medium leading-relaxed">
                        <span className="font-semibold">{t('recFoods.doctorsNote', "Doctor's Note:")}</span> {food.doctorNotes}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
