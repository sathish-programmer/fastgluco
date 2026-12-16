import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { IShopOrder } from '../models/ShopOrder';
import { PaymentGatewayConfig } from '../models/PaymentGatewayConfig';
import {
  COMPANY_ADDRESS_LINES,
  COMPANY_EMAIL,
  COMPANY_FOOTER,
  COMPANY_NAME,
  companyGstin,
  ensureSpace,
  formatPdfDate,
} from '../utils/pdfHelpers';

interface InvoiceColumn {
  label: string;
  x: number;
  width: number;
  align?: 'left' | 'center' | 'right';
}

interface InvoiceTotal {
  label: string;
  value: string;
  valueColor?: string;
}

interface InvoiceSpec {
  brand: string;
  tagline: string;
  title: string;
  metaLines: string[];
  leftTitle: string;
  leftLines: string[];
  rightTitle: string;
  rightLines: string[];
  columns: InvoiceColumn[];
  rows: string[][];
  totals: InvoiceTotal[];
  grandTotal: { label: string; value: string };
}

const LEFT = 50;
const RIGHT = 550;
const FOOTER_Y = 712;
const CONTENT_BOTTOM_RESERVE = 50; // keeps rows/totals clear of the footer

const money = (currency: string | undefined, n: number | undefined | null): string =>
  `${currency === 'USD' ? '$' : 'Rs.'}${Number(n || 0).toFixed(2)}`;

/**
 * Shared invoice layout: header, two party blocks, an items table whose rows grow with their text
 * and continue on new pages, the totals block, and a footer on every page.
 */
const renderInvoice = (doc: any, spec: InvoiceSpec) => {
  // Header
  doc.fillColor('#2563EB').fontSize(24).font('Helvetica-Bold').text(spec.brand, LEFT, 50, { width: 290, lineBreak: false });
  doc.fillColor('#64748B').fontSize(10).font('Helvetica-Bold').text(spec.tagline, LEFT, 78, { width: 290 });

  doc.fillColor('#1E293B').fontSize(20).font('Helvetica-Bold').text(spec.title, 330, 50, { width: RIGHT - 330, align: 'right' });
  let metaY = 74;
  doc.fillColor('#64748B').fontSize(8).font('Helvetica');
  spec.metaLines.forEach((line) => {
    doc.text(line, 300, metaY, { width: RIGHT - 300, align: 'right' });
    metaY = doc.y + 1;
  });

  const dividerY = Math.max(115, metaY + 6);
  doc.moveTo(LEFT, dividerY).lineTo(RIGHT, dividerY).strokeColor('#E2E8F0').lineWidth(1).stroke();

  // Party blocks (each line wraps inside its own column, so long addresses never overlap)
  const drawParty = (title: string, lines: string[], x: number, width: number): number => {
    let y = dividerY + 15;
    doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold').text(title, x, y, { width });
    y = doc.y + 4;
    doc.fillColor('#334155').fontSize(9).font('Helvetica');
    lines.filter((l) => l && l.trim()).forEach((line) => {
      doc.text(line, x, y, { width, lineGap: 1 });
      y = doc.y + 2;
    });
    return y;
  };
  const leftBottom = drawParty(spec.leftTitle, spec.leftLines, LEFT, 250);
  const rightBottom = drawParty(spec.rightTitle, spec.rightLines, 320, RIGHT - 320);

  // Items table
  const drawTableHeader = (top: number): number => {
    doc.rect(LEFT, top, RIGHT - LEFT, 20).fill('#F8FAFC');
    doc.fillColor('#475569').fontSize(9).font('Helvetica-Bold');
    spec.columns.forEach((c) => doc.text(c.label, c.x, top + 6, { width: c.width, align: c.align || 'left', lineBreak: false }));
    return top + 20;
  };

  let y = drawTableHeader(Math.max(220, leftBottom + 18, rightBottom + 18));
  doc.fontSize(9).font('Helvetica');
  spec.rows.forEach((row) => {
    const rowH = Math.max(
      20,
      ...row.map((cell, i) => doc.heightOfString(cell || '', { width: spec.columns[i].width }) + 12),
    );
    y = ensureSpace(doc, y, rowH, CONTENT_BOTTOM_RESERVE, (top) => drawTableHeader(top));
    doc.fillColor('#1E293B').fontSize(9).font('Helvetica');
    row.forEach((cell, i) => {
      const c = spec.columns[i];
      doc.text(cell || '', c.x, y + 6, { width: c.width, align: c.align || 'left' });
    });
    y += rowH;
    doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor('#F1F5F9').lineWidth(1).stroke();
  });

  // Totals (kept together on one page)
  const totalsH = 15 + spec.totals.length * 15 + 45;
  y = ensureSpace(doc, y, totalsH, CONTENT_BOTTOM_RESERVE) + 15;
  doc.fontSize(9).font('Helvetica');
  spec.totals.forEach((t) => {
    doc.fillColor('#64748B').text(t.label, 320, y, { width: 125 });
    doc.fillColor(t.valueColor || '#1E293B').text(t.value, 445, y, { width: RIGHT - 10 - 445, align: 'right' });
    y += 15;
  });
  doc.moveTo(320, y + 2).lineTo(RIGHT - 10, y + 2).strokeColor('#E2E8F0').stroke();
  y += 10;
  doc.fillColor('#1E293B').fontSize(11).font('Helvetica-Bold').text(spec.grandTotal.label, 320, y + 1, { width: 125 });
  doc.fillColor('#2563EB').fontSize(13).font('Helvetica-Bold').text(spec.grandTotal.value, 430, y, { width: RIGHT - 10 - 430, align: 'right' });

  // Footer on every page
  const gstin = companyGstin();
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // The footer sits inside the bottom margin; lift the margin so pdfkit does not start a new page
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.fillColor('#94A3B8').fontSize(7.5).font('Helvetica')
      .text('This is a computer generated invoice and does not require a physical signature.', LEFT, FOOTER_Y, { width: RIGHT - LEFT, align: 'center' });
    doc.font('Helvetica-Oblique')
      .text(`${COMPANY_FOOTER}${gstin ? ` • GSTIN: ${gstin}` : ''}`, LEFT, FOOTER_Y + 11, { width: RIGHT - LEFT, align: 'center' });
    if (range.count > 1) {
      doc.font('Helvetica').text(`Page ${i - range.start + 1} of ${range.count}`, LEFT, FOOTER_Y + 30, { width: RIGHT - LEFT, align: 'center' });
    }
    doc.page.margins.bottom = bottomMargin;
  }
};

/** Writes the invoice to uploads/invoices/<fileName> and resolves with its /uploads URL. */
const writeInvoiceFile = (fileName: string, spec: InvoiceSpec): Promise<string> =>
  new Promise((resolve, reject) => {
    try {
      const invoicesDir = path.join(__dirname, '../../uploads/invoices');
      if (!fs.existsSync(invoicesDir)) {
        fs.mkdirSync(invoicesDir, { recursive: true });
      }
      const filePath = path.join(invoicesDir, fileName);
      const doc = new PDFDocument({ margin: 50, bufferPages: true });
      const writeStream = fs.createWriteStream(filePath);
      doc.pipe(writeStream);
      renderInvoice(doc, spec);
      doc.end();
      writeStream.on('finish', () => resolve(`/uploads/invoices/${fileName}`));
      writeStream.on('error', reject);
    } catch (err) {
      reject(err);
    }
  });

export class InvoiceService {
  /**
   * Generates a PDF invoice for a shop order and returns the relative path to it
   */
  public static async generateInvoicePDF(order: IShopOrder): Promise<string> {
    const config = await PaymentGatewayConfig.findOne();
    const appTagline = config?.appTagline || 'Preventive Lifestyle App';
    const appName = config?.appName || 'Mito_Reboot';
    const cur = order.currency;
    const user: any = order.userId || {};

    const metaLines = [`Order ID: ${order.vendorOrderId || order._id}`];
    if (order.vendorOrderId) metaLines.push(`Internal Ref: #${order._id.toString().slice(-8).toUpperCase()}`);
    metaLines.push(`Date: ${formatPdfDate(order.deliveryDate || order.updatedAt)}`);

    const addr: any = order.shippingAddress;
    const addressLine = addr
      ? `Address: ${[addr.line1, addr.city, addr.state].filter(Boolean).join(', ')}${addr.postalCode ? ` - ${addr.postalCode}` : ''}`
      : '';

    const vendor: any = order.vendorId;
    const rightLines = vendor
      ? [
          vendor.businessName || vendor.name || 'Assigned Partner',
          vendor.email || '',
          vendor.licenseNumber ? `License No: ${vendor.licenseNumber}` : '',
          vendor.taxId ? `GSTIN/Tax ID: ${vendor.taxId}` : '',
        ]
      : [COMPANY_NAME, ...COMPANY_ADDRESS_LINES, COMPANY_EMAIL, companyGstin() ? `GSTIN: ${companyGstin()}` : ''];

    const tax = order.gstAmount || order.taxAmount || 0;
    const subtotal = order.totalAmount - (order.shippingCharge || 0) - tax + (order.discountAmount || 0);

    return writeInvoiceFile(`Invoice-${order._id}.pdf`, {
      brand: `${appName} Store`,
      tagline: appTagline,
      title: 'INVOICE',
      metaLines,
      leftTitle: 'Billed & Shipped To:',
      leftLines: [
        `Name: ${order.patientName || user.name || 'Patient'}`,
        `Email: ${order.patientEmail || user.email || '-'}`,
        `Phone: ${order.patientPhone || user.mobileNumber || '-'}`,
        addressLine,
      ],
      rightTitle: 'Fulfilled By:',
      rightLines,
      columns: [
        { label: 'Item Description', x: 60, width: 230 },
        { label: 'Qty', x: 300, width: 50, align: 'center' },
        { label: 'Unit Price', x: 355, width: 90, align: 'right' },
        { label: 'Total', x: 450, width: 90, align: 'right' },
      ],
      rows: order.products.map((p) => [
        `${p.name}${p.variantName ? ` (${p.variantName})` : ''}`,
        String(p.qty),
        money(cur, p.price),
        money(cur, p.price * p.qty),
      ]),
      totals: [
        { label: 'Subtotal:', value: money(cur, subtotal) },
        { label: 'Discount:', value: `-${money(cur, order.discountAmount || 0)}`, valueColor: '#EF4444' },
        { label: 'GST/Tax:', value: money(cur, tax) },
        { label: 'Shipping Charge:', value: money(cur, order.shippingCharge || 0) },
      ],
      grandTotal: { label: 'Total Paid:', value: money(cur, order.totalAmount) },
    });
  }

  /**
   * Generates a PDF invoice for an appointment and returns the relative path to it
   */
  public static async generateAppointmentInvoicePDF(appointment: any): Promise<string> {
    const config = await PaymentGatewayConfig.findOne();
    const appTagline = config?.appTagline || 'Preventive Lifestyle App';
    const appName = config?.appName || 'Mito_Reboot';
    const user = appointment.userId || {};
    const doctor = appointment.doctorId || {};
    const doctorName = doctor.name ? (String(doctor.name).startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`) : 'Specialist';
    const fee = appointment.consultationFee || 0;
    const statusText = appointment.paymentStatus === 'paid' ? 'PAID' : appointment.type === 'offline' ? 'PAY AT CLINIC' : 'UNPAID';

    return writeInvoiceFile(`Appointment-Invoice-${appointment._id}.pdf`, {
      brand: appName,
      tagline: appTagline,
      title: 'INVOICE',
      metaLines: [`Invoice/Appointment ID: ${appointment._id}`, `Date: ${formatPdfDate(appointment.date)}`],
      leftTitle: 'Patient Details:',
      leftLines: [`Name: ${user.name || 'Patient'}`, `Email: ${user.email || '-'}`, `Phone: ${user.mobileNumber || '-'}`],
      rightTitle: 'Consulting Doctor:',
      rightLines: [
        doctorName,
        doctor.specialty ? `Specialty: ${doctor.specialty}` : '',
        `Hospital: ${doctor.hospitalName || 'MitoReboot Clinic'}`,
      ],
      columns: [
        { label: 'Consultation Description', x: 60, width: 230 },
        { label: 'Qty', x: 300, width: 50, align: 'center' },
        { label: 'Type', x: 355, width: 90, align: 'right' },
        { label: 'Total', x: 450, width: 90, align: 'right' },
      ],
      rows: [[`Medical Consultation with ${doctorName}`, '1', appointment.type === 'online' ? 'Online' : 'In-Clinic', money('INR', fee)]],
      totals: [
        { label: 'Subtotal:', value: money('INR', fee) },
        { label: 'Payment Status:', value: statusText, valueColor: appointment.paymentStatus === 'paid' ? '#10B981' : '#EF4444' },
      ],
      grandTotal: { label: 'Total Amount:', value: money('INR', fee) },
    });
  }

  /**
   * Generates a PDF invoice for a Lab test booking and returns the relative path to it
   */
  public static async generateLabBookingInvoicePDF(booking: any): Promise<string> {
    const config = await PaymentGatewayConfig.findOne();
    const appTagline = config?.appTagline || 'Preventive Lifestyle App';
    const appName = config?.appName || 'Mito_Reboot';
    const user = booking.userId || {};
    const lab = booking.laboratoryId || {};
    // Only bookings whose payment is still pending/failed are shown as an amount due, not "paid".
    const isPaid = !booking.paymentStatus || booking.paymentStatus === 'COMPLETED';

    return writeInvoiceFile(`Lab-Booking-Invoice-${booking._id}.pdf`, {
      brand: appName,
      tagline: appTagline,
      title: 'LAB INVOICE',
      metaLines: [`Booking ID: ${booking._id}`, `Date: ${formatPdfDate(booking.preferredDate || booking.createdAt)}`],
      leftTitle: 'Patient Details:',
      leftLines: [
        `Name: ${user.name || 'Patient'}`,
        `Email: ${user.email || '-'}`,
        `Phone: ${user.mobileNumber || '-'}`,
        booking.collectionAddress ? `Address: ${booking.collectionAddress}` : '',
      ],
      rightTitle: 'Partner Laboratory:',
      rightLines: [
        lab.name || 'Diagnostic Center',
        lab.address ? `Address: ${lab.address}` : '',
        `NABL Certified: ${lab.isNablCertified ? 'Yes' : 'No'}`,
      ],
      columns: [
        { label: 'Diagnostic Test Description', x: 60, width: 220 },
        { label: 'Type', x: 285, width: 70, align: 'center' },
        { label: 'Slot Time', x: 360, width: 85, align: 'right' },
        { label: 'Total', x: 450, width: 90, align: 'right' },
      ],
      rows: [[
        booking.labTestId?.testName || 'Diagnostic Panel',
        booking.collectionType === 'HOME' ? 'Home Sample' : 'Lab Visit',
        booking.preferredTime || 'Morning',
        money('INR', booking.testPrice || 0),
      ]],
      totals: [
        { label: 'Test Subtotal:', value: money('INR', booking.testPrice || 0) },
        { label: 'Home Collection Fee:', value: money('INR', booking.homeCollectionFee || 0) },
      ],
      grandTotal: { label: isPaid ? 'Total Paid:' : 'Total Amount:', value: money('INR', booking.totalAmount || 0) },
    });
  }
}
