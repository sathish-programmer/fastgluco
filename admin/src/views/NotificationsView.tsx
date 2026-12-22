import React, { useState } from 'react';
import {
  Calendar,
  Send,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';


export interface NotificationsViewProps {
  apiUrl: string;
  token: string | null;
  /** Broadcasting to all users is Admin/SuperAdmin only; Editors must name a recipient. */
  canBroadcast?: boolean;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ apiUrl, token, canBroadcast = true }) => {
  // Push notifications form state
  const [pushForm, setPushForm] = useState({
    userId: '',
    title: '',
    body: '',
    scheduledFor: ''
  });
  const [emailForm, setEmailForm] = useState({
    userId: '',
    title: '',
    body: ''
  });
  type SendStatus = { text: string; ok: boolean } | null;
  const [pushStatus, setPushStatus] = useState<SendStatus>(null);
  const [emailStatus, setEmailStatus] = useState<SendStatus>(null);
  const [sendingPush, setSendingPush] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  const StatusBox = ({ status }: { status: SendStatus }) =>
    status ? (
      <div
        className={`p-4 rounded-xl flex items-start space-x-2 text-xs font-semibold border ${
          status.ok ? 'bg-green-50 border-green-100 text-success' : 'bg-amber-50 border-amber-200 text-amber-800'
        }`}
      >
        {status.ok ? <CheckCircle className="h-5 w-5 shrink-0" /> : <AlertTriangle className="h-5 w-5 shrink-0" />}
        <span>{status.text}</span>
      </div>
    ) : null;

  const handleSendPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingPush) return;
    if (!pushForm.userId.trim() && !canBroadcast) {
      setPushStatus({ text: 'Only an Admin can send to all users. Enter a recipient.', ok: false });
      return;
    }
    if (!pushForm.userId.trim()) {
      const when = pushForm.scheduledFor ? `scheduled for ${new Date(pushForm.scheduledFor).toLocaleString()}` : 'sent immediately';
      if (!window.confirm(`Send this to ALL users?\n\nNo recipient is set, so this push notification will be ${when} to every user with the app installed.\n\nTitle: ${pushForm.title}`)) return;
    }
    setPushStatus(null);
    setSendingPush(true);
    try {
      const isScheduled = !!pushForm.scheduledFor;
      const endpoint = isScheduled ? `${apiUrl}/admin/notifications/schedule` : `${apiUrl}/admin/notifications/send`;

      const payload = {
        title: pushForm.title,
        body: pushForm.body,
        userId: pushForm.userId || undefined,
        scheduledFor: pushForm.scheduledFor ? new Date(pushForm.scheduledFor).toISOString() : undefined
      };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok) {
        const text = data.message || (isScheduled ? 'Push notification scheduled.' : 'Push notification sent.');
        // Broadcasts report success=false when no device accepted the push
        setPushStatus({ text, ok: data.success !== false });
        setPushForm({ userId: '', title: '', body: '', scheduledFor: '' });
      } else {
        setPushStatus({ text: data.message || 'Error occurred.', ok: false });
      }
    } catch (e) {
      console.error(e);
      setPushStatus({ text: 'Could not reach the server. Nothing was sent.', ok: false });
    } finally {
      setSendingPush(false);
    }
  };
  const handleSendManualEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingEmail) return;
    if (!emailForm.userId.trim() && !canBroadcast) {
      setEmailStatus({ text: 'Only an Admin can send to all users. Enter a recipient.', ok: false });
      return;
    }
    if (!emailForm.userId.trim()) {
      if (!window.confirm(`Send this to ALL users?\n\nNo recipient is set, so this email will be sent to every registered user.\n\nSubject: ${emailForm.title}`)) return;
    }
    setEmailStatus(null);
    setSendingEmail(true);
    try {
      const payload = {
        title: emailForm.title,
        body: emailForm.body,
        userId: emailForm.userId || undefined
      };

      const response = await fetch(`${apiUrl}/admin/notifications/email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (response.ok) {
        setEmailStatus({ text: data.message || 'Email sent.', ok: !data.failed });
        setEmailForm({ userId: '', title: '', body: '' });
      } else {
        setEmailStatus({ text: data.message || 'Error sending email.', ok: false });
      }
    } catch (e) {
      console.error(e);
      setEmailStatus({ text: 'Could not reach the server. Nothing was sent.', ok: false });
    } finally {
      setSendingEmail(false);
    }
  };

  return (
            <>
              <div className="space-y-6 max-w-xl mx-auto bg-white p-6 rounded-3xl border border-slate-200 shadow-soft mt-8">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Dispatch Push Alert</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Send custom FCM push alerts immediately or schedule them for the future.</p>
                </div>

                <StatusBox status={pushStatus} />

                <form onSubmit={handleSendPush} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Recipient User (Email, Mobile, Name, or ID - Optional)</label>
                    <input
                      type="text"
                      value={pushForm.userId}
                      onChange={(e) => setPushForm({ ...pushForm, userId: e.target.value })}
                      placeholder="Enter email, mobile number, or leave blank to broadcast to all"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Notification Title</label>
                    <input
                      type="text"
                      required
                      value={pushForm.title}
                      onChange={(e) => setPushForm({ ...pushForm, title: e.target.value })}
                      placeholder="Daily Glucose Summary, Log Reminder"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Notification Message</label>
                    <textarea
                      required
                      value={pushForm.body}
                      onChange={(e) => setPushForm({ ...pushForm, body: e.target.value })}
                      placeholder="Remember to log your meals every 3 hours to maintain healthy profiles."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium h-24 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center space-x-1">
                      <Calendar className="h-4 w-4" />
                      <span>Schedule Dispatch (Optional)</span>
                    </label>
                    <input
                      type="datetime-local"
                      value={pushForm.scheduledFor}
                      onChange={(e) => setPushForm({ ...pushForm, scheduledFor: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500"
                    />
                    <p className="text-[11px] text-slate-400 font-semibold mt-1">Leave blank to dispatch immediately.</p>
                  </div>

                  <button
                    type="submit"
                    disabled={sendingPush}
                    className="w-full bg-primary hover:bg-primary-dark disabled:opacity-60 disabled:cursor-wait text-white font-bold py-3.5 px-4 rounded-xl shadow-soft flex items-center justify-center space-x-2"
                  >
                    <Send className="h-4.5 w-4.5" />
                    <span>{sendingPush ? 'Sending…' : pushForm.scheduledFor ? 'Schedule Notification' : 'Broadcast Instantly'}</span>
                  </button>
                </form>
              </div>

              <div className="space-y-6 max-w-xl mx-auto bg-white p-6 rounded-3xl border border-slate-200 shadow-soft mt-8">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Dispatch Manual Email</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Send custom email to a specific user or all users.</p>
                </div>

                <StatusBox status={emailStatus} />

                <form onSubmit={handleSendManualEmail} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Recipient (email or user ID - optional)</label>
                    <input
                      type="text"
                      value={emailForm.userId}
                      onChange={(e) => setEmailForm({ ...emailForm, userId: e.target.value })}
                      placeholder="Enter an email, or leave blank to send to all active users"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Email Subject</label>
                    <input
                      type="text"
                      required
                      value={emailForm.title}
                      onChange={(e) => setEmailForm({ ...emailForm, title: e.target.value })}
                      placeholder="Subject"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Email Body</label>
                    <textarea
                      required
                      value={emailForm.body}
                      onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })}
                      placeholder="Email text..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium h-24 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sendingEmail}
                    className="bg-white border border-slate-200 w-full hover:bg-slate-100 disabled:opacity-60 disabled:cursor-wait text-slate-900 font-bold py-3.5 px-4 rounded-xl shadow-soft flex items-center justify-center space-x-2"
                  >
                    <Send className="h-4.5 w-4.5" />
                    <span>{sendingEmail ? 'Sending…' : 'Send Email'}</span>
                  </button>
                </form>
              </div>
            </>
  );
};
