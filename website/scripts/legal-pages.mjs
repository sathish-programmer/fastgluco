// Build-time static legal pages: fetches the current Privacy Policy and Terms (as saved in the
// admin panel) and writes them as real HTML pages, so search engines and app-store reviewers get
// the full text at /privacy-policy.html and /terms-and-conditions.html without running JavaScript.
// The build fails if the API can't be reached, so an outdated policy is never published.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const API = process.env.LEGAL_API_BASE || 'https://api.mitoreboot.in/api';
const SITE = 'https://www.mitoreboot.in';

const PAGES = [
  {
    type: 'PrivacyPolicy',
    file: 'privacy-policy.html',
    heading: 'Privacy Policy',
    title: 'Privacy Policy | Mito Reboot™',
    description: 'How Mito Reboot™ collects, uses, stores and protects your personal and health data.'
  },
  {
    type: 'TermsOfService',
    file: 'terms-and-conditions.html',
    heading: 'Terms & Conditions',
    title: 'Terms and Conditions | Mito Reboot™',
    description: 'Terms and conditions for using the Mito Reboot™ app and website.'
  }
];

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const fetchLegal = async (type) => {
  const res = await fetch(`${API}/legal/${type}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`legal-pages: ${type} returned HTTP ${res.status}`);
  const data = await res.json();
  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (content.length < 200) throw new Error(`legal-pages: ${type} content is missing or too short`);
  // The page supplies its own <h1>; drop a leading one from the saved text so it isn't shown twice
  return {
    content: content.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>\s*/i, ''),
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : undefined
  };
};

const render = (page, content, updatedAt) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeAttr(page.title)}</title>
  <meta name="description" content="${escapeAttr(page.description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${SITE}/${page.file}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Mito Reboot™" />
  <meta property="og:title" content="${escapeAttr(page.title)}" />
  <meta property="og:description" content="${escapeAttr(page.description)}" />
  <meta property="og:url" content="${SITE}/${page.file}" />
  <meta property="og:image" content="${SITE}/og-image.jpg" />
  <meta name="theme-color" content="#2563EB" />
  <link rel="icon" type="image/png" href="/favicon-64.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: page.title,
    description: page.description,
    url: `${SITE}/${page.file}`,
    ...(updatedAt ? { dateModified: updatedAt } : {}),
    isPartOf: { '@type': 'WebSite', name: 'Mito Reboot™', url: `${SITE}/` },
    publisher: { '@type': 'Organization', name: 'MitoReboot Private Limited', url: `${SITE}/` }
  }).replace(/</g, '\\u003c')}</script>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #334155; line-height: 1.7; }
    header { background: #fff; border-bottom: 1px solid #e2e8f0; }
    .bar { max-width: 960px; margin: 0 auto; padding: 14px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: #0f172a; font-weight: 800; font-size: 18px; }
    .brand img { width: 36px; height: 36px; border-radius: 8px; }
    .brand sup { font-size: 10px; font-weight: 700; }
    .home { font-size: 14px; font-weight: 700; color: #2563eb; text-decoration: none; background: #eff6ff; padding: 8px 14px; border-radius: 999px; white-space: nowrap; }
    main { max-width: 960px; margin: 28px auto 48px; padding: 0 16px; }
    article { background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 32px 28px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04); }
    h1 { margin: 0 0 20px; padding-bottom: 16px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 30px; line-height: 1.25; font-weight: 800; }
    h2 { color: #0f172a; font-size: 19px; margin: 28px 0 10px; }
    h3 { color: #0f172a; font-size: 16px; margin: 22px 0 8px; }
    p, li { font-size: 15px; }
    a { color: #2563eb; }
    ul, ol { padding-left: 22px; }
    table { border-collapse: collapse; width: 100%; }
    td, th { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    footer { text-align: center; font-size: 13px; color: #64748b; padding: 0 16px 40px; }
    footer a { color: #475569; margin: 0 8px; }
    @media (max-width: 600px) { article { padding: 22px 18px; border-radius: 18px; } h1 { font-size: 24px; } }
  </style>
</head>
<body>
  <header>
    <div class="bar">
      <a class="brand" href="/"><img src="/favicon-64.png" alt="" width="36" height="36" />Mito_Reboot<sup>™</sup></a>
      <a class="home" href="/">← Back to Home</a>
    </div>
  </header>
  <main>
    <article>
      <h1>${escapeAttr(page.heading)}</h1>
      ${content}
    </article>
  </main>
  <footer>
    <a href="/privacy-policy.html">Privacy Policy</a>
    <a href="/terms-and-conditions.html">Terms &amp; Conditions</a>
    <a href="/delete-account.html">Delete account</a>
    <p>© ${new Date().getFullYear()} MitoReboot Private Limited</p>
  </footer>
</body>
</html>
`;

for (const page of PAGES) {
  const { content, updatedAt } = await fetchLegal(page.type);
  await writeFile(path.join(dist, page.file), render(page, content, updatedAt));
  console.log(`legal-pages: wrote dist/${page.file} (${Math.round(content.length / 1024)} KB)`);
}
