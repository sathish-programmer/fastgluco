import type { LucideIcon } from 'lucide-react';
import { HeartPulse } from 'lucide-react';

/**
 * Subtle hero decoration for the soft header bands: two faint concentric rings
 * with the screen's own icon in a soft disc, tucked into the top-right corner
 * (Profile → UserCog, Shop → Leaf, Appointment → Stethoscope, …), so each screen
 * gets art that fits it instead of one repeated motif.
 * Purely decorative — place inside a `relative overflow-hidden` container and
 * give the band content `relative` so it sits above it. Colour comes from
 * `currentColor`: pass e.g. `!text-primary dark:!text-blue-400` in className.
 */
const HealthBandPattern = ({ className = '', icon: Icon = HeartPulse }: { className?: string; icon?: LucideIcon }) => (
  <div aria-hidden className={`pointer-events-none absolute -top-8 -right-8 h-44 w-44 text-white ${className}`}>
    <span className="absolute inset-0 rounded-full border-[1.5px] border-current opacity-[0.09]" />
    <span className="absolute inset-6 rounded-full border-[1.5px] border-current opacity-[0.12]" />
    <span className="absolute inset-12 rounded-full bg-current opacity-[0.07]" />
    <Icon className="absolute inset-0 m-auto h-9 w-9 opacity-[0.32]" strokeWidth={1.6} />
  </div>
);

export default HealthBandPattern;
