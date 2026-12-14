/**
 * Subtle health-themed decoration for the solid blue header bands:
 * one large, faint heart-with-pulse outline tucked into the top-right corner,
 * kept clear of the text and of any card overlapping the band's bottom edge.
 * Purely decorative — place inside a `relative overflow-hidden` container,
 * and give the band content `relative` so it sits above it.
 */
const HealthBandPattern = ({ className = '' }: { className?: string }) => (
  <svg
    aria-hidden
    className={`pointer-events-none absolute -top-5 -right-7 h-36 w-36 text-white ${className}`}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeOpacity="0.12"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {/* Heart outline */}
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    {/* Pulse line through the heart */}
    <path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
  </svg>
);

export default HealthBandPattern;
