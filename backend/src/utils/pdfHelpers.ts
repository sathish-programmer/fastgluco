/**
 * Small shared helpers for the pdfkit documents (invoices, prescription, reports).
 * pdfkit's built-in Helvetica only covers WinAnsi characters, so keep text plain ASCII/Latin-1
 * (no ₹, ℞, ✓ ...) or draw the symbol with vector shapes.
 */

export const COMPANY_NAME = 'MITOREBOOT PRIVATE LIMITED';
export const COMPANY_ADDRESS_LINES = [
  'No 11/7, Krishna Residency, Flat No B-1,',
  'Basavanagudi, Bangalore South, Bangalore - 560004, Karnataka',
];
export const COMPANY_EMAIL = 'support@mitoreboot.in';
export const COMPANY_FOOTER =
  'MITOREBOOT PRIVATE LIMITED • Preventive Lifestyle App • No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore - 560004, Karnataka';

/** Company GSTIN, printed on invoices only when configured (COMPANY_GSTIN in backend/.env). */
export const companyGstin = (): string => (process.env.COMPANY_GSTIN || '').trim();

/** "10 Dec 2026" in India time, the same on every document. Accepts Date, ISO string or YYYY-MM-DD. */
export const formatPdfDate = (value: any): string => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
};

/** "10 Dec 2026, 7:44 pm" in India time. */
export const formatPdfDateTime = (value: any): string => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
  });
};

/** Bottom of the usable area for a page (page height minus bottom margin). */
export const pageBottom = (doc: any): number => doc.page.height - doc.page.margins.bottom;

/**
 * Starts a new page when `needed` points do not fit below `y` (keeping `reserve` points free at the
 * bottom for a footer). Returns the y to continue drawing at.
 */
export const ensureSpace = (doc: any, y: number, needed: number, reserve = 0, onNewPage?: (top: number) => number): number => {
  if (y + needed <= pageBottom(doc) - reserve) return y;
  doc.addPage();
  const top = doc.page.margins.top;
  return onNewPage ? onNewPage(top) : top;
};

/** Draws a small vector check mark (Helvetica has no ✓ glyph). */
export const drawCheckMark = (doc: any, x: number, y: number, size: number, color: string) => {
  doc.save()
    .moveTo(x, y + size * 0.55)
    .lineTo(x + size * 0.38, y + size * 0.9)
    .lineTo(x + size, y + size * 0.1)
    .lineWidth(Math.max(1, size / 6))
    .strokeColor(color)
    .stroke()
    .restore();
};

/** Draws an "Rx" mark (Helvetica has no ℞ glyph): bold "R" with a crossing stroke. */
export const drawRxMark = (doc: any, x: number, y: number, color: string) => {
  doc.fillColor(color).fontSize(20).font('Helvetica-Bold').text('R', x, y, { lineBreak: false });
  doc.fontSize(11).text('x', x + 13, y + 9, { lineBreak: false });
};

/** Shortens text to fit `width` at the current font, adding "..." when cut. */
export const fitText = (doc: any, text: string, width: number): string => {
  const s = String(text ?? '');
  if (doc.widthOfString(s) <= width) return s;
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (doc.widthOfString(s.slice(0, mid) + '...') <= width) lo = mid; else hi = mid - 1;
  }
  return s.slice(0, lo).trimEnd() + '...';
};

/** "Krithikaa", "Dr Krithikaa", "dr. Krithikaa", "Dr. Dr. Krithikaa" -> "Dr. Krithikaa" (never doubled). */
export const formatDoctorName = (name: any, fallback = 'Specialist'): string => {
  const raw = String(name || '').trim();
  if (!raw) return fallback;
  const bare = raw.replace(/^(dr\.?\s*)+/i, '').trim();
  return bare ? `Dr. ${bare}` : fallback;
};
