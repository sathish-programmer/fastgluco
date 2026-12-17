import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { glucosePath, type GlucosePoint } from './glucoseCurve';

type Meal = 'balanced' | 'spike';

const MIN = 60;
const MAX = 200;
const W = 600;
const H = 240;

const CURVES: Record<Meal, GlucosePoint[]> = {
  balanced: [[0, 95], [15, 104], [30, 116], [45, 122], [60, 118], [75, 110], [90, 102], [120, 96]],
  spike: [[0, 95], [15, 120], [30, 155], [45, 182], [60, 168], [75, 135], [90, 105], [120, 78]] // ends in a reactive dip
};

const MEALS: Record<Meal, { label: string; color: string; peak: number; zone: string; title: string; text: string; severity: string; severityNote: string; inTarget: string }> = {
  balanced: {
    label: 'Mito Balanced Meal',
    color: '#2563EB',
    peak: 122,
    zone: 'Peak: in optimal zone',
    title: 'Cellular repair mode active',
    text: 'Fiber sequencing and post-meal vagal activity blunted the glucose wave. Mitochondria operate efficiently with minimal oxidative byproduct formation.',
    severity: '+27 mg/dL',
    severityNote: 'Spike severity, mild',
    inTarget: '98%'
  },
  spike: {
    label: 'High-GI Refined Meal',
    color: '#E11D48',
    peak: 182,
    zone: 'Peak: severe spike alert',
    title: 'Cellular stress & glycation spike',
    text: 'Rapid spike over 140 mg/dL triggers excess insulin, arterial endothelial irritation, and mitochondrial ROS stress, leading to a late energy crash.',
    severity: '+87 mg/dL',
    severityNote: 'Spike severity, high',
    inTarget: '62%'
  }
};

const top = (value: number) => ((MAX - value) / (MAX - MIN)) * 100; // % from the top of the chart

export const InteractiveCGMSimulator: React.FC = () => {
  const [meal, setMeal] = useState<Meal>('balanced');
  const active = MEALS[meal];
  const other: Meal = meal === 'balanced' ? 'spike' : 'balanced';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-10 lg:gap-16 items-center">
      <div className="min-w-0">
        <h2 className="h-section">See your cellular response in real time</h2>
        <p className="lead mt-4">
          Toggle meals to preview how continuous glucose spikes trigger cellular inflammation vs how balanced fiber &amp; walks protect mitochondrial ATP.
        </p>

        <div className="seg mt-6 w-full sm:w-auto">
          {(['balanced', 'spike'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={meal === id}
              onClick={() => setMeal(id)}
              className="seg-item flex-1 sm:flex-none max-sm:px-2 max-sm:text-[13px]"
            >
              {MEALS[id].label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-5 mt-7 pt-6 border-t border-line">
          <div>
            <div className="text-[26px] font-bold tracking-[-0.03em]">{active.severity}</div>
            <div className="text-sm text-body">{active.severityNote}</div>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-[-0.03em]">{active.inTarget}</div>
            <div className="text-sm text-body">Time in target</div>
          </div>
        </div>

        <a
          href="https://apps.apple.com/in/app/mito-reboot/id6783705985"
          target="_blank"
          rel="noopener noreferrer"
          className="text-link mt-6"
        >
          Connect your CGM sensor in Mito_Reboot
          <ArrowRight className="h-4 w-4" />
        </a>
      </div>

      <div className="card min-w-0 p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="text-[15px] sm:text-base font-semibold leading-snug">Abbott FreeStyle Libre Simulation</div>
          <div className="text-right shrink-0">
            <div className="text-[28px] font-bold tracking-[-0.03em] leading-none">
              {active.peak} <span className="text-[13px] font-medium text-body tracking-normal">mg/dL</span>
            </div>
            <div className="text-[13px] text-body mt-1.5">{active.zone}</div>
          </div>
        </div>

        <div className="relative h-48 sm:h-60 mt-6">
          <div className="absolute inset-x-0 bg-sky rounded-lg" style={{ top: `${top(140)}%`, bottom: `${100 - top(70)}%` }}>
            <span className="absolute left-3 bottom-1.5 text-[11px] sm:text-xs font-medium text-[#4A6A9F]">
              Optimal metabolic range, 70 to 140 mg/dL
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={`Glucose curve for a ${active.label}, peaking at ${active.peak} mg/dL after 45 minutes`}>
            <path d={glucosePath(CURVES[other], W, H, MIN, MAX)} fill="none" stroke={MEALS[other].color} strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
            <path d={glucosePath(CURVES[meal], W, H, MIN, MAX)} fill="none" stroke={active.color} strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span
            className="absolute h-4 w-4 -ml-2 -mt-2 rounded-full border-[3px] border-white"
            style={{ left: `${(45 / 120) * 100}%`, top: `${top(active.peak)}%`, backgroundColor: active.color }}
          />
        </div>
        <div className="relative h-5 mt-2 text-xs text-body">
          <span className="absolute left-0">0 min</span>
          <span className="absolute -translate-x-1/2" style={{ left: '37.5%' }}>45 min peak</span>
          <span className="absolute -translate-x-1/2" style={{ left: '75%' }}>90 min</span>
          <span className="absolute right-0">120 min</span>
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="font-semibold flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: active.color }} />
            {active.title}
          </div>
          <p className="text-sm text-body leading-relaxed mt-1.5 sm:min-h-[46px]">{active.text}</p>
        </div>
      </div>
    </div>
  );
};
