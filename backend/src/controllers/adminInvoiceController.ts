import { Response } from 'express';
import path from 'path';
import fs from 'fs';
import { AuthRequest } from '../middlewares/authMiddleware';
import { Invoice } from '../models/Invoice';
import { PaymentTransaction } from '../models/PaymentTransaction';
import ShopOrder from '../models/ShopOrder';
import { Appointment } from '../models/Appointment';
import { User } from '../models/User';
import { Doctor } from '../models/Doctor';
import { SubscriptionPlan } from '../models/SubscriptionPlan';

// Referenced so the models are registered before populate('doctorId' / 'planId') runs
void Doctor;
void SubscriptionPlan;
import { SubscriptionController } from './subscriptionController';
import { InvoiceService } from '../services/invoiceService';
import { buildZip } from '../utils/zip';

/**
 * Monthly invoice register for GST filing.
 * One place to list, download and bulk-export every invoice issued in a calendar month (IST):
 * subscription invoices, paid shop orders and paid consultations.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SUPPLIER_STATE = 'karnataka';

type InvoiceType = 'subscription' | 'shop' | 'consultation';

export interface InvoiceRow {
  type: InvoiceType;
  id: string; // id used by the download endpoint
  invoiceNumber: string;
  date: string; // ISO
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  placeOfSupply: string;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  gst: number;
  total: number;
  status: string; // paid | refunded | partially_refunded
  paymentRef: string;
}

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Parse YYYY-MM into [start, end) in UTC instants that match IST month boundaries. */
function monthRange(month?: string): { start: Date; end: Date; label: string } {
  let y: number;
  let m: number;
  const match = typeof month === 'string' ? month.match(/^(\d{4})-(\d{2})$/) : null;
  if (match) {
    y = Number(match[1]);
    m = Number(match[2]);
  } else {
    const nowIst = new Date(Date.now() + IST_OFFSET_MS);
    y = nowIst.getUTCFullYear();
    m = nowIst.getUTCMonth() + 1;
  }
  const start = new Date(Date.UTC(y, m - 1, 1) - IST_OFFSET_MS);
  const end = new Date(Date.UTC(y, m, 1) - IST_OFFSET_MS);
  return { start, end, label: `${y}-${String(m).padStart(2, '0')}` };
}

/** Split GST: intra-state (Karnataka or unknown buyer state) -> CGST+SGST, otherwise IGST. */
function splitGst(gst: number, buyerState?: string) {
  const g = round2(gst);
  const interState = !!buyerState && buyerState.trim().toLowerCase() !== SUPPLIER_STATE;
  if (interState) return { cgst: 0, sgst: 0, igst: g };
  const half = round2(g / 2);
  return { cgst: half, sgst: round2(g - half), igst: 0 };
}

async function collectRows(start: Date, end: Date, includeZero: boolean): Promise<InvoiceRow[]> {
  const rows: InvoiceRow[] = [];

  // 1. Subscription invoices (soft-deleted invoices are filtered by the model's find hook)
  const invoices: any[] = await Invoice.find({ createdAt: { $gte: start, $lt: end } })
    .populate('planId', 'name')
    .sort({ createdAt: 1 })
    .lean();
  const txIds = invoices.map(i => i.transactionId).filter(Boolean);
  const txs: any[] = txIds.length ? await PaymentTransaction.find({ _id: { $in: txIds } }).lean() : [];
  const txById = new Map(txs.map(t => [String(t._id), t]));
  const userIds = [...new Set(invoices.map(i => String(i.userId)))];
  const users: any[] = userIds.length ? await User.find({ _id: { $in: userIds } }, 'name email mobileNumber').lean() : [];
  const userById = new Map(users.map(u => [String(u._id), u]));

  for (const inv of invoices) {
    const tx = txById.get(String(inv.transactionId));
    // Skip invoices whose payment was removed (test data) or never actually succeeded
    if (!tx || !['success', 'refunded'].includes(tx.status)) continue;
    const total = round2(inv.totalAmount);
    if (!includeZero && total <= 0) continue;
    const u = userById.get(String(inv.userId));
    const gst = round2(inv.taxAmount);
    const refunded = round2(tx.refundedAmount || 0);
    rows.push({
      type: 'subscription',
      id: String(inv._id),
      invoiceNumber: inv.invoiceNumber,
      date: new Date(inv.createdAt).toISOString(),
      customerName: inv.billingName || u?.name || '',
      customerEmail: inv.billingEmail || u?.email || '',
      customerPhone: u?.mobileNumber || '',
      description: `Subscription - ${inv.planId?.name || 'Premium Plan'}${inv.billingCycle ? ` (${inv.billingCycle})` : ''}`,
      placeOfSupply: 'Karnataka',
      taxable: round2(inv.amount),
      ...splitGst(gst),
      gst,
      total,
      status: refunded <= 0 ? 'paid' : refunded >= total ? 'refunded' : 'partially_refunded',
      paymentRef: tx.gatewayPaymentId || tx.gatewayOrderId || ''
    });
  }

  // 2. Paid shop orders
  const orders: any[] = await ShopOrder.find({ status: 'completed', createdAt: { $gte: start, $lt: end } })
    .populate('userId', 'name email mobileNumber')
    .sort({ createdAt: 1 })
    .lean();
  for (const o of orders) {
    const total = round2(o.totalAmount);
    if (!includeZero && total <= 0) continue;
    const gst = round2(o.gstAmount || o.taxAmount || 0);
    const state = o.billingAddress?.state || o.shippingAddress?.state || '';
    const itemNames = (o.products || []).map((it: any) => (it.qty > 1 ? `${it.name} x${it.qty}` : it.name)).filter(Boolean);
    const refunded = round2(o.totalRefundedAmount || 0);
    rows.push({
      type: 'shop',
      id: String(o._id),
      invoiceNumber: o.vendorOrderId ? `ORD-${o.vendorOrderId}` : `ORD-${String(o._id).slice(-8).toUpperCase()}`,
      date: new Date(o.createdAt).toISOString(),
      customerName: o.patientName || o.userId?.name || '',
      customerEmail: o.patientEmail || o.userId?.email || '',
      customerPhone: o.patientPhone || o.userId?.mobileNumber || '',
      description: itemNames.length ? `Shop - ${itemNames.join(', ')}`.slice(0, 160) : 'Shop order',
      placeOfSupply: state || 'Karnataka',
      taxable: round2(total - gst),
      ...splitGst(gst, state),
      gst,
      total,
      status: refunded <= 0 ? 'paid' : refunded >= total ? 'refunded' : 'partially_refunded',
      paymentRef: o.razorpayPaymentId || o.razorpayOrderId || ''
    });
  }

  // 3. Paid consultations (healthcare services: no GST charged)
  const appts: any[] = await Appointment.find({ paymentStatus: 'paid', createdAt: { $gte: start, $lt: end } })
    .populate('userId', 'name email mobileNumber')
    .populate('doctorId', 'name')
    .sort({ createdAt: 1 })
    .lean();
  for (const a of appts) {
    const total = round2(a.consultationFee || 0);
    if (!includeZero && total <= 0) continue;
    rows.push({
      type: 'consultation',
      id: String(a._id),
      invoiceNumber: `CON-${String(a._id).slice(-8).toUpperCase()}`,
      date: new Date(a.createdAt).toISOString(),
      customerName: a.userId?.name || '',
      customerEmail: a.userId?.email || '',
      customerPhone: a.userId?.mobileNumber || '',
      description: `Consultation${a.doctorId?.name ? ` with ${a.doctorId.name}` : ''}`,
      placeOfSupply: 'Karnataka',
      taxable: total,
      cgst: 0,
      sgst: 0,
      igst: 0,
      gst: 0,
      total,
      status: 'paid',
      paymentRef: a.paymentDetails?.razorpayPaymentId || a.paymentDetails?.razorpayOrderId || ''
    });
  }

  rows.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}

function summarize(rows: InvoiceRow[]) {
  const sum = (k: keyof InvoiceRow) => round2(rows.reduce((n, r) => n + (Number(r[k]) || 0), 0));
  const byType = (t: InvoiceType) => {
    const list = rows.filter(r => r.type === t);
    return { count: list.length, total: round2(list.reduce((n, r) => n + r.total, 0)), gst: round2(list.reduce((n, r) => n + r.gst, 0)) };
  };
  return {
    count: rows.length,
    taxable: sum('taxable'),
    cgst: sum('cgst'),
    sgst: sum('sgst'),
    igst: sum('igst'),
    gst: sum('gst'),
    total: sum('total'),
    byType: { subscription: byType('subscription'), shop: byType('shop'), consultation: byType('consultation') }
  };
}

const istDate = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  return `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;
};

const csvCell = (v: any) => {
  let s = v === undefined || v === null ? '' : String(v);
  // Neutralise spreadsheet formula injection from customer-entered names
  // (phone numbers like +91... and plain negative numbers are left alone)
  if (/^[=@\t\r]/.test(s) || /^[+\-](?![\d\s.]+$)/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function pdfFor(row: InvoiceRow): Promise<Buffer | null> {
  if (row.type === 'subscription') {
    const inv = await Invoice.findById(row.id).populate('planId');
    return inv ? SubscriptionController.renderInvoicePdfBuffer(inv) : null;
  }
  const readOrGenerate = async (doc: any, generate: (d: any) => Promise<string>) => {
    // Always a fresh PDF (same as the single-invoice downloads), so old layouts are never bundled
    const rel = await generate(doc);
    if (doc.invoiceUrl !== rel) {
      doc.invoiceUrl = rel;
      await doc.save();
    }
    const filePath = path.join(__dirname, '../../', rel);
    return fs.existsSync(filePath) ? fs.promises.readFile(filePath) : null;
  };
  if (row.type === 'shop') {
    const order = await ShopOrder.findById(row.id).populate('userId', 'name email mobileNumber').populate('vendorId');
    return order ? readOrGenerate(order, d => InvoiceService.generateInvoicePDF(d)) : null;
  }
  const appt = await Appointment.findById(row.id).populate('doctorId').populate('userId');
  return appt ? readOrGenerate(appt, d => InvoiceService.generateAppointmentInvoicePDF(d)) : null;
}

export class AdminInvoiceController {
  /** GET /admin/invoices?month=YYYY-MM&includeZero=true */
  public static async listMonthly(req: AuthRequest, res: Response) {
    try {
      const { start, end, label } = monthRange(req.query.month as string);
      const rows = await collectRows(start, end, req.query.includeZero === 'true');
      return res.status(200).json({ month: label, summary: summarize(rows), invoices: rows });
    } catch (error: any) {
      console.error('[Admin Invoices] list error:', error);
      return res.status(500).json({ message: error.message || 'Error loading invoices.' });
    }
  }

  /** GET /admin/invoices/gst-register.csv?month=YYYY-MM */
  public static async exportGstRegister(req: AuthRequest, res: Response) {
    try {
      const { start, end, label } = monthRange(req.query.month as string);
      const rows = await collectRows(start, end, req.query.includeZero === 'true');
      const s = summarize(rows);
      const header = ['Invoice No', 'Invoice Date', 'Type', 'Customer Name', 'Email', 'Phone', 'Description', 'Place of Supply', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total GST', 'Invoice Total', 'Status', 'Payment Ref'];
      const lines = [header.map(csvCell).join(',')];
      for (const r of rows) {
        lines.push([r.invoiceNumber, istDate(r.date), r.type, r.customerName, r.customerEmail, r.customerPhone, r.description, r.placeOfSupply,
          r.taxable.toFixed(2), r.cgst.toFixed(2), r.sgst.toFixed(2), r.igst.toFixed(2), r.gst.toFixed(2), r.total.toFixed(2), r.status, r.paymentRef].map(csvCell).join(','));
      }
      lines.push(['TOTAL', '', '', '', '', '', `${s.count} invoices`, '', s.taxable.toFixed(2), s.cgst.toFixed(2), s.sgst.toFixed(2), s.igst.toFixed(2), s.gst.toFixed(2), s.total.toFixed(2), '', ''].map(csvCell).join(','));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="GST-Register-${label}.csv"`);
      return res.send('\uFEFF' + lines.join('\r\n'));
    } catch (error: any) {
      console.error('[Admin Invoices] CSV error:', error);
      return res.status(500).json({ message: error.message || 'Error exporting GST register.' });
    }
  }

  /** GET /admin/invoices/bulk.zip?month=YYYY-MM -> every invoice PDF of the month plus the GST register */
  public static async exportZip(req: AuthRequest, res: Response) {
    try {
      const { start, end, label } = monthRange(req.query.month as string);
      const rows = await collectRows(start, end, req.query.includeZero === 'true');
      const entries: { name: string; data: Buffer }[] = [];
      const failed: string[] = [];
      for (const row of rows) {
        try {
          const pdf = await pdfFor(row);
          if (pdf) entries.push({ name: `${row.type}/${row.invoiceNumber.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`, data: pdf });
          else failed.push(row.invoiceNumber);
        } catch (e: any) {
          console.error('[Admin Invoices] PDF failed for', row.invoiceNumber, e?.message);
          failed.push(row.invoiceNumber);
        }
      }
      if (failed.length) {
        entries.push({ name: 'MISSING.txt', data: Buffer.from(`These invoices could not be generated:\r\n${failed.join('\r\n')}\r\n`) });
      }
      const zip = buildZip(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="Invoices-${label}.zip"`);
      return res.send(zip);
    } catch (error: any) {
      console.error('[Admin Invoices] ZIP error:', error);
      return res.status(500).json({ message: error.message || 'Error exporting invoices.' });
    }
  }
}
