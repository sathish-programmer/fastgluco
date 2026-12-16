import React from 'react';
import { ShoppingBag, ChevronRight, Wind, Droplets, Heart, Leaf, Flame, Activity, ArrowRight , Sprout} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import HealthBandPattern from './ui/HealthBandPattern';

interface ContextualShopCardProps {
  activeMode: 'PREVENTION' | 'TREATMENT' | 'SECONDARY_PREVENTION';
  onOpenShop: (category: string, searchQuery?: string) => void;
}

export const ContextualShopCard: React.FC<ContextualShopCardProps> = ({
  activeMode,
  onOpenShop
}) => {
  const { t } = useLanguage();

  const shopItems = [
    {
      id: 'organic',
      title: t('explore.organicFoods', 'Pesticide-Free Organic Foods'),
      subtitle: t('explore.organicFoodsDesc', 'Bhoomi Farm & clean bio-fortified nutrition'),
      category: 'Pesticide free food',
      icon: <Leaf className="h-4 w-4" />,
      modes: ['PREVENTION', 'TREATMENT', 'SECONDARY_PREVENTION']
    },
    {
      id: 'air_purifier',
      title: t('explore.airPurifiers', 'Air Purifiers & N95 Masks'),
      subtitle: t('explore.airPurifiersDesc', 'PM2.5 particulate & VOC defense'),
      category: 'Environment safe products',
      icon: <Wind className="h-4 w-4" />,
      modes: ['PREVENTION', 'SECONDARY_PREVENTION']
    },
    {
      id: 'water_filter',
      title: t('explore.waterFilters', 'Water Filtration Systems'),
      subtitle: t('explore.waterFiltersDesc', 'Remove heavy metals & microplastics'),
      category: 'Environment safe products',
      icon: <Droplets className="h-4 w-4" />,
      modes: ['PREVENTION', 'SECONDARY_PREVENTION']
    },
    {
      id: 'safe_kitchen',
      title: t('explore.safeKitchen', 'Non-Toxic Safe Kitchen'),
      subtitle: t('explore.safeKitchenDesc', 'Cast iron tawas & glass/steel storage'),
      category: 'Safe kitchen',
      icon: <Flame className="h-4 w-4" />,
      modes: ['PREVENTION', 'TREATMENT', 'SECONDARY_PREVENTION']
    },
    {
      id: 'glucose_monitoring',
      title: t('explore.glucoseMonitoring', 'Glucose & Ketone Monitoring'),
      subtitle: t('explore.glucoseMonitoringDesc', 'Continuous CGM sensors & ketone meters'),
      category: 'Glucose monitoring',
      icon: <Activity className="h-4 w-4" />,
      modes: ['PREVENTION', 'SECONDARY_PREVENTION']
    },
    {
      id: 'wigs',
      title: t('explore.hairlossWigs', 'Cancer Support Wigs'),
      subtitle: t('explore.hairlossWigsDesc', 'Soft medical-grade head coverings'),
      category: 'Cancer support wig',
      icon: <Heart className="h-4 w-4" />,
      modes: ['TREATMENT']
    }
  ];

  const filteredItems = shopItems.filter(item => item.modes.includes(activeMode));

  if (filteredItems.length === 0) return null;

  return (
    <div className="w-full my-4">
      <div className="relative overflow-hidden rounded-3xl bg-blue-50 dark:bg-slate-900 border border-blue-100 dark:border-slate-800 text-slate-900 dark:text-white p-4">
        <HealthBandPattern icon={Sprout} className="!text-primary dark:!text-blue-400" />
        <div className="relative flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                {t('explore.recommendedProducts', 'Recommended Healthcare Support Products')}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('shopUi.curatedForYou', 'Curated for your health journey')}
              </p>
            </div>
          </div>
          <span className="shrink-0 inline-flex items-center rounded-full bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300 px-2 py-0.5 text-[11px] font-semibold">
            {filteredItems.length}
          </span>
        </div>

        <div className="relative mt-4 -mx-4 px-4 scroll-px-4 flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1">
          {filteredItems.map(item => (
            <button
              key={item.id}
              onClick={() => onOpenShop(item.category)}
              className="snap-start shrink-0 w-[200px] p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left flex flex-col gap-2.5 shadow-sm active:scale-[0.98] transition-all group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500 group-hover:text-primary transition-colors" />
              </div>
              <div className="min-w-0">
                <h5 className="text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 min-h-[36px]">
                  {item.title}
                </h5>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug line-clamp-2 mt-1">
                  {item.subtitle}
                </p>
              </div>
              <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-blue-300">
                {t('shopUi.shopNow', 'Shop now')}
                <ArrowRight className="h-3 w-3" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
