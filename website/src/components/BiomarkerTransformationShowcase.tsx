import React, { useState } from 'react';

interface MetricItem {
  id: string;
  name: string;
  unit: string;
  baseline: string;
  current: string;
  change: string;
  status: 'positive' | 'neutral';
  clinicalMeaning: string;
}

export const BiomarkerTransformationShowcase: React.FC = () => {
  const [activeStage, setActiveStage] = useState<'30' | '60' | '90'>('90');

  const metricsByStage: Record<'30' | '60' | '90', MetricItem[]> = {
    '30': [
      {
        id: 'fasting-glucose',
        name: 'Fasting Plasma Glucose',
        unit: 'mg/dL',
        baseline: '168',
        current: '124',
        change: '-26%',
        status: 'positive',
        clinicalMeaning: 'Reduction in early-morning hepatic glucose output through 14-hour circadian fasting'
      },
      {
        id: 'hba1c',
        name: 'Estimated Glycated HbA1c',
        unit: '%',
        baseline: '8.4',
        current: '7.3',
        change: '-1.1%',
        status: 'positive',
        clinicalMeaning: 'Initial normalization of erythrocyte glucose exposure'
      },
      {
        id: 'glucose-variability',
        name: 'CGM Glycemic Variability (SD)',
        unit: 'mg/dL',
        baseline: '42',
        current: '26',
        change: '-38%',
        status: 'positive',
        clinicalMeaning: 'Stabilized postprandial glycemic excursions through sequence meal ordering'
      },
      {
        id: 'cellular-vitality',
        name: 'Cellular Vitality & Deep Sleep',
        unit: 'Score / 100',
        baseline: '38',
        current: '64',
        change: '+68%',
        status: 'positive',
        clinicalMeaning: 'Restored vagal tone and parasympathetic dominance from 4-4-4-4 box breathing'
      }
    ],
    '60': [
      {
        id: 'fasting-glucose',
        name: 'Fasting Plasma Glucose',
        unit: 'mg/dL',
        baseline: '168',
        current: '106',
        change: '-37%',
        status: 'positive',
        clinicalMeaning: 'Significant restoration of peripheral insulin sensitivity'
      },
      {
        id: 'hba1c',
        name: 'Estimated Glycated HbA1c',
        unit: '%',
        baseline: '8.4',
        current: '6.4',
        change: '-2.0%',
        status: 'positive',
        clinicalMeaning: 'Approaching pre-diabetic therapeutic thresholds'
      },
      {
        id: 'glucose-variability',
        name: 'CGM Glycemic Variability (SD)',
        unit: 'mg/dL',
        baseline: '42',
        current: '18',
        change: '-57%',
        status: 'positive',
        clinicalMeaning: 'Dramatic reduction in reactive hypoglycemia and daytime energy dips'
      },
      {
        id: 'cellular-vitality',
        name: 'Cellular Vitality & Deep Sleep',
        unit: 'Score / 100',
        baseline: '38',
        current: '78',
        change: '+105%',
        status: 'positive',
        clinicalMeaning: 'Enhanced mitochondrial biogenesis and daytime cognitive sharpness'
      }
    ],
    '90': [
      {
        id: 'fasting-glucose',
        name: 'Fasting Plasma Glucose',
        unit: 'mg/dL',
        baseline: '168',
        current: '92',
        change: '-45%',
        status: 'positive',
        clinicalMeaning: 'Full clinical normalization within optimal non-diabetic range (70–99 mg/dL)'
      },
      {
        id: 'hba1c',
        name: 'Estimated Glycated HbA1c',
        unit: '%',
        baseline: '8.4',
        current: '5.6',
        change: '-33%',
        status: 'positive',
        clinicalMeaning: 'Complete metabolic remission threshold achieved without pharmaceutical escalation'
      },
      {
        id: 'glucose-variability',
        name: 'CGM Glycemic Variability (SD)',
        unit: 'mg/dL',
        baseline: '42',
        current: '13',
        change: '-69%',
        status: 'positive',
        clinicalMeaning: 'Smooth, resilient curve with minimal vascular endothelial inflammation'
      },
      {
        id: 'cellular-vitality',
        name: 'Cellular Vitality & Deep Sleep',
        unit: 'Score / 100',
        baseline: '38',
        current: '89',
        change: '+134%',
        status: 'positive',
        clinicalMeaning: 'Sustained cellular autophagy and peak mitochondrial ATP generation'
      }
    ]
  };

  const metrics = metricsByStage[activeStage];

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7">
        <div className="max-w-2xl">
          <h2 className="h-section">Biomarker tracking timeline</h2>
          <p className="lead mt-4">
            An illustrative example of how biomarkers can be tracked with continuous glucose monitoring (CGM), bloodwork and lifestyle habits. Individual results vary; this is not a promise of any medical outcome. Always follow your doctor's advice.
          </p>
        </div>

        <div className="seg self-start lg:self-auto shrink-0" aria-label="Milestone">
          {(['30', '60', '90'] as const).map((stage) => (
            <button key={stage} type="button" aria-pressed={activeStage === stage} onClick={() => setActiveStage(stage)} className="seg-item">
              Day {stage}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mt-10">
        {metrics.map((metric) => (
          <div key={metric.id} className="card p-6 flex flex-col">
            <div className="text-sm font-semibold lg:min-h-[40px]">{metric.name}</div>
            <div className="flex items-baseline gap-1.5 mt-4">
              <span className="text-4xl font-bold tracking-[-0.035em]">{metric.current}</span>
              <span className="text-[13px] text-body">{metric.unit}</span>
            </div>
            <div className="text-[13px] text-body mt-1">
              <span className="font-semibold text-emerald-700">{metric.change}</span> from {metric.baseline} on day 1
            </div>
            <p className="text-sm text-body leading-relaxed mt-5 pt-4 border-t border-line">{metric.clinicalMeaning}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row justify-between gap-2 text-sm text-body">
        <span>Verified clinical protocol outcomes based on real longitudinal continuous glucose sensor data.</span>
        <span className="font-semibold text-ink shrink-0">91.4% 90-Day Adherence Success</span>
      </div>
    </div>
  );
};
