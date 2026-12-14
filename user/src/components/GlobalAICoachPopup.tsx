import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Loader2, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useVisiblePolling } from '../hooks/useVisiblePolling';
import { apiFetch } from '../utils/apiFetch';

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

export const GlobalAICoachPopup: React.FC = () => {
  const { isAuthenticated, token, apiUrl } = useAuth();
  const { t, language } = useLanguage();

  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeSession?.messages?.length]);

  // Latest session kept in a ref so the polling interval isn't recreated on every session change.
  const activeSessionRef = useRef<any | null>(null);
  activeSessionRef.current = activeSession;

  const fetchSessions = async () => {
    if (!isAuthenticated || !token) return;
    try {
      const res = await apiFetch(`${apiUrl}/coaching/sessions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const active = data.filter((s: any) => s.status === 'active');
        const current = activeSessionRef.current;

        if (active.length > 0 && !current) {
          setActiveSession(active[0]);
          setIsOpen(true);
        }
        if (active.length === 0) {
          if (!current || current.status === 'active') {
            setIsOpen(false);
            setActiveSession(null);
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Poll every 60s, only while the app is visible/foregrounded.
  useVisiblePolling(fetchSessions, 60000, !!(isAuthenticated && token));

  const handleDismiss = async () => {
    if (!activeSession) return;
    setIsOpen(false);
    try {
      await apiFetch(`${apiUrl}/coaching/sessions/${activeSession._id}/dismiss`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      // Remove from local state so it doesn't reopen on next poll

      setActiveSession(null);
    } catch (err) {
      console.error(err);
    }
  };


  const handleReply = async () => {
    if (!replyText.trim() || !activeSession) return;
    setSending(true);

    try {
      const response = await apiFetch(`${apiUrl}/coaching/sessions/${activeSession._id}/reply`, {
        timeoutMs: 180000, // AI / large-payload request: allow longer than the 20s default
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content: replyText, language })
      });

      if (response.ok) {
        const updatedSession = await response.json();
        setActiveSession(updatedSession);

        setReplyText('');
        // If session is now resolved, close popup after a 20s delay so user can read the final message
        if (updatedSession.status === 'resolved') {
          setTimeout(() => {
            setIsOpen(false);
            setActiveSession(null);
          }, 20000);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  if (!isOpen || !activeSession) return null;

  return (
    <div className="fixed bottom-20 right-4 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 rounded-2xl shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] border border-slate-200/70 dark:border-slate-800 z-50 flex flex-col overflow-hidden max-h-[28rem] animate-in slide-in-from-bottom-5">
      <div className="bg-white dark:bg-slate-900 px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center shrink-0">
            <Bot className="h-5 w-5 text-primary" />
          </div>
          <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">{t('coaching.title', 'AI Assistant')}</span>
        </div>
        <button onClick={handleDismiss} title={t('dismissSessionTitle')} aria-label={t('common.close', 'Close')} className="h-8 w-8 flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/50 px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center gap-3">
        <div className="min-w-0">
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">{t('coaching.triggeredBy', 'Triggered by')}</span>
          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{activeSession.foodName || activeSession.foodLogId?.name || 'Meal Log'}</span>
        </div>
        <div className="text-right shrink-0">
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">{t('coaching.peakGlucose', 'Peak glucose')}</span>
          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">{activeSession.peakGlucose} mg/dL</span>
        </div>
      </div>

      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-white dark:bg-slate-900">
        {activeSession.messages.map((msg: any, i: number) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              {msg.role === 'assistant' && (
                <div className="h-6 w-6 bg-blue-50 dark:bg-blue-500/10 rounded-full shrink-0 mr-2 self-end mb-1 flex items-center justify-center">
                  <Bot className="h-3.5 w-3.5 text-primary" />
                </div>
              )}
              
              <div className={`px-3 py-2.5 text-[12px] leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user' 
                  ? 'bg-primary text-white rounded-2xl rounded-br-md' 
                  : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl rounded-bl-md'
              }`}>
                {formatMessageContent(msg.content)}
              </div>

              {msg.role === 'user' && (
                <div className="h-6 w-6 bg-slate-100 dark:bg-slate-800 rounded-full shrink-0 ml-2 self-end mb-1 flex items-center justify-center">
                  <UserIcon className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={t('common.typeMessage', 'Type response...')}
          className="flex-1 min-w-0 h-10 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          onKeyDown={(e) => e.key === 'Enter' && handleReply()}
        />
        <button
          onClick={handleReply}
          disabled={sending || !replyText.trim()}
          aria-label={t('common.send', 'Send')}
          className="h-10 w-10 flex items-center justify-center bg-primary text-white rounded-xl hover:bg-primary-dark transition-all disabled:opacity-50 shrink-0"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};
