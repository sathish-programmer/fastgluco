import React, { useState } from 'react';
import {
  Calendar,
  Send,
  CheckCircle
} from 'lucide-react';


export interface NotificationsViewProps {
  apiUrl: string;
  token: string | null;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ apiUrl, token }) => {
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
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const handleSendPush = async (e: React.FormEvent) => {
    e.preventDefault();
    setPushStatus(null);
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
        setPushStatus(isScheduled ? 'Push notification scheduled successfully!' : 'Push notification broadcasted successfully!');
        setPushForm({ userId: '', title: '', body: '', scheduledFor: '' });
      } else {
        alert(data.message || 'Error occurred.');
      }
    } catch (e) {
      console.error(e);
    }
  };
  const handleSendManualEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setPushStatus(null);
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
        setPushStatus('Email dispatched successfully!');
        setEmailForm({ userId: '', title: '', body: '' });
      } else {
        alert(data.message || 'Error sending email.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
            <>
              <div className="space-y-6 max-w-xl mx-auto bg-white p-6 rounded-3xl border border-slate-200 shadow-soft mt-8">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Dispatch Push Alert</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Send custom FCM push alerts immediately or schedule them for the future.</p>
                </div>

                {pushStatus && (
                  <div className="p-4 bg-green-50 border border-green-100 text-success rounded-xl flex items-center space-x-2 text-xs font-semibold">
                    <CheckCircle className="h-5 w-5 shrink-0" />
                    <span>{pushStatus}</span>
                  </div>
                )}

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
                    <p className="text-[10px] text-slate-400 font-semibold mt-1">Leave blank to dispatch immediately.</p>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3.5 px-4 rounded-xl shadow-soft flex items-center justify-center space-x-2"
                  >
                    <Send className="h-4.5 w-4.5" />
                    <span>{pushForm.scheduledFor ? 'Schedule Notification' : 'Broadcast Instantly'}</span>
                  </button>
                </form>
              </div>

              <div className="space-y-6 max-w-xl mx-auto bg-white p-6 rounded-3xl border border-slate-200 shadow-soft mt-8">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Dispatch Manual Email</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Send custom email to a specific user or all users.</p>
                </div>

                <form onSubmit={handleSendManualEmail} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Recipient User ID (Optional)</label>
                    <input
                      type="text"
                      value={emailForm.userId}
                      onChange={(e) => setEmailForm({ ...emailForm, userId: e.target.value })}
                      placeholder="Broadcast to all users with email if left blank"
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
                    className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-soft flex items-center justify-center space-x-2"
                  >
                    <Send className="h-4.5 w-4.5" />
                    <span>Send Email</span>
                  </button>
                </form>
              </div>
            </>
  );
};
