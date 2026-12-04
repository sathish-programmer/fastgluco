// URL helpers for the educational video/podcast library
export const getEmbedUrl = (url: string) => {
  if (url.includes('youtube.com/watch?v=')) {
    return url.replace('watch?v=', 'embed/').split('&')[0];
  }
  if (url.includes('youtu.be/')) {
    return url.replace('youtu.be/', 'youtube.com/embed/').split('?')[0];
  }
  return url;
};

export const getPlatformLabel = (url: string) => {
  if (!url) return 'Web Resource';
  if (url.includes('buzzsprout.com')) return '🎙️ Buzzsprout Podcast';
  if (url.includes('hcgoncology.com')) return '🏥 HCG Hospital Podcast';
  if (url.includes('hopkinsmedicine.org') || url.includes('jhu.edu')) return '🎓 Johns Hopkins Medicine';
  if (url.includes('ndtv.com')) return '📻 NDTV Lifeline Podcast';
  if (url.includes('apple.com')) return '🍎 Apple Podcast';
  if (url.includes('dana-farber.org')) return '🎗️ Dana-Farber Institute';
  if (url.includes('mskcc.org')) return '🏛️ MSKCC Podcast';
  if (url.includes('ascopubs.org')) return '🔬 ASCO Journal';
  if (url.includes('youtube.com') || url.includes('youtu.be')) return '▶️ YouTube Video';
  return '🌐 Audio / Video Link';
};
