// Small allowlist HTML sanitizer for rendering third-party / user-supplied HTML (dompurify isn't installed).
// Keeps basic formatting tags, drops everything else (script/style/iframe/object/embed/forms/svg...),
// strips all on* handlers and style attributes, and only allows http(s)/mailto/tel/relative URLs.

const ALLOWED_TAGS = new Set([
  'a', 'b', 'strong', 'i', 'em', 'u', 's', 'br', 'p', 'div', 'span', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre', 'small', 'sub', 'sup',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr'
]);
// Removed together with their content
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'form', 'textarea', 'select', 'button', 'link', 'meta', 'base']);
const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'title', 'target', 'rel']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan'])
};
const SAFE_URL = /^(https?:|mailto:|tel:|\/|#)/i;

const escapeText = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const sanitizeHtml = (input: unknown): string => {
  if (input == null) return '';
  const html = String(input);
  if (typeof DOMParser === 'undefined') return escapeText(html);

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');

  const clean = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tag = el.tagName.toLowerCase();
        if (DROP_WITH_CONTENT.has(tag)) {
          el.remove();
          continue;
        }
        clean(el);
        if (!ALLOWED_TAGS.has(tag)) {
          // unwrap: keep the (already cleaned) children, drop the element itself
          el.replaceWith(...Array.from(el.childNodes));
          continue;
        }
        const allowed = ALLOWED_ATTRS[tag];
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (!allowed || !allowed.has(name)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'href') {
            const value = attr.value.replace(/[\u0000- ]/g, '');
            if (!SAFE_URL.test(value)) el.removeAttribute(attr.name);
          }
        }
        if (tag === 'a') {
          el.setAttribute('rel', 'noopener noreferrer nofollow');
          if (el.getAttribute('target')) el.setAttribute('target', '_blank');
        }
      } else if (child.nodeType !== Node.TEXT_NODE) {
        // comments, processing instructions, etc.
        child.parentNode?.removeChild(child);
      }
    }
  };

  clean(doc.body);
  return doc.body.innerHTML;
};
