import React, { useState, useEffect, useRef } from 'react';
import { X, Send, ShoppingBag, Calendar, RefreshCw, FileText, CheckCircle2, Zap, Volume2, VolumeX, Dna } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { HabitsService } from '../services/habitsService';
import { normalizeLang } from '../data/miaData';
import {
  GIA_SHORTCUT_GUIDES,
  getGuidedQuickRepliesFallback,
  getGuidedOncogeneticReplyFallback
} from '../data/giaData';
import { speakText, stopSpeaking, useTtsSpeed, getStoredTtsSpeed, resumeSpeakingAtRate } from '../utils/ttsHelper';
import { escapeHtml } from '../utils/sanitizeHtml';
import { apiFetch } from '../utils/apiFetch';

interface GeneticRiskAIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookAppointment?: (reason: string) => void;
  onNavigateToShop?: (query: string) => void;
}

interface Message {
  id: string;
  role: 'ai' | 'user';
  text: string;
  isAssessment?: boolean;
  options?: string[];
}

const GIA_STORAGE_KEY = (userId?: string, lang: string = 'en') => `mito_gia_ai_${userId || 'guest'}_${lang}`;

export const GeneticRiskAIChatModal: React.FC<GeneticRiskAIChatModalProps> = ({
  isOpen,
  onClose,
  onBookAppointment,
  onNavigateToShop
}) => {
  const { apiUrl, token, user } = useAuth();
  const { t, language } = useLanguage();
  const curLang = normalizeLang(language);

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [exchangeCount, setExchangeCount] = useState<number>(0);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [showQuickShortcuts, setShowQuickShortcuts] = useState<boolean>(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [collectedData, setCollectedData] = useState<{
    status?: string;
    cancers?: string[];
    age?: string;
    relatives?: string[];
    ancestry?: string;
  }>({});

  const chatBottomRef = useRef<HTMLDivElement>(null);

  const { speed: ttsSpeed, cycleSpeed: cycleTtsSpeed } = useTtsSpeed();

  const handleSpeak = (msgId: string, textToSpeak: string, customRate?: number) => {
    if (speakingMsgId === msgId && !customRate) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    stopSpeaking();
    setSpeakingMsgId(msgId);
    speakText({
      text: textToSpeak,
      language: curLang,
      rate: customRate ?? getStoredTtsSpeed(),
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null)
    });
  };

  const handleCycleSpeed = (_msgId?: string, msgText?: string) => {
    const nextSpeed = cycleTtsSpeed();
    if (speakingMsgId) {
      // Continue from the word being spoken instead of restarting the message
      if (resumeSpeakingAtRate(nextSpeed)) return;
      const activeMsgId = speakingMsgId;
      const activeMsg = messages.find(m => m.id === activeMsgId);
      const textToSpeak = activeMsg?.text || msgText || '';
      if (textToSpeak) {
        stopSpeaking();
        setTimeout(() => {
          handleSpeak(activeMsgId, textToSpeak, nextSpeed);
        }, 60);
      }
    }
  };

  const triggerShortcutGuide = (guideType: 'brca' | 'lynch' | 'family_tree') => {
    setShowQuickShortcuts(false);
    const guide = GIA_SHORTCUT_GUIDES[curLang]?.[guideType] || GIA_SHORTCUT_GUIDES.en[guideType];

    const userMsg: Message = { id: `user-${Date.now()}`, role: 'user', text: guide.userTitle };
    setMessages(prev => [
      ...prev,
      userMsg,
      {
        id: `guide-${Date.now()}`,
        role: 'ai',
        text: `### ${guide.cardTitle}\n\n${guide.introText}\n\n` + guide.tipsList.map(t => `• ${t}`).join('\n') + `\n\n💡 *${t('gia.askFollowupOrBook', 'Ask Gia any follow-up question or book a counselor below for professional panel ordering.')}*`
      }
    ]);
  };

  useEffect(() => {
    if (isOpen) {
      try {
        const savedRaw = localStorage.getItem(GIA_STORAGE_KEY(user?.id, curLang)) || localStorage.getItem(`mito_gene_ai_${user?.id || 'guest'}_${curLang}`);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw);
          if (saved.messages && saved.messages.length > 0) {
            const firstMsgText = saved.messages[0]?.text || '';
            if (!firstMsgText.includes('Gene')) {
              setMessages(saved.messages);
              setExchangeCount(saved.exchangeCount || 0);
              setQuickReplies(saved.quickReplies || []);
              setCollectedData(saved.collectedData || {});
              return;
            }
          }
        }
      } catch (err) {
        console.error('Error loading saved Gia chat session:', err);
      }
      startChatSession();
    } else {
      stopSpeaking();
      setSpeakingMsgId(null);
    }
  }, [isOpen, curLang]);

  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem(
          GIA_STORAGE_KEY(user?.id, curLang),
          JSON.stringify({ messages, exchangeCount, quickReplies, collectedData })
        );
      } catch (err) {}
    }
  }, [messages, exchangeCount, quickReplies, collectedData, user?.id, curLang]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const startChatSession = () => {
    setExchangeCount(0);
    setCollectedData({});
    stopSpeaking();
    setSpeakingMsgId(null);

    try {
      localStorage.removeItem(`mito_gene_ai_${user?.id || 'guest'}_${curLang}`);
    } catch (e) {}

    const userName = user?.name ? user.name.split(' ')[0] : (curLang === 'ta' ? 'அன்பரே' : curLang === 'te' ? 'మిత్రమా' : curLang === 'kn' ? 'ಸ್ನೇಹಿತರೆ' : curLang === 'hi' ? 'साथी' : 'there');
    const rawGreeting = t('gia.greeting', `Hello {name}, I am **Gia** — your genetic AI counselor at MitoReboot Care.\n\nRoughly **10% of cancers** have an underlying hereditary genetic component. Based on **NCCN v2.2025** and **ASCO 2024 guidelines**, I can help evaluate whether germline genetic testing is recommended for you or your family.\n\nTo begin — are you here because of a **personal cancer diagnosis**, a **family history of cancer**, or **both**?`);
    const greeting = rawGreeting.replace(/\{name\}/g, userName);

    const initialOptions = [
      t('gia.optPersonal', 'Personal cancer diagnosis'),
      t('gia.optFamily', 'Family history only'),
      t('gia.optBoth', 'Both — personal + family history'),
      t('gia.optCancerFree', 'Cancer-free but want to assess risk')
    ];

    setMessages([
      {
        id: 'msg-init-gia',
        role: 'ai',
        text: greeting,
        options: initialOptions
      }
    ]);

    setQuickReplies(initialOptions);
  };

  const restartChatSession = () => {
    try {
      localStorage.removeItem(GIA_STORAGE_KEY(user?.id, curLang));
      localStorage.removeItem(`mito_gene_ai_${user?.id || 'guest'}_${curLang}`);
    } catch (e) {}
    startChatSession();
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    const userMsg: Message = { id: `user-${Date.now()}`, role: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setQuickReplies([]);
    setShowQuickShortcuts(false);
    setIsTyping(true);

    const newCount = exchangeCount + 1;
    setExchangeCount(newCount);

    // Update collected history keywords
    const updatedData = { ...collectedData };
    const lower = text.toLowerCase();
    if (lower.includes('personal') || lower.includes('family')) updatedData.status = text;
    if (lower.includes('breast') || lower.includes('ovarian') || lower.includes('colon') || lower.includes('prostate') || lower.includes('pancreatic')) {
      updatedData.cancers = [...(updatedData.cancers || []), text];
    }
    setCollectedData(updatedData);

    // Save Habit log into DB ONCE per assessment session so damage calculation is recorded
    if (!collectedData.status && token && apiUrl) {
      try {
        const lowerText = text.toLowerCase();
        const isNeg = lowerText.includes('no family') || lowerText.includes('no history') || lowerText.includes('none') || lowerText.includes('no cancer') || lowerText.includes('neither') || lowerText.includes('negative') || lowerText.startsWith('no');
        const hasGeneticLink = !isNeg && (lowerText.includes('personal') || lowerText.includes('family') || lowerText.includes('both') || lowerText.includes('breast') || lowerText.includes('ovarian') || lowerText.includes('colorectal') || lowerText.includes('cancer'));
        
        HabitsService.logHabit(apiUrl, token, 'Genetic', {
          geneticLink: hasGeneticLink,
          score: hasGeneticLink ? -1 : 0,
          choice: text,
          source: 'ai_gia'
        }).catch(e => console.error('Error saving AI genetic habit log:', e));
      } catch (e) {}
    }

    try {
      const res = await apiFetch(`${apiUrl}/ai/genetic-risk-chat`, {
        timeoutMs: 180000, // AI / large-payload request: allow longer than the 20s default
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: text,
          language: curLang,
          exchangeCount: newCount,
          history: messages.map(m => ({ role: m.role, content: m.text }))
        })
      });

      let replyText = '';
      let responseOptions: string[] | undefined = undefined;

      if (res.ok) {
        const data = await res.json();
        replyText = data.reply || data.message;
        if (Array.isArray(data.options) && data.options.length > 0) {
          responseOptions = data.options;
        }
      } else {
        replyText = getGuidedOncogeneticReplyFallback(newCount, curLang);
        responseOptions = getGuidedQuickRepliesFallback(newCount, curLang);
      }

      setIsTyping(false);
      const isFinal = newCount >= 5 || replyText.includes('RECOMMENDED') || replyText.includes('indicated') || replyText.includes('Gene Panel') || replyText.includes('பரிந்துரைக்கப்படுகிறது') || replyText.includes('ಶಿಫಾರಸು') || replyText.includes('सिफारिश') || replyText.includes('సిఫార్సు');

      const optionsForStep = !isFinal ? (responseOptions || getGuidedQuickRepliesFallback(newCount, curLang)) : undefined;

      setMessages(prev => [
        ...prev,
        { id: `ai-${Date.now()}`, role: 'ai', text: replyText, isAssessment: isFinal, options: optionsForStep }
      ]);

      if (!isFinal && optionsForStep) {
        setQuickReplies(optionsForStep);
      }

    } catch (err) {
      console.error(err);
      setIsTyping(false);
      const fallbackReply = getGuidedOncogeneticReplyFallback(newCount, curLang);
      const isFinal = newCount >= 5;
      const optionsForStep = !isFinal ? getGuidedQuickRepliesFallback(newCount, curLang) : undefined;

      setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'ai', text: fallbackReply, isAssessment: isFinal, options: optionsForStep }]);
      if (!isFinal && optionsForStep) setQuickReplies(optionsForStep);
    }
  };

  if (!isOpen) return null;

  // Identify ID of the latest AI message in the conversation
  const aiMessages = messages.filter(m => m.role === 'ai');
  const latestAiMsgId = aiMessages.length > 0 ? aiMessages[aiMessages.length - 1].id : null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 dark:bg-slate-950 flex flex-col h-full w-full overflow-hidden font-sans animate-in fade-in slide-in-from-bottom-6 duration-300 text-slate-800 dark:text-slate-100">

      {/* Header — solid Gia teal band */}
      <div
        className="bg-teal-600 dark:bg-teal-700 text-white px-4 pb-3 flex items-center justify-between gap-3 shrink-0"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-2xl bg-white flex items-center justify-center text-lg shrink-0">
            🧬
          </div>
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold leading-tight truncate">
              Gia · {t('gia.geneticAiCounselor', 'Genetic AI Counselor')}
            </h3>
            <p className="text-xs text-white/80 flex items-center gap-1.5 mt-0.5 truncate">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0"></span>
              <span className="truncate">{t('gia.guidelinesAdherence', 'NCCN v2.2025 & ASCO 2024 Guidelines')}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={restartChatSession}
            className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
            title={t('gia.restartAssessment', 'Restart')}
          >
            <RefreshCw className="h-4 w-4" />
            <span className="sr-only">{t('gia.restartAssessment', 'Restart')}</span>
          </button>

          <button
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
            aria-label={t('common.close', 'Close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Guidelines info row */}
      <div className="bg-teal-50 dark:bg-teal-950/30 border-b border-teal-100 dark:border-teal-900/50 px-4 py-2 flex items-center gap-2 text-xs text-teal-800 dark:text-teal-200 shrink-0">
        <FileText className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
        <span className="truncate">{t('gia.guidelines', 'Guidelines: NCCN v2.2025 · ASCO 2024 · SEOM Oncogenetics')}</span>
      </div>

      {/* Message Container */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 bg-slate-50 dark:bg-slate-950 scrollbar-thin">
        {messages.map(msg => (
          <div key={msg.id} className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'ai' && (
              <div className="h-8 w-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-sm shrink-0 mt-0.5">
                🧬
              </div>
            )}

            <div className={`max-w-[85%] min-w-0 ${msg.role === 'user' ? '' : 'flex-1'}`}>
            <div className={`${
              msg.role === 'user'
                ? 'bg-teal-600 text-white rounded-2xl rounded-tr-md px-4 py-3 text-[15px] leading-relaxed'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-2xl rounded-tl-md px-4 py-3 text-[15px] leading-relaxed'
            }`}>
              <div className="flex items-start justify-between gap-2">
                {msg.text && (
                  <div
                    className="space-y-1.5 flex-1 [&_h3]:text-[15px] [&_h3]:font-semibold [&_h3]:text-teal-700 dark:[&_h3]:text-teal-300 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-4"
                    dangerouslySetInnerHTML={{
                      __html: escapeHtml(msg.text)
                        .replace(/### (.*)/g, '<h3>$1</h3>')
                        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                        .replace(/\n/g, '<br />')
                    }}
                  />
                )}
              </div>

              {/* Inline Option Buttons Directly Below Question */}
              {msg.role === 'ai' && (() => {
                const isLatestAi = msg.id === latestAiMsgId;
                const optionsToDisplay = (msg.options && msg.options.length > 0)
                  ? msg.options
                  : (isLatestAi && quickReplies && quickReplies.length > 0 ? quickReplies : undefined);

                if (!optionsToDisplay || optionsToDisplay.length === 0) return null;

                return (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 animate-in fade-in duration-200">
                    <p className="text-xs text-slate-500 dark:text-slate-400 lowercase first-letter:uppercase">
                      {t('gia.selectOptionToReply', 'SELECT AN OPTION TO REPLY:')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {optionsToDisplay.map((opt, oIdx) => (
                        <button
                          key={oIdx}
                          disabled={!isLatestAi || isTyping}
                          onClick={() => handleSendMessage(opt)}
                          className={`min-h-10 px-4 py-2 rounded-full text-[13px] font-medium transition-colors border text-center active:scale-95 ${
                            isLatestAi && !isTyping
                              ? 'bg-white dark:bg-slate-900 border-teal-200 dark:border-teal-800/70 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 cursor-pointer'
                              : 'bg-slate-50 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 cursor-not-allowed opacity-60'
                          }`}
                        >
                          <span>{opt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Structured Next Steps Actions Card */}
              {msg.isAssessment && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2.5">
                      <span className="h-8 w-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                      </span>
                      <span>{t('recommendedNextSteps')}</span>
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t('gia.assessmentNextStepsDesc', "A genetic counselor will review your full pedigree, order the precise multi-gene panel, and interpret findings for your family's prevention plan.")}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => {
                          onClose();
                          onBookAppointment?.('Genetic Counselor Consultation');
                        }}
                        className="h-11 px-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Calendar className="h-4 w-4" /> {t('bookGeneticCounselor')}
                      </button>

                      <button
                        onClick={() => {
                          onClose();
                          onNavigateToShop?.('Genetic');
                        }}
                        className="h-11 px-3 bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800/70 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="h-4 w-4" /> {t('browseGeneTestingKits')}
                      </button>
                    </div>
                  </div>

                  {/* Preparation Checklist */}
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-3.5 text-[13px] space-y-1.5 text-amber-900 dark:text-amber-200">
                    <span className="font-semibold block text-amber-800 dark:text-amber-300">
                      {t('gia.whatToPrepare', '💡 What to prepare for your consultation:')}
                    </span>
                    <ul className="list-disc pl-4 space-y-1">
                      <li>{t('nextStepsItem1')}</li>
                      <li>{t('nextStepsItem2')}</li>
                      <li>{t('nextStepsItem3')}</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Per-message speak / speed controls */}
            {msg.role === 'ai' && msg.text && (
              <div className="flex items-center gap-1 mt-1 ml-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCycleSpeed(msg.id, msg.text);
                  }}
                  className="h-7 px-2 rounded-full text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-teal-600 dark:hover:text-teal-400 transition-colors cursor-pointer active:scale-95"
                  title={t('common.playbackSpeed', 'Hearing Speed (Tap to cycle)')}
                >
                  {ttsSpeed}x
                </button>
                <button
                  onClick={() => handleSpeak(msg.id, msg.text)}
                  className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-teal-600 dark:hover:text-teal-400 transition-colors cursor-pointer"
                  title={speakingMsgId === msg.id ? t('common.stopAudio', 'Stop Audio') : t('common.listenAudio', 'Listen')}
                >
                  {speakingMsgId === msg.id ? (
                    <VolumeX className="h-4 w-4 text-rose-500" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            )}
            </div>
          </div>
        ))}

        {/* Typing Indicator */}
        {isTyping && (
          <div className="flex gap-2.5 items-center">
            <div className="h-8 w-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center text-sm shrink-0">
              🧬
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-tl-md px-4 py-3 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce"></span>
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce [animation-delay:0.4s]"></span>
            </div>
          </div>
        )}

        <div ref={chatBottomRef} />
      </div>

      {/* Quick Shortcuts Drawer */}
      {showQuickShortcuts && (
        <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 animate-in slide-in-from-bottom-2 duration-200 shrink-0 max-h-80 overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('gia.quickToolsTitle', "Gia's Genetic Counseling Quick Tools")}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickShortcuts(false)}
              className="h-8 px-3 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {t('common.close')}
            </button>
          </div>

          <div className="space-y-4">
            {/* Section 1: Hereditary Risk Checkers */}
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-2">
                {t('gia.highRiskSyndromeGuides', '🧬 High-Risk Syndrome Guides')}
              </span>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => triggerShortcutGuide('brca')}
                  className="w-full px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    <span>{t('promptBrcaRisk')}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('gia.brcaDesc', 'Hereditary breast & ovarian cancer red flags')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => triggerShortcutGuide('lynch')}
                  className="w-full px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    <span>{t('promptLynchCheck')}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('gia.lynchDesc', 'Colorectal & uterine hereditary risk factors')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => triggerShortcutGuide('family_tree')}
                  className="w-full px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    <span>{t('prompt3GenPedigree')}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('gia.pedigreeDesc', 'How to prepare family medical history tree')}
                  </div>
                </button>
              </div>
            </div>

            {/* Section 2: Fast Topic Jumps */}
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-2">
                {t('gia.jumpToQuestion', '⚡ Jump to Specific Genetic Question')}
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: `🧬 ${t('gia.jumpPanelTest', 'What panel test do I need?')}`, text: t('gia.jumpPanelTestPrompt', 'Which multi-gene panel testing should I consider based on my family tree?') },
                  { label: `🛡️ ${t('gia.jumpGinaProtection', 'Genetic Discrimination Protection (GINA)')}`, text: t('gia.jumpGinaProtectionPrompt', 'Explain genetic discrimination protection laws and health insurance implications.') },
                  { label: `🧪 ${t('gia.jumpDtcVsClinical', 'Direct-to-Consumer vs Clinical Gene Testing')}`, text: t('gia.jumpDtcVsClinicalPrompt', 'What is the difference between 23andMe DTC tests and clinical diagnostic germline testing?') },
                  { label: `🩺 ${t('gia.jumpVariantMeaning', 'Pathogenic Variant Meaning')}`, text: t('gia.jumpVariantMeaningPrompt', 'What is a Variant of Uncertain Significance (VUS) vs Pathogenic Mutation?') }
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setShowQuickShortcuts(false);
                      handleSendMessage(item.text);
                    }}
                    className="min-h-10 px-4 py-2 rounded-full border border-teal-200 dark:border-teal-800/70 bg-white dark:bg-slate-900 text-[13px] font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 3: Direct Specialist & Shop Actions */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowQuickShortcuts(false);
                  onClose();
                  onBookAppointment?.('Genetic Counselor Consultation');
                }}
                className="h-10 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Calendar className="h-4 w-4" />
                <span>{t('bookGeneticCounselor')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowQuickShortcuts(false);
                  onClose();
                  onNavigateToShop?.('Genetic');
                }}
                className="h-10 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-[13px] font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <span>{t('browseGeneTestingKits')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div
        className="px-3 pt-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          {/* Shortcuts Button */}
          <button
            type="button"
            onClick={() => setShowQuickShortcuts(prev => !prev)}
            className={`h-11 px-3 rounded-xl flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer border text-xs font-medium ${
              showQuickShortcuts
                ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-300 dark:border-teal-800 text-teal-700 dark:text-teal-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title={t('gia.shortcuts', 'Shortcuts')}
          >
            <Zap className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{t('gia.shortcuts', 'Shortcuts')}</span>
          </button>

          {/* Text Input */}
          <div className="relative flex-1 flex items-center h-11 bg-slate-100 dark:bg-slate-800 border border-transparent focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:border-teal-300 dark:focus-within:border-teal-700 rounded-xl transition-colors min-w-0">
            <Dna className="h-4 w-4 text-teal-500 ml-3 shrink-0" />
            <input
              type="text"
              placeholder={t('gia.inputPlaceholder', "Ask Gia about cancer genes, guidelines, or risk...")}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 min-w-0 h-full bg-transparent border-none px-2.5 text-[15px] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isTyping || !inputText.trim()}
            className="h-11 w-11 rounded-xl bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center mt-2 leading-snug">
          {t('gia.disclaimer', 'Gia is an AI educational counselor — not a substitute for clinical genetics consultation.')}
        </p>
      </div>
    </div>
  );
};
