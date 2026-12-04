// Tailwind classes for a tobacco-stain score badge
export const getCategoryStyle = (score: number) => {
  if (score <= 15) return 'bg-emerald-50 text-emerald-700 border-emerald-250';
  if (score <= 35) return 'bg-yellow-50 text-yellow-700 border-yellow-250';
  if (score <= 60) return 'bg-amber-50 text-amber-700 border-amber-250';
  return 'bg-rose-50 text-rose-700 border-rose-250';
};
