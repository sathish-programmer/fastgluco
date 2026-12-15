import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, X, Leaf, ShieldCheck, HeartPulse, Truck, BadgeCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ProductImageZoomShowcaseProps {
  activeImageSrc?: string;
  allGalleryImages: string[];
  activeImageIndex: number;
  onSelectImageIndex: (index: number) => void;
  apiUrl: string;
  productName: string;
  category?: string;
  discountPercent?: number;
  verifiedImagesMap?: Record<string, string>;
}

export const ProductImageZoomShowcase: React.FC<ProductImageZoomShowcaseProps> = ({
  activeImageSrc,
  allGalleryImages,
  activeImageIndex,
  onSelectImageIndex,
  apiUrl,
  productName,
  category = '',
  discountPercent = 0,
  verifiedImagesMap = {}
}) => {
  const { t } = useLanguage();

  // Smooth Inner Zoom & Hover State
  const [isHovered, setIsHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ xPercent: 50, yPercent: 50 });
  const [imageError, setImageError] = useState(false);

  // Fullscreen Lightbox Modal State
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState(1.6);
  const [lightboxOffset, setLightboxOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);

  // Reset error when switching images
  useEffect(() => {
    setImageError(false);
  }, [activeImageSrc, activeImageIndex]);

  // Resolve true image URL
  const resolveUrl = useCallback((src?: string): string => {
    const isPlaceholder = typeof src === 'string' && (src.includes('11Sa2OpQXzL') || src.includes('no-img') || src.includes('placeholder'));
    const matchedVerified = productName
      ? (verifiedImagesMap[productName] ||
         Object.entries(verifiedImagesMap).find(([k]) => productName.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(productName.toLowerCase()))?.[1])
      : undefined;
    const raw = (!isPlaceholder && src && src.trim() !== '') ? src : matchedVerified;
    if (!raw) return '';
    if (!raw.startsWith('/') && !raw.startsWith('http') && raw.length <= 4) return ''; // Emoji
    const baseUrl = apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl;
    return raw.startsWith('http') ? raw : `${baseUrl}${raw}`;
  }, [productName, verifiedImagesMap, apiUrl]);

  const resolvedUrl = resolveUrl(activeImageSrc);
  const isEmoji = activeImageSrc && !activeImageSrc.startsWith('/') && !activeImageSrc.startsWith('http') && activeImageSrc.length <= 4;

  // Handle Mouse Movement over Image for smooth inner focal zoom
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    setMousePos({
      xPercent: Math.max(0, Math.min(100, (x / rect.width) * 100)),
      yPercent: Math.max(0, Math.min(100, (y / rect.height) * 100))
    });
  };

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (e.key === '+' || e.key === '=') {
        setLightboxScale(s => Math.min(5, +(s + 0.5).toFixed(1)));
      } else if (e.key === '-') {
        setLightboxScale(s => Math.max(1, +(s - 0.5).toFixed(1)));
      } else if (e.key === 'ArrowRight' && allGalleryImages.length > 1) {
        onSelectImageIndex((activeImageIndex + 1) % allGalleryImages.length);
      } else if (e.key === 'ArrowLeft' && allGalleryImages.length > 1) {
        onSelectImageIndex((activeImageIndex - 1 + allGalleryImages.length) % allGalleryImages.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, allGalleryImages, activeImageIndex, onSelectImageIndex]);

  // Lightbox Mouse Drag Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - lightboxOffset.x, y: e.clientY - lightboxOffset.y });
  };

  const handleMouseMoveLightbox = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setLightboxOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.25 : 0.25;
    setLightboxScale(s => Math.max(1, Math.min(5, +(s + delta).toFixed(2))));
  };

  // Display-only trust highlight tiles
  const trustHighlights = [
    { icon: Leaf, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', title: t('shopUi.trustWholeFood', '100% Whole Food'), sub: t('shopUi.trustWholeFoodSub', 'Unadulterated') },
    { icon: ShieldCheck, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300', title: t('shopUi.trustLabCertified', 'Lab Certified'), sub: t('shopUi.trustLabCertifiedSub', 'Zero Chemicals') },
    { icon: HeartPulse, tone: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300', title: t('shopUi.trustMetabolicGrade', 'Metabolic Grade'), sub: t('shopUi.trustMetabolicGradeSub', 'Dietitian Pick') },
    { icon: Truck, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', title: t('shopUi.trustDirectDispatch', 'Direct Dispatch'), sub: t('shopUi.trustDirectDispatchSub', 'Fresh Mill Batch') }
  ];

  return (
    <div className="w-full flex flex-col items-center">
      {/* Clean Studio Product Canvas */}
      <div 
        ref={containerRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onMouseMove={handleMouseMove}
        onClick={() => {
          if (resolvedUrl && !imageError) {
            setLightboxScale(1.6);
            setLightboxOffset({ x: 0, y: 0 });
            setIsLightboxOpen(true);
          }
        }}
        className={`w-full aspect-square max-h-[380px] sm:max-h-[440px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-center overflow-hidden mb-3 relative select-none transition-all duration-300 group ${
          resolvedUrl && !imageError ? 'cursor-zoom-in' : ''
        }`}
      >
        {/* Render Product Image with Fluid Smooth Hover Zoom */}
        {resolvedUrl && !imageError ? (
          <img loading="lazy" decoding="async"
            src={resolvedUrl}
            alt={productName}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="h-full w-full object-contain p-5 sm:p-8 select-none transition-transform duration-300 ease-out will-change-transform"
            style={
              isHovered ? {
                transform: 'scale(1.35)',
                transformOrigin: `${mousePos.xPercent}% ${mousePos.yPercent}%`
              } : {
                transform: 'scale(1)',
                transformOrigin: '50% 50%'
              }
            }
          />
        ) : isEmoji ? (
          <span className="text-8xl select-none drop-shadow-sm">{activeImageSrc}</span>
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-5 text-center">
            <div className="h-12 w-12 rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300 flex items-center justify-center mb-3">
              <BadgeCheck className="h-6 w-6" />
            </div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {category || 'Clinical Nutrition'}
            </span>
          </div>
        )}

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <span className="absolute top-3 left-3 bg-rose-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md pointer-events-none z-10">
            {discountPercent}% OFF
          </span>
        )}

        {/* Clean Discreet Fullscreen Button */}
        {resolvedUrl && !imageError && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxScale(1.6);
              setLightboxOffset({ x: 0, y: 0 });
              setIsLightboxOpen(true);
            }}
            className="absolute top-3 right-3 h-9 w-9 rounded-full bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center transition-all z-10 cursor-pointer active:scale-90"
            title={t('shopUi.inspectFullscreen', 'Inspect in Fullscreen')}
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        )}

        {/* Image counter + dot indicators (display only) */}
        {allGalleryImages.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-900/50 pointer-events-none z-10">
            {allGalleryImages.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${activeImageIndex === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/50'}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modern Thumbnails Row */}
      {allGalleryImages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto w-full px-0.5 pt-0.5 pb-2 mb-2 no-scrollbar justify-center">
          {allGalleryImages.map((img, idx) => {
            const thumbUrl = resolveUrl(img);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setImageError(false);
                  onSelectImageIndex(idx);
                }}
                className={`h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-white dark:bg-slate-900 p-1.5 transition-all cursor-pointer active:scale-95 ${
                  activeImageIndex === idx
                    ? 'ring-2 ring-primary'
                    : 'ring-1 ring-slate-200 dark:ring-slate-800 opacity-60 hover:opacity-100'
                }`}
                title={t('shopUi.viewImageN', 'View image {{n}}').replace('{{n}}', String(idx + 1))}
              >
                {thumbUrl ? (
                  <img loading="lazy" decoding="async" src={thumbUrl} alt="" className="h-full w-full object-contain" />
                ) : (
                  <span className="text-sm flex items-center justify-center h-full">📦</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Trust highlights - compact list */}
      <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 pt-1 px-1">
        {trustHighlights.map(({ icon: Icon, tone, title, sub }) => (
          <div key={title} className="flex items-center gap-2 min-w-0">
            <span className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 block leading-tight truncate">{title}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-tight truncate">{sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* FULLSCREEN LIGHTBOX MODAL (Supports both Light and Dark Themes) */}
      {isLightboxOpen && resolvedUrl && (
        <div 
          className="fixed inset-0 z-50 bg-white dark:bg-slate-950 flex flex-col select-none animate-in fade-in duration-150"
          onClick={() => setIsLightboxOpen(false)}
        >
          {/* Header */}
          <div 
            className="px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between gap-2.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="h-9 w-9 shrink-0 rounded-full bg-slate-900/5 hover:bg-slate-900/10 text-slate-800 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white flex items-center justify-center transition-all cursor-pointer active:scale-90"
                aria-label={t('shopUi.closeEsc', 'Close (Esc)')}
                title={t('shopUi.closeEsc', 'Close (Esc)')}
              >
                <X className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h4 className="text-slate-900 dark:text-white text-sm font-semibold truncate max-w-[180px] sm:max-w-md">
                  {productName}
                </h4>
                <p className="text-slate-500 dark:text-slate-400 text-[11px] font-medium">
                  {activeImageIndex + 1} / {allGalleryImages.length || 1} · {t('shopUi.highResView', 'High-Resolution View')}
                </p>
              </div>
            </div>

            {/* Lightbox Zoom Controls */}
            <div className="flex items-center gap-0.5 p-1 rounded-full bg-slate-900/5 dark:bg-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setLightboxScale(s => Math.max(1, +(s - 0.5).toFixed(1)))}
                className="h-8 w-8 rounded-full hover:bg-white dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all cursor-pointer active:scale-90"
                title={t('shopUi.zoomOut', 'Zoom Out (-)')}
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="text-[11px] font-bold tabular-nums text-slate-800 dark:text-white min-w-[40px] text-center">
                {Math.round(lightboxScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setLightboxScale(s => Math.min(5, +(s + 0.5).toFixed(1)))}
                className="h-8 w-8 rounded-full hover:bg-white dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all cursor-pointer active:scale-90"
                title={t('shopUi.zoomIn', 'Zoom In (+)')}
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxScale(1);
                  setLightboxOffset({ x: 0, y: 0 });
                }}
                className="h-8 w-8 sm:w-auto sm:px-2.5 rounded-full hover:bg-white dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 active:scale-90"
                title={t('shopUi.resetZoom', 'Reset Zoom')}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('shopUi.reset', 'Reset')}</span>
              </button>
            </div>
          </div>

          {/* Interactive Drag & Pan Viewport */}
          <div 
            className="flex-1 w-full overflow-hidden flex items-center justify-center relative p-4 cursor-grab active:cursor-grabbing"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMoveLightbox}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
          >
            <img loading="lazy" decoding="async"
              src={resolvedUrl}
              alt={productName}
              draggable={false}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full object-contain select-none transition-transform duration-75"
              style={{
                transform: `translate(${lightboxOffset.x}px, ${lightboxOffset.y}px) scale(${lightboxScale})`,
              }}
            />

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900/70 dark:bg-slate-800 text-white text-[11px] font-semibold px-3.5 py-1.5 rounded-full pointer-events-none flex items-center gap-2 whitespace-nowrap">
              <span>{t('shopUi.scrollToZoom', 'Scroll wheel to zoom')}</span>
              <span className="opacity-50">•</span>
              <span>{t('shopUi.dragToPan', 'Click & drag to pan')}</span>
            </div>
          </div>

          {/* Bottom Thumbnails in Lightbox */}
          {allGalleryImages.length > 1 && (
            <div 
              className="px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] flex justify-center gap-2.5 overflow-x-auto no-scrollbar shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {allGalleryImages.map((img, idx) => {
                const thumbUrl = resolveUrl(img);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onSelectImageIndex(idx);
                      setLightboxScale(1.6);
                      setLightboxOffset({ x: 0, y: 0 });
                    }}
                    className={`h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-white dark:bg-slate-800 p-1.5 transition-all cursor-pointer ${
                      activeImageIndex === idx 
                        ? 'ring-2 ring-primary' 
                        : 'ring-1 ring-slate-200 dark:ring-slate-700 opacity-60 hover:opacity-100'
                    }`}
                  >
                    {thumbUrl ? (
                      <img loading="lazy" decoding="async" src={thumbUrl} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <span className="text-xs flex items-center justify-center h-full">📦</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
