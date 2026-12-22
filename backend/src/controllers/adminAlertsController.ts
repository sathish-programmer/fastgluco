import { Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import { AdminAlertState } from '../models/AdminAlertState';
import { SupportTicket } from '../models/SupportTicket';
import AskMitoQuery from '../models/AskMitoQuery';
import { Appointment } from '../models/Appointment';
import ShopOrder from '../models/ShopOrder';
import { UserFeedback } from '../models/UserFeedback';
import LabBooking from '../models/LabBooking';

/**
 * Admin alerts feed: one list of "someone raised something" events, newest first,
 * built read-only from the collections that already hold them (no extra writes in patient flows).
 * Each item says who raised it, when, and which admin page handles it.
 */

type AlertKind = 'appointment' | 'lab_booking' | 'ask_expert' | 'support_ticket' | 'website_enquiry' | 'product_question' | 'order_query' | 'shop_order' | 'feedback';

interface AlertItem {
  id: string;
  kind: AlertKind;
  title: string;
  detail: string;
  actor: { name: string; email?: string; phone?: string };
  createdAt: Date;
  view: string;
  unread: boolean;
}

const DEFAULT_LOOKBACK_DAYS = 7;
const UNREAD_CAP = 99;

const clip = (s: any, n = 110) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const inr = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// Filters shared by the list and the unread counts, so the badge matches what the list shows.
const sources = {
  // Abandoned / failed payment attempts are not real requests yet.
  appointment: { paymentStatus: { $ne: 'failed' } },
  labBooking: { paymentStatus: { $ne: 'FAILED' } },
  askExpert: {},
  ticket: {},
  // Paid online, or cash on delivery.
  shopOrder: { $or: [{ status: 'completed' }, { paymentMethod: { $regex: /^cod$|cash/i } }] },
  feedback: {},
};

const ticketKind = (t: any): { kind: AlertKind; view: string; title: string } => {
  if (t.orderId) return { kind: 'order_query', view: 'order-mgmt-support', title: 'Order support query' };
  if (t.type === 'PRODUCT') return { kind: 'product_question', view: 'product-support', title: 'Product question' };
  if (!t.userId) return { kind: 'website_enquiry', view: 'tickets', title: 'Website enquiry' };
  if (t.type === 'LAB_TEST') return { kind: 'support_ticket', view: 'tickets', title: 'Lab test query' };
  return { kind: 'support_ticket', view: 'tickets', title: 'Support ticket' };
};

async function getState(adminId: string) {
  let state = await AdminAlertState.findOne({ adminId });
  if (!state) {
    // First visit: only the last week counts as new, not the whole history.
    state = await AdminAlertState.create({ adminId, lastSeenAt: new Date(Date.now() - DEFAULT_LOOKBACK_DAYS * 86400000) });
  }
  return state;
}

export class AdminAlertsController {
  /** GET /admin/alerts?limit=30 */
  public static async list(req: AuthRequest, res: Response) {
    try {
      const adminId = req.user?.id;
      if (!adminId) return res.status(401).json({ message: 'Unauthorized' });
      const limit = Math.min(Math.max(parseInt(String(req.query.limit || '30'), 10) || 30, 5), 100);
      const state = await getState(adminId);
      const since = state.lastSeenAt;

      const [appts, labs, queries, tickets, orders, feedback] = await Promise.all([
        Appointment.find(sources.appointment).sort({ createdAt: -1 }).limit(limit)
          .select('userId doctorId date time type status paymentStatus createdAt')
          .populate('userId', 'name email mobileNumber mobile')
          .populate('doctorId', 'name').lean(),
        LabBooking.find(sources.labBooking).sort({ createdAt: -1 }).limit(limit)
          .select('userId labTestId preferredDate preferredTime collectionType totalAmount paymentStatus createdAt')
          .populate('userId', 'name email mobileNumber mobile')
          .populate({ path: 'labTestId', select: 'cancerScreeningTestId', populate: { path: 'cancerScreeningTestId', select: 'name' } }).lean(),
        AskMitoQuery.find(sources.askExpert).sort({ createdAt: -1 }).limit(limit)
          .select('userName userEmail subject question category isPaid createdAt').lean(),
        SupportTicket.find(sources.ticket).sort({ createdAt: -1 }).limit(limit)
          .select('ticketId userId name email mobile subject question category type orderId createdAt').lean(),
        ShopOrder.find(sources.shopOrder).sort({ createdAt: -1 }).limit(limit)
          .select('patientName patientEmail patientPhone totalAmount products paymentMethod createdAt').lean(),
        UserFeedback.find(sources.feedback).sort({ createdAt: -1 }).limit(limit)
          .select('userName userEmail rating category comment createdAt').lean(),
      ]);

      const items: AlertItem[] = [];
      const isNew = (d: Date) => new Date(d) > since;

      for (const a of appts as any[]) {
        const u = a.userId || {};
        items.push({
          id: `appointment:${a._id}`, kind: 'appointment', view: 'appointments-upcoming', createdAt: a.createdAt, unread: isNew(a.createdAt),
          title: 'New appointment booked',
          detail: clip(`${a.doctorId?.name ? `With ${a.doctorId.name}` : 'Consultation'} on ${a.date} at ${a.time} · ${a.type === 'online' ? 'Online' : 'In person'}${a.paymentStatus === 'pending' ? ' · payment pending' : ''}`),
          actor: { name: u.name || 'Patient', email: u.email, phone: u.mobileNumber || u.mobile },
        });
      }
      for (const b of labs as any[]) {
        const u = b.userId || {};
        const test = b.labTestId?.cancerScreeningTestId?.name || 'Lab test';
        items.push({
          id: `lab:${b._id}`, kind: 'lab_booking', view: 'partner-labs', createdAt: b.createdAt, unread: isNew(b.createdAt),
          title: 'New lab test booking',
          detail: clip(`${test} · ${b.collectionType === 'HOME' ? 'Home collection' : 'Lab visit'} · ${inr(b.totalAmount)}`),
          actor: { name: u.name || 'Patient', email: u.email, phone: u.mobileNumber || u.mobile },
        });
      }
      for (const q of queries as any[]) {
        items.push({
          id: `ask:${q._id}`, kind: 'ask_expert', view: 'ask-mito-workflows', createdAt: q.createdAt, unread: isNew(q.createdAt),
          title: 'Ask Expert question',
          detail: clip(q.subject ? `${q.subject}: ${q.question}` : q.question),
          actor: { name: q.userName || 'Patient', email: q.userEmail },
        });
      }
      for (const t of tickets as any[]) {
        const k = ticketKind(t);
        items.push({
          id: `ticket:${t._id}`, kind: k.kind, view: k.view, createdAt: t.createdAt, unread: isNew(t.createdAt),
          title: k.title,
          detail: clip(t.subject ? `${t.subject}: ${t.question}` : t.question),
          actor: { name: t.name || 'Visitor', email: t.email, phone: t.mobile },
        });
      }
      for (const o of orders as any[]) {
        const n = (o.products || []).length;
        items.push({
          id: `order:${o._id}`, kind: 'shop_order', view: 'order-mgmt-orders', createdAt: o.createdAt, unread: isNew(o.createdAt),
          title: 'New shop order',
          detail: clip(`${n} item${n === 1 ? '' : 's'} · ${inr(o.totalAmount)} · ${/cod|cash/i.test(o.paymentMethod || '') ? 'Cash on delivery' : 'Paid online'}`),
          actor: { name: o.patientName || 'Customer', email: o.patientEmail, phone: o.patientPhone },
        });
      }
      for (const f of feedback as any[]) {
        items.push({
          id: `feedback:${f._id}`, kind: 'feedback', view: 'user-feedback', createdAt: f.createdAt, unread: isNew(f.createdAt),
          title: `Feedback · ${f.rating}★`,
          detail: clip(f.comment),
          actor: { name: f.userName || 'User', email: f.userEmail },
        });
      }

      items.sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());

      const after = { createdAt: { $gt: since } };
      const counts = await Promise.all([
        Appointment.countDocuments({ ...sources.appointment, ...after }),
        LabBooking.countDocuments({ ...sources.labBooking, ...after }),
        AskMitoQuery.countDocuments({ ...sources.askExpert, ...after }),
        SupportTicket.countDocuments({ ...sources.ticket, ...after }),
        ShopOrder.countDocuments({ ...sources.shopOrder, ...after }),
        UserFeedback.countDocuments({ ...sources.feedback, ...after }),
      ]);
      const unread = Math.min(counts.reduce((a, b) => a + b, 0), UNREAD_CAP);

      return res.json({ items: items.slice(0, limit), unread, lastSeenAt: since });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to load alerts' });
    }
  }

  /** POST /admin/alerts/seen: marks everything up to now as read for this admin. */
  public static async markSeen(req: AuthRequest, res: Response) {
    try {
      const adminId = req.user?.id;
      if (!adminId) return res.status(401).json({ message: 'Unauthorized' });
      const state = await AdminAlertState.findOneAndUpdate(
        { adminId },
        { $set: { lastSeenAt: new Date() } },
        { upsert: true, new: true }
      );
      return res.json({ lastSeenAt: state?.lastSeenAt, unread: 0 });
    } catch (error: any) {
      return res.status(500).json({ message: error.message || 'Failed to update alerts' });
    }
  }
}
