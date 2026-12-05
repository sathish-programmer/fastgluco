/**
 * Minimal HTML sanitisation helpers (no third-party dependency).
 *
 * - escapeHtml: use on untrusted plain text (e.g. LLM output) BEFORE applying
 *   any markdown -> HTML replacements, so only the tags we add are live.
 * - sanitizeRichHtml: allowlist sanitiser for admin-authored rich HTML
 *   (terms, founder note, shop descriptions, disclaimers, FAQs).
 */

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  return String(raw).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'sub', 'sup', 'small', 'mark',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'a', 'span', 'div', 'blockquote', 'pre', 'code', 'hr',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption',
  'img',
]);

// Dropped together with all of their content.
const DROP_WITH_CONTENT = new Set([
  'script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet',
  'svg', 'math', 'template', 'noscript', 'link', 'meta', 'base', 'title', 'head',
  'form', 'input', 'button', 'textarea', 'select', 'option', 'audio', 'video', 'source', 'track',
]);

const GLOBAL_ATTRS = new Set(['class', 'title', 'dir', 'lang']);
const TAG_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href']),
  img: new Set(['src', 'alt', 'width', 'height']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan', 'scope']),
  ol: new Set(['start', 'type']),
};

// Presentational-only CSS properties kept so rich-text-editor output (e.g. Quill
// colours) and the built-in styled terms markup render the same. Anything that
// could position/overlay content (position, z-index, transform...) or load
// resources (url(), image-set...) is dropped.
const ALLOWED_STYLE_PROPS = new Set([
  'color', 'background', 'background-color', 'text-align', 'font-weight', 'font-style',
  'font-size', 'line-height', 'letter-spacing', 'text-transform',
  'text-decoration', 'text-decoration-line', 'list-style-type', 'vertical-align',
  'border-radius', 'border-collapse', 'width', 'max-width',
]);
// Box-model shorthands and their longhands (margin-top, border-left-color, ...).
const ALLOWED_STYLE_PREFIXES = ['margin', 'padding', 'border'];

function safeUrl(value: string, protocols: string[]): string | null {
  // Strip whitespace / control chars browsers ignore inside schemes ("java\nscript:").
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000- \u007f-\u009f]/g, '');
  try {
    const url = new URL(cleaned);
    return protocols.includes(url.protocol) ? value.trim() : null;
  } catch {
    // Not an absolute URL: allow same-site paths/anchors and bare "www.x.com" links (made https).
    if (/^(\/(?!\/)|#)/.test(cleaned)) return value.trim();
    if (/^www\.[a-z0-9.-]+\.[a-z]{2,}([/?#].*)?$/i.test(cleaned)) return `https://${value.trim()}`;
    return null;
  }
}

function sanitizeStyle(style: string): string {
  const kept: string[] = [];
  for (const decl of style.split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const value = decl.slice(idx + 1).trim();
    const allowed = ALLOWED_STYLE_PROPS.has(prop)
      || ALLOWED_STYLE_PREFIXES.some((p) => prop === p || prop.startsWith(`${p}-`));
    if (!allowed || !value) continue;
    if (/url\s*\(|image-set|image\s*\(|expression|javascript:|[\\<>@]/i.test(value)) continue;
    kept.push(`${prop}: ${value}`);
  }
  return kept.join('; ');
}

function cleanNode(node: Node, outParent: Node, doc: Document): void {
  if (node.nodeType === Node.TEXT_NODE) {
    outParent.appendChild(doc.createTextNode(node.textContent || ''));
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return; // comments, PIs, etc.

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CONTENT.has(tag)) return;

  if (!ALLOWED_TAGS.has(tag)) {
    // Unknown but harmless wrapper (font, section, label...): keep its children.
    el.childNodes.forEach((child) => cleanNode(child, outParent, doc));
    return;
  }

  const out = doc.createElement(tag);
  const tagAttrs = TAG_ATTRS[tag];
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    if (name.startsWith('on')) continue;
    if (name === 'style') {
      const style = sanitizeStyle(attr.value);
      if (style) out.setAttribute('style', style);
      continue;
    }
    if (!GLOBAL_ATTRS.has(name) && !(tagAttrs && tagAttrs.has(name))) continue;

    if (tag === 'a' && name === 'href') {
      const href = safeUrl(attr.value, ['http:', 'https:', 'mailto:', 'tel:']);
      if (href) out.setAttribute('href', href);
      continue;
    }
    if (tag === 'img' && name === 'src') {
      const src = safeUrl(attr.value, ['https:']);
      if (src) out.setAttribute('src', src);
      continue;
    }
    out.setAttribute(name, attr.value);
  }

  if (tag === 'img' && !out.hasAttribute('src')) return;
  if (tag === 'a' && out.hasAttribute('href')) {
    out.setAttribute('target', '_blank');
    out.setAttribute('rel', 'noopener noreferrer');
  }

  el.childNodes.forEach((child) => cleanNode(child, out, doc));
  outParent.appendChild(out);
}

export function sanitizeRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') return escapeHtml(html);
  // DOMParser documents are inert: scripts don't run and images don't load.
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  const container = doc.createElement('div');
  doc.body.childNodes.forEach((child) => cleanNode(child, container, doc));
  return container.innerHTML;
}
