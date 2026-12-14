import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Bot, Send, User as UserIcon, Loader2 } from 'lucide-react';
import { apiFetch } from '../utils/apiFetch';

interface CoachingProps {
  onNavigateToTab?: (tab: string) => void;
  features?: any;
}

const formatMessageContent = (content: string) => {
  if (!content) return '';
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
};

export const Coaching: React.FC<CoachingProps> = () => {
  const { token, apiUrl } = useAuth();
  const { t, language } = useLanguage();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [replyText, setReplyText] = useState<{ [key: string]: string }>({});
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    fetchSessions();
  }, [token]);

  const fetchSessions = async () => {
    if (!token) return;
    try {
      const response = await apiFetch(`${apiUrl}/coaching/sessions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setSessions(await response.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async (sessionId: string) => {
    if (!token) return;
    const content = replyText[sessionId];
    if (!content || !content.trim()) return;

    setSendingId(sessionId);
    try {
      const response = await apiFetch(`${apiUrl}/coaching/sessions/${sessionId}/reply`, {
        timeoutMs: 180000, // AI / large-payload request: allow longer than the 20s default
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content, language })
      });

      if (response.ok) {
        const updatedSession = await response.json();
        setSessions(prev => prev.map(s => s._id === sessionId ? updatedSession : s));
        setReplyText({ ...replyText, [sessionId]: '' });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSendingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64 text-slate-400 dark:text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        <span className="font-medium text-xs">{t('common.loading', 'Loading Coaching Sessions...')}</span>
      </div>
    );
  }

  return (
    <div className="pb-24 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen">
      {/* Title */}
      <div className="mb-5 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center shrink-0">
          <Bot className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{t('coaching.title', 'AI Assistant')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('coaching.medicalDisclaimer', 'Personalized coaching based on your meal spikes')}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {sessions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl text-center border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
            <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mx-auto mb-3">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{t('coaching.aiCoachActive', 'No Active Coaching')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t('coaching.emptyDesc', 'Your glucose levels are looking great! If you log a meal that causes a high spike, the AI Assistant will reach out to help.')}</p>
          </div>
        ) : (
          sessions.map((session) => (
            <div key={session._id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center gap-3">
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">{t('coaching.triggeredBy', 'Triggered by')}</span>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{session.foodName || session.foodLogId?.name || 'Meal Log'}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">{t('coaching.peakGlucose', 'Peak glucose')}</span>
                  <span className="inline-flex items-center rounded-full bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">{session.peakGlucose} mg/dL</span>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {session.messages.map((msg: any, i: number) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                      {msg.role === 'assistant' && (
                        <div className="h-7 w-7 bg-blue-50 dark:bg-blue-500/10 rounded-full shrink-0 mr-2 self-end mb-1 flex items-center justify-center">
                          <Bot className="h-3.5 w-3.5 text-primary" />
                        </div>
                      )}
                      
                      <div className={`px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user' 
                          ? 'bg-primary text-white rounded-2xl rounded-br-md' 
                          : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl rounded-bl-md'
                      }`}>
                        {formatMessageContent(msg.content)}
                      </div>

                      {msg.role === 'user' && (
                        <div className="h-7 w-7 bg-slate-100 dark:bg-slate-800 rounded-full shrink-0 ml-2 self-end mb-1 flex items-center justify-center">
                          <UserIcon className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {session.status === 'active' && (
                <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText[session._id] || ''}
                    onChange={(e) => setReplyText({ ...replyText, [session._id]: e.target.value })}
                    placeholder={t('common.typeMessage', 'Type your response...')}
                    className="flex-1 min-w-0 h-11 px-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    onKeyDown={(e) => e.key === 'Enter' && handleReply(session._id)}
                  />
                  <button
                    onClick={() => handleReply(session._id)}
                    disabled={sendingId === session._id || !replyText[session._id]?.trim()}
                    aria-label={t('common.send', 'Send')}
                    className="h-11 w-11 flex items-center justify-center bg-primary text-white rounded-xl hover:bg-primary-dark transition-all disabled:opacity-50 shrink-0"
                  >
                    {sendingId === session._id ? (
                      <Loader2 className="h-[18px] w-[18px] animate-spin" />
                    ) : (
                      <Send className="h-[18px] w-[18px]" />
                    )}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
