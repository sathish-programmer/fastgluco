import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Loader2, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { RoboAvatar } from './RoboAvatar';
import { useVisiblePolling } from '../hooks/useVisiblePolling';
import { apiFetch } from '../utils/apiFetch';

const formatMessageContent = (content: string) => {
  if (!content) return '';
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-extrabold text-slate-900">{part.slice(2, -2)}</strong>;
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
    <div className="fixed bottom-20 right-4 w-80 bg-white rounded-3xl shadow-2xl border border-slate-100 z-50 flex flex-col overflow-hidden max-h-[28rem] animate-in slide-in-from-bottom-5">
      <div className="bg-primary px-4 py-3 flex justify-between items-center text-white">
        <div className="flex items-center space-x-2">
          <RoboAvatar size={28} isSpeaking={false} />
          <span className="font-bold text-sm">{t('coaching.title', 'AI Assistant')}</span>
        </div>
        <button onClick={handleDismiss} title={t('dismissSessionTitle')} className="hover:bg-white/20 p-1 rounded-full transition-colors">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="bg-slate-50 px-4 py-2 border-b border-slate-100 flex justify-between items-center">
        <div>
          <span className="block text-[9px] uppercase font-bold text-slate-400">{t('common.details', 'Triggered By')}</span>
          <span className="text-xs font-bold text-slate-700">{activeSession.foodName || activeSession.foodLogId?.name || 'Meal Log'}</span>
        </div>
        <div className="text-right">
          <span className="block text-[9px] uppercase font-bold text-slate-400">Peak Glucose</span>
          <span className="text-xs font-extrabold text-red-500">{activeSession.peakGlucose} mg/dL</span>
        </div>
      </div>

      <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-cardBg">
        {activeSession.messages.map((msg: any, i: number) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              {msg.role === 'assistant' && (
                <div className="bg-gradient-to-br from-primary to-primary-dark p-1.5 rounded-full shrink-0 mr-2 self-end mb-1 shadow-md border border-white">
                  <Bot className="h-3 w-3 text-white" />
                </div>
              )}
              
              <div className={`p-3 text-[12px] leading-relaxed shadow-sm whitespace-pre-wrap ${
                msg.role === 'user' 
                  ? 'bg-gradient-to-r from-primary to-primary-dark text-white rounded-[20px] rounded-br-sm' 
                  : 'bg-white border border-slate-100 text-slate-700 rounded-[20px] rounded-bl-sm'
              }`}>
                {formatMessageContent(msg.content)}
              </div>

              {msg.role === 'user' && (
                <div className="bg-slate-200 p-1.5 rounded-full shrink-0 ml-2 self-end mb-1 shadow-inner border border-white">
                  <UserIcon className="h-3 w-3 text-slate-500" />
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-white border-t border-slate-100 flex items-center space-x-2">
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={t('common.typeMessage', 'Type response...')}
          className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
          onKeyDown={(e) => e.key === 'Enter' && handleReply()}
        />
        <button
          onClick={handleReply}
          disabled={sending || !replyText.trim()}
          className="p-2 bg-primary text-white rounded-full hover:bg-primary-dark transition-all disabled:opacity-50 shrink-0"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 ml-0.5" />}
        </button>
      </div>
    </div>
  );
};
