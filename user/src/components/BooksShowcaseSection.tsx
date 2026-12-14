import React, { useState } from 'react';
import { ExternalLink, BookOpen, ChevronRight, Library, Brain, HeartPulse, Salad } from 'lucide-react';

export interface BookItem {
  id: string;
  asin?: string;
  name: string;
  brand: string;
  price: number;
  regularPrice: number;
  discountPercent: number;
  image: string;
  category: 'Books';
  subcategory: 'Books for elderly memory' | 'Books for women health' | 'Books on natural antioxidant food';
  buyUrl: string;
  highlight?: string;
}

export const CURATED_BOOKS: BookItem[] = [
  // 1. Books for elderly memory
  {
    id: 'book-elderly-1',
    asin: '1648450954',
    name: 'Memory Games for Seniors (Large Print): A Fun Activity Book with Brain Games',
    brand: 'Senior Activities Press',
    price: 1283,
    regularPrice: 2699,
    discountPercent: 22,
    image: 'https://images-na.ssl-images-amazon.com/images/P/1648450954.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books for elderly memory',
    buyUrl: 'https://www.amazon.in/dp/1648450954?tag=mitoreboot-21',
    highlight: 'Cognitive retention & logic challenges'
  },
  {
    id: 'book-elderly-2',
    asin: '1837995346',
    name: 'Brain Games for Seniors: Fun, Achievable and Soothing Logic Puzzles',
    brand: 'Summersdale Publishers',
    price: 1361,
    regularPrice: 1599,
    discountPercent: 15,
    image: 'https://images-na.ssl-images-amazon.com/images/P/1837995346.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books for elderly memory',
    buyUrl: 'https://www.amazon.in/dp/1837995346?tag=mitoreboot-21',
    highlight: 'Soothing mental agility & memory'
  },
  {
    id: 'book-elderly-3',
    asin: 'B0DM1BM3PS',
    name: "6 Packs 16 Large Piece Puzzle for Seniors Dementia Alzheimer's Cognitive Games",
    brand: 'Senior Cognitive Games',
    price: 3819,
    regularPrice: 15748,
    discountPercent: 76,
    image: 'https://m.media-amazon.com/images/I/61InrePRt5L.jpg',
    category: 'Books',
    subcategory: 'Books for elderly memory',
    buyUrl: 'https://www.amazon.in/dp/B0DM1BM3PS?tag=mitoreboot-21',
    highlight: 'Dementia & healthy aging puzzle set'
  },

  // 2. Books for women health
  {
    id: 'book-women-1',
    asin: 'B0DKT5B8S1',
    name: 'Inside The Menopause Brain: Reset your Understanding of the Menopause',
    brand: 'Avery Publishing',
    price: 2065,
    regularPrice: 2437,
    discountPercent: 15,
    image: 'https://images-na.ssl-images-amazon.com/images/P/B0DKT5B8S1.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books for women health',
    buyUrl: 'https://www.amazon.in/dp/B0DKT5B8S1?tag=mitoreboot-21',
    highlight: 'Neurological & hormonal balance'
  },
  {
    id: 'book-women-2',
    asin: '0593855191',
    name: 'The Menopause Gut: Balance Your Microbiome to Reclaim Your Health',
    brand: 'Rodale Books',
    price: 1218,
    regularPrice: 2999,
    discountPercent: 24,
    image: 'https://images-na.ssl-images-amazon.com/images/P/0593855191.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books for women health',
    buyUrl: 'https://www.amazon.in/dp/0593855191?tag=mitoreboot-21',
    highlight: 'Gut microbiome for midlife longevity'
  },
  {
    id: 'book-women-3',
    asin: '0679778004',
    name: 'Self-Help for Premenstrual Syndrome Third Edition',
    brand: 'Random House',
    price: 1197,
    regularPrice: 1441,
    discountPercent: 17,
    image: 'https://images-na.ssl-images-amazon.com/images/P/0679778004.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books for women health',
    buyUrl: 'https://www.amazon.in/dp/0679778004?tag=mitoreboot-21',
    highlight: 'Evidence-based PMS symptom relief'
  },
  {
    id: 'book-women-4',
    asin: '0722531400',
    name: 'Recipes for Health – PMS: Over 100 Recipes for Overcoming Premenstrual Tension',
    brand: 'Thorsons',
    price: 999,
    regularPrice: 1199,
    discountPercent: 17,
    image: 'https://images-na.ssl-images-amazon.com/images/P/0722531400.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books for women health',
    buyUrl: 'https://www.amazon.in/dp/0722531400?tag=mitoreboot-21',
    highlight: '100+ nourishing hormone-balancing recipes'
  },
  {
    id: 'book-women-5',
    asin: '9355154461',
    name: 'AN AYURVEDIC AND MODERN OVERVIEW Of PREMENSTRUAL SYNDROME',
    brand: 'Ayurvedic Press',
    price: 250,
    regularPrice: 300,
    discountPercent: 17,
    image: 'https://m.media-amazon.com/images/I/41SAS8UeP1L.jpg',
    category: 'Books',
    subcategory: 'Books for women health',
    buyUrl: 'https://www.amazon.in/dp/9355154461?tag=mitoreboot-21',
    highlight: 'Holistic Ayurvedic + modern protocols'
  },

  // 3. Books on natural antioxidant food
  {
    id: 'book-food-1',
    asin: '1557043019',
    name: 'The Antioxidant Save-Your-Life Cookbook: 150 Nutritious Recipes',
    brand: 'Jane Kinderlehrer Smart Food Series',
    price: 499,
    regularPrice: 699,
    discountPercent: 29,
    image: 'https://images-na.ssl-images-amazon.com/images/P/1557043019.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books on natural antioxidant food',
    buyUrl: 'https://www.amazon.in/dp/1557043019?tag=mitoreboot-21',
    highlight: 'High-antioxidant cellular nutrition'
  },
  {
    id: 'book-food-2',
    asin: '1989682812',
    name: 'Vegan Diet: Quick and Easy Paleo Vegan Recipes (High Antioxidants)',
    brand: 'Health Books',
    price: 1226,
    regularPrice: 1532,
    discountPercent: 20,
    image: 'https://images-na.ssl-images-amazon.com/images/P/1989682812.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books on natural antioxidant food',
    buyUrl: 'https://www.amazon.in/dp/1989682812?tag=mitoreboot-21',
    highlight: 'Phytochemicals & anti-inflammatory meal plans'
  },
  {
    id: 'book-food-3',
    asin: '1632872323',
    name: 'Superfood Recipes: Super Foods Healthy Recipes Book',
    brand: 'Gloria Richardson',
    price: 999,
    regularPrice: 1056,
    discountPercent: 5,
    image: 'https://images-na.ssl-images-amazon.com/images/P/1632872323.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books on natural antioxidant food',
    buyUrl: 'https://www.amazon.in/dp/1632872323?tag=mitoreboot-21',
    highlight: 'Natural bioavailable antioxidant superfoods'
  },
  {
    id: 'book-food-4',
    asin: '9350578883',
    name: 'Nature Cure Through Fruits And Vegetables: Best Natural Prescriptions',
    brand: 'Medical Publishing',
    price: 156.6,
    regularPrice: 195,
    discountPercent: 20,
    image: 'https://images-na.ssl-images-amazon.com/images/P/9350578883.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books on natural antioxidant food',
    buyUrl: 'https://www.amazon.in/dp/9350578883?tag=mitoreboot-21',
    highlight: 'Healing natural antioxidants in everyday diet'
  },
  {
    id: 'book-food-5',
    asin: '1578263239',
    name: 'Cooking Well Beautiful Skin: Over 75 Antioxidant-Rich Recipes',
    brand: 'Hatherleigh Press',
    price: 710.4,
    regularPrice: 1050,
    discountPercent: 32,
    image: 'https://images-na.ssl-images-amazon.com/images/P/1578263239.01._SCLZZZZZZZ_SX500_.jpg',
    category: 'Books',
    subcategory: 'Books on natural antioxidant food',
    buyUrl: 'https://www.amazon.in/dp/1578263239?tag=mitoreboot-21',
    highlight: 'Skin-protecting antioxidants & polyphenols'
  }
];

export interface BooksShowcaseSectionProps {
  onNavigateToShop?: (category: string, subcategory?: string) => void;
  title?: string;
  subtitle?: string;
  defaultSubcategory?: string;
  showAllOption?: boolean;
  className?: string;
}

export const BooksShowcaseSection: React.FC<BooksShowcaseSectionProps> = ({
  onNavigateToShop,
  title = 'Health & Longevity Books',
  subtitle = 'Curated literature for cognitive retention, women’s wellness & antioxidant nutrition',
  defaultSubcategory = 'All',
  showAllOption = true,
  className = ''
}) => {
  const [selectedSub, setSelectedSub] = useState<string>(defaultSubcategory);

  const subcategories = [
    ...(showAllOption ? [{ id: 'All', label: 'All Books', icon: Library, count: CURATED_BOOKS.length }] : []),
    {
      id: 'Books for elderly memory',
      label: '1. Books for elderly memory',
      icon: Brain,
      count: CURATED_BOOKS.filter(b => b.subcategory === 'Books for elderly memory').length
    },
    {
      id: 'Books for women health',
      label: '2. Books for women health',
      icon: HeartPulse,
      count: CURATED_BOOKS.filter(b => b.subcategory === 'Books for women health').length
    },
    {
      id: 'Books on natural antioxidant food',
      label: '3. Books on natural antioxidant food',
      icon: Salad,
      count: CURATED_BOOKS.filter(b => b.subcategory === 'Books on natural antioxidant food').length
    }
  ];

  const displayedBooks = selectedSub === 'All'
    ? CURATED_BOOKS
    : CURATED_BOOKS.filter(b => b.subcategory === selectedSub);

  const handleOpenAmazon = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={`bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] transition-all ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
              {title}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          </div>
        </div>

        {onNavigateToShop && (
          <button
            type="button"
            onClick={() => onNavigateToShop('Books', selectedSub !== 'All' ? selectedSub : undefined)}
            className="text-xs font-semibold whitespace-nowrap text-primary dark:text-blue-400 hover:text-primary-dark flex items-center gap-0.5 shrink-0 mt-1 cursor-pointer"
          >
            <span>View All in Shop</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* 3 Sub-Columns / Collections Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-2 -mx-1 px-1 scrollbar-none">
        {subcategories.map(tab => {
          const isActive = selectedSub === tab.id;
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedSub(tab.id)}
              className={`flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-primary border-primary text-white'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <TabIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              <span className={`text-[11px] px-1.5 rounded-full font-semibold ${
                isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Books List */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {displayedBooks.map((book) => {
          const SubIcon = book.subcategory.includes('elderly') ? Brain : book.subcategory.includes('women') ? HeartPulse : Salad;
          const subTone = book.subcategory.includes('elderly')
            ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300'
            : book.subcategory.includes('women')
              ? 'bg-pink-50 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
          const subLabel = book.subcategory.replace('Books for ', '').replace('Books on ', '');

          return (
            <div
              key={book.id}
              className="group py-3 flex gap-3"
            >
              {/* Book Cover Image */}
              <div className="relative h-[88px] w-16 shrink-0 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center p-1 overflow-hidden">
                <img
                  src={book.image}
                  alt={book.name}
                  className="max-h-full max-w-full object-contain"
                  loading="lazy"
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col">
                {/* Subcategory & Author */}
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full truncate max-w-[60%] ${subTone}`}>
                    <SubIcon className="h-3 w-3 shrink-0" />
                    <span className="truncate">{subLabel}</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {book.brand}
                  </span>
                </div>

                {/* Book Title */}
                <h5 className="text-sm font-medium text-slate-900 dark:text-white line-clamp-2 leading-snug mt-1">
                  {book.name}
                </h5>

                {/* Highlight */}
                {book.highlight && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                    {book.highlight}
                  </p>
                )}

                {/* Price & Buy Action */}
                <div className="mt-auto pt-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      ₹{book.price}
                    </span>
                    {book.regularPrice > book.price && (
                      <span className="text-[11px] text-slate-400 line-through">
                        ₹{book.regularPrice}
                      </span>
                    )}
                    {book.discountPercent > 0 && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {book.discountPercent}% OFF
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenAmazon(book.buyUrl)}
                    className="h-8 px-3 bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-200/80 dark:border-amber-500/25 text-amber-800 dark:text-amber-300 font-semibold text-xs whitespace-nowrap rounded-full transition-colors flex items-center gap-1 shrink-0 cursor-pointer active:scale-95"
                  >
                    <span>Amazon</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Banner */}
      {onNavigateToShop && (
        <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="text-xs leading-relaxed">
            Affiliate verified literature with authentic ISBN & publisher references.
          </span>
          <button
            type="button"
            onClick={() => onNavigateToShop('Books', selectedSub !== 'All' ? selectedSub : undefined)}
            className="w-full h-10 rounded-xl text-sm font-semibold whitespace-nowrap bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            Explore in MitoReboot Shop →
          </button>
        </div>
      )}
    </div>
  );
};
