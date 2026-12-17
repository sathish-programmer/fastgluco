import React from 'react';

const STATS = [
  { value: '120,000+', label: 'Fasting Hours Tracked', subtext: 'Autophagy & cellular repair' },
  { value: '98.4%', label: 'Average Time-in-Range', subtext: 'Optimal 70-140 mg/dL target' },
  { value: '4.8 ★', label: 'App Store Rating', subtext: 'Rated by patient community' },
  { value: '100%', label: 'Verified Oncologists', subtext: 'Radiation & lifestyle doctors' }
];

export const SocialProofStats: React.FC = () => (
  <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8">
    {STATS.map((stat) => (
      <div key={stat.label} className="flex flex-col">
        <dt className="order-2 mt-1 text-sm font-semibold text-ink">
          {stat.label}
          <span className="block text-[13px] font-normal text-body mt-0.5">{stat.subtext}</span>
        </dt>
        <dd className="order-1 text-[28px] sm:text-4xl font-bold text-ink tracking-[-0.035em]">{stat.value}</dd>
      </div>
    ))}
  </dl>
);
