import React from 'react';
import { CheckCircle2, Stethoscope, TestTube, ArrowRight } from 'lucide-react';

interface FeatureBentoGridProps {
  appName?: string;
  onOpenApp?: (path?: string) => void;
}

const Narrow: React.FC<{ icon: React.ReactNode; title: string; text: string; foot: string; note: string }> = ({ icon, title, text, foot, note }) => (
  <div className="card p-6 sm:p-7 flex flex-col">
    <span className="text-blue-600">{icon}</span>
    <h3 className="text-xl font-bold tracking-tight mt-5">{title}</h3>
    <p className="text-[15px] text-body leading-relaxed mt-2">{text}</p>
    <div className="mt-auto pt-6 text-sm">
      <div className="font-semibold">{foot}</div>
      <div className="text-body">{note}</div>
    </div>
  </div>
);

export const FeatureBentoGrid: React.FC<FeatureBentoGridProps> = ({ appName = 'Mito_Reboot', onOpenApp }) => (
  <section id="features" className="section">
    <div className="wrap">
      <div className="max-w-2xl">
        <h2 className="h-section">Everything you need to restore biological balance</h2>
        <p className="lead mt-4">
          {appName} replaces guesswork with real-time continuous biological telemetry, circadian habit tracking, and certified physician consultations.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-10 sm:mt-12">
        {/* Two-force balance */}
        <div className="md:col-span-2 bg-sky rounded-3xl p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-[1.35fr_1fr] gap-7 items-center">
          <div>
            <h3 className="text-2xl font-bold tracking-tight">Two-Force Cellular Balance Algorithm</h3>
            <p className="text-sm font-semibold text-blue-700 mt-1.5">Patented Engine</p>
            <p className="text-[15px] text-body leading-relaxed mt-3">
              Tracks biological friction (glucose spikes, chronic cortisol, cookware microplastics, late-night snacking) directly against cellular repair forces (autophagy fasting, restorative breathwork, antioxidants). Score above 70 daily to enter active mitochondrial repair mode.
            </p>
            <button type="button" onClick={() => onOpenApp?.()} className="text-link mt-5">
              Explore Scoring <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="bg-white rounded-2xl p-5">
            <div className="text-sm text-body">Real-time daily tug-of-war score</div>
            <div className="text-5xl font-bold tracking-[-0.04em] mt-2">70+</div>
            <div className="text-sm text-body mt-1">starts active repair mode</div>
            <div className="relative mt-5">
              <div className="flex gap-1 h-2.5">
                <div className="w-[26%] bg-[#F0647C] rounded-full" />
                <div className="flex-1 bg-[#22B07D] rounded-full" />
              </div>
            </div>
            <div className="flex justify-between text-[13px] font-semibold mt-2.5">
              <span className="text-rose-700">Damage</span>
              <span className="text-emerald-700">Repair</span>
            </div>
          </div>
        </div>

        <Narrow
          icon={<CheckCircle2 className="h-6 w-6" strokeWidth={1.8} />}
          title="Abbott FreeStyle Libre CGM"
          text="Seamlessly sync Abbott Libre continuous glucose telemetry. Map glycemic triggers, pinpoint insulin peaks, and maintain 90%+ Time In Range (70–140 mg/dL)."
          foot="TIR (70-140 mg/dL)"
          note="PDF & Libre CSV"
        />

        <Narrow
          icon={<Stethoscope className="h-6 w-6" strokeWidth={1.8} />}
          title="Specialist Consultations"
          text="Book confidential 1-on-1 HD video appointments with certified Radiation Oncologists, Lifestyle Medicine Physicians, and Metabolic Health Doctors."
          foot="Certified Oncologists"
          note="Integrated Video Call"
        />

        {/* Breathwork */}
        <div className="md:col-span-2 bg-mist rounded-3xl p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-[1.35fr_1fr] gap-7 items-center">
          <div>
            <h3 className="text-2xl font-bold tracking-tight">Vagus Nerve Breathwork Pacer</h3>
            <p className="text-sm font-semibold text-blue-700 mt-1.5">Parasympathetic Reset</p>
            <p className="text-[15px] text-body leading-relaxed mt-3">
              Scientifically engineered visual, auditory, and tactile pacing for Box Breathing (4-4-4-4), 4-7-8 Deep Sleep, and 5.5s Coherent Resonance. Lowers heart rate variability (HRV) stress markers and reduces post-prandial glycemic surge in 5 minutes.
            </p>
            <div className="text-sm mt-5">
              <span className="font-semibold">Audio Guides in 5 Indian Languages</span>
              <span className="block text-body">Zero Gear Required</span>
            </div>
          </div>
          <ul className="bg-white rounded-2xl px-5 py-2 divide-y divide-line text-sm">
            {[['Box Breathing', '4-4-4-4'], ['Deep Sleep', '4-7-8'], ['Coherent Resonance', '5.5s']].map(([name, pace]) => (
              <li key={name} className="flex items-center justify-between gap-3 py-3.5">
                <span className="text-body">{name}</span>
                <span className="text-lg font-bold tracking-tight">{pace}</span>
              </li>
            ))}
          </ul>
        </div>

        <Narrow
          icon={<TestTube className="h-6 w-6" strokeWidth={1.8} />}
          title="At-Home Lab Tests"
          text="Doorstep phlebotomy sample collection by NABL-accredited laboratory partners. Track longitudinal trends for HbA1c, hs-CRP, Lipid Profiles, and vitamin biomarkers."
          foot="Doorstep Sample Collection"
          note="NABL Accredited"
        />

        {/* Store */}
        <div className="md:col-span-2 bg-sky rounded-3xl p-6 sm:p-8 pb-0 sm:pb-0 grid grid-cols-1 sm:grid-cols-[1.35fr_1fr] gap-7 overflow-hidden">
          <div className="sm:pb-8 self-center">
            <h3 className="text-2xl font-bold tracking-tight">Curated Clean Living Store</h3>
            <p className="text-sm font-semibold text-blue-700 mt-1.5">Direct in ₹ INR</p>
            <p className="text-[15px] text-body leading-relaxed mt-3">
              Eliminate toxic everyday disruptors. Order certified cast-iron and pure ceramic cookware (zero Teflon/PFAS carcinogens), authentic Abbott Libre CGM sensors, HEPA air purifiers, and cancer scalp cooling caps with instant checkout.
            </p>
            <div className="text-sm mt-5">
              <span className="font-semibold">Genuine Health Hardware &amp; Certified Organic Foods</span>
              <span className="block text-body">Pan-India Pincode Delivery</span>
            </div>
          </div>
          <div className="self-end justify-self-center w-[230px] h-[290px] overflow-hidden rounded-t-[30px] border-[6px] border-b-0 border-ink bg-white">
            <img src="/app/health-store.jpg" alt="Health Store screen in the app" width={560} height={1229} loading="lazy" className="w-full" />
          </div>
        </div>
      </div>
    </div>
  </section>
);
