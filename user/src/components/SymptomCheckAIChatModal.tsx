import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Stethoscope, Calendar, Volume2, VolumeX, ShieldAlert, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { RoboAvatar } from './RoboAvatar';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SYMPTOM_QUESTIONS, SPECIALIST_MAP, getStoredSymptomCheckins, reconstructAnswers } from '../screens/HabitScreens/SymptomCheckinScreen';
import { speakText, stopSpeaking, useTtsSpeed, getStoredTtsSpeed, resumeSpeakingAtRate } from '../utils/ttsHelper';
import { escapeHtml } from '../utils/sanitizeHtml';

interface SymptomCheckAIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  answers?: Record<string, 'yes' | 'no' | 'na'>;
  latestScore?: number;
  onBookAppointment?: (reason?: string) => void;
}

interface Message {
  id: string;
  role: 'ai' | 'user';
  text: string;
  options?: string[];
  showActions?: boolean;
}

const formatMessageText = (raw: string): string => {
  if (!raw) return '';
  return escapeHtml(raw)
    .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-slate-900 dark:text-white">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
    .replace(/\n/g, '<br />');
};

export const SymptomCheckAIChatModal: React.FC<SymptomCheckAIChatModalProps> = ({
  isOpen,
  onClose,
  answers,
  latestScore,
  onBookAppointment
}) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Helper to get freshest answers and score
  const getFreshestData = () => {
    const storedCheckins = getStoredSymptomCheckins();
    const latestCheckin = storedCheckins.length > 0 ? storedCheckins[storedCheckins.length - 1] : null;
    const resolvedAnswers = (answers && Object.keys(answers).length > 0)
      ? answers
      : (latestCheckin ? reconstructAnswers(latestCheckin) : {});

    const yesQuestions = SYMPTOM_QUESTIONS.filter(q => resolvedAnswers[q.id] === 'yes');
    const effectiveScore = latestScore !== undefined
      ? latestScore
      : (latestCheckin ? latestCheckin.score : yesQuestions.length);

    return { resolvedAnswers, yesQuestions, effectiveScore, hasStored: !!latestCheckin || Object.keys(resolvedAnswers).length > 0 };
  };

  const { effectiveScore: score } = getFreshestData();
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
      text: textToSpeak.replace(/\*\*/g, '').replace(/•/g, '').trim(),
      language,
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

  const handleConsultSpecialist = () => {
    if (onBookAppointment) {
      onClose();
      onBookAppointment('cancer_specialist');
    }
  };

  const initGreeting = () => {
    const { resolvedAnswers, yesQuestions, effectiveScore, hasStored } = getFreshestData();

    let initialText = '';
    const initialOptions = [
      t('symptomCheck.aiQWhy3Weeks', 'Why is 3 weeks the critical timeline?'),
      t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?'),
      t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?'),
      t('symptomCheck.aiQReviewMine', 'Review my logged symptoms with me')
    ];

    const userName = user?.name ? user.name : '';

    if (effectiveScore > 0) {
      const symptomNames = yesQuestions.slice(0, 3).map(q => t(`symptomCheck.q_${q.id}_title`, q.t)).join(', ');
      initialText = t(
        'symptomCheck.aiGreetingYes',
        { name: userName, score: effectiveScore, symptoms: symptomNames }
      );
    } else if (hasStored && Object.keys(resolvedAnswers).length > 0) {
      initialText = t(
        'symptomCheck.aiGreetingClear',
        { name: userName }
      );
    } else {
      initialText = t(
        'symptomCheck.aiGreetingFresh',
        { name: userName }
      );
    }

    setMessages([
      {
        id: `msg-init-${Date.now()}`,
        role: 'ai',
        text: initialText,
        options: initialOptions,
        showActions: effectiveScore > 0
      }
    ]);
  };

  const handleRestartChat = () => {
    stopSpeaking();
    setSpeakingMsgId(null);
    initGreeting();
  };

  // Build initial greeting
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    initGreeting();
  }, [isOpen, language, answers, latestScore]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const generateAIResponse = (userQuestion: string): { reply: string; showActions: boolean; options?: string[] } => {
    const { yesQuestions: currentYesQuestions, effectiveScore } = getFreshestData();
    const qLower = userQuestion.toLowerCase().trim();

    // 1. Why 3 weeks?
    const optWhy = t('symptomCheck.aiQWhy3Weeks', 'Why is 3 weeks the critical timeline?').toLowerCase();
    if (
      userQuestion.trim() === t('symptomCheck.aiQWhy3Weeks') ||
      qLower === optWhy ||
      qLower.includes('3 week') ||
      qLower.includes('why') ||
      qLower.includes('timeline') ||
      qLower.includes('காலம்') ||
      qLower.includes('3 வாரம்') ||
      qLower.includes('3 வாரங்கள்') ||
      qLower.includes('3 सप्ताह') ||
      qLower.includes('3 ವಾರ') ||
      qLower.includes('3 వారాలు') ||
      qLower.includes('ஏன்') ||
      qLower.includes('क्यों') ||
      qLower.includes('ಏಕೆ') ||
      qLower.includes('ఎందుకు')
    ) {
      return {
        reply: t('symptomCheck.aiAnsWhy3Weeks'),
        showActions: effectiveScore > 0,
        options: [
          t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?'),
          t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?')
        ]
      };
    }

    // 2. Which specialist?
    const optSpec = t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?').toLowerCase();
    if (
      userQuestion.trim() === t('symptomCheck.aiQWhichSpec') ||
      qLower === optSpec ||
      qLower.includes('specialist') ||
      qLower.includes('doctor') ||
      qLower.includes('மருத்துவர்') ||
      qLower.includes('நிபுணர்') ||
      qLower.includes('डॉक्टर') ||
      qLower.includes('विशेषज्ञ') ||
      qLower.includes('ತಜ್ಞ') ||
      qLower.includes('ವೈದ್ಯ') ||
      qLower.includes('నిపుణు') ||
      qLower.includes('వైద్యు')
    ) {
      if (currentYesQuestions.length > 0) {
        const specs = currentYesQuestions
          .map(q => `• **${t(`symptomCheck.q_${q.id}_title`, q.t)}** → ${t(`symptomCheck.spec_${q.id}`, SPECIALIST_MAP[q.id] || 'Specialist')}`)
          .join('\n');
        return {
          reply: t('symptomCheck.aiAnsSpecList', { list: specs }),
          showActions: true,
          options: [
            t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?'),
            t('symptomCheck.aiQWhy3Weeks', 'Why is 3 weeks the critical timeline?')
          ]
        };
      }
      return {
        reply: t('symptomCheck.aiAnsSpecGeneral'),
        showActions: true
      };
    }

    // 3. Review my logged symptoms
    const optReview = t('symptomCheck.aiQReviewMine', 'Review my logged symptoms with me').toLowerCase();
    if (
      userQuestion.trim() === t('symptomCheck.aiQReviewMine') ||
      qLower === optReview ||
      qLower.includes('review') ||
      qLower.includes('logged') ||
      qLower.includes('my symptom') ||
      qLower.includes('என்') ||
      qLower.includes('மதிப்பாய்வு') ||
      qLower.includes('பதிவு') ||
      qLower.includes('समीक्षा') ||
      qLower.includes('ದಾಖಲಾದ') ||
      qLower.includes('ಸಮೀಕ್ಷೆ') ||
      qLower.includes('సమీక్ష')
    ) {
      if (currentYesQuestions.length === 0) {
        return {
          reply: t('symptomCheck.aiAnsNoSymptomsLogged'),
          showActions: false
        };
      }
      const list = currentYesQuestions
        .map((q, i) => `${i + 1}. **${t(`symptomCheck.q_${q.id}_title`, q.t)}**\n   ${t(`symptomCheck.q_${q.id}_desc`, q.h)}${q.red === 1 ? ` — *(⚠️ ${t('symptomCheck.priorityReview', 'Priority Review')})*` : ''}`)
        .join('\n\n');
      return {
        reply: t('symptomCheck.aiAnsReviewList', { score: effectiveScore, list }),
        showActions: true,
        options: [
          t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?'),
          t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?')
        ]
      };
    }

    // 4. What to tell doctor?
    const optTell = t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?').toLowerCase();
    if (
      userQuestion.trim() === t('symptomCheck.aiQWhatToTell') ||
      qLower === optTell ||
      qLower.includes('tell') ||
      qLower.includes('prepare') ||
      qLower.includes('visit') ||
      qLower.includes('சொல்ல') ||
      qLower.includes('கேட்க') ||
      qLower.includes('बताएं') ||
      qLower.includes('ಹೇಳಬೇಕು') ||
      qLower.includes('చెప్పాలి')
    ) {
      return {
        reply: t('symptomCheck.aiAnsWhatToTell'),
        showActions: true,
        options: [
          t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?'),
          t('symptomCheck.aiQWhy3Weeks', 'Why is 3 weeks the critical timeline?')
        ]
      };
    }

    // 5. Persistent headache
    if (
      qLower.includes('headache') ||
      qLower.includes('head ache') ||
      qLower.includes('தலைவலி') ||
      qLower.includes('सिरदर्द') ||
      qLower.includes('ತಲೆನೋವು') ||
      qLower.includes('తలనొప్పి')
    ) {
      return {
        reply: t('symptomCheck.aiAnsHeadache'),
        showActions: true,
        options: [
          t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?'),
          t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?')
        ]
      };
    }

    // Default medical AI screening response
    return {
      reply: t('symptomCheck.aiAnsDefault'),
      showActions: effectiveScore > 0,
      options: [
        t('symptomCheck.aiQWhy3Weeks', 'Why is 3 weeks the critical timeline?'),
        t('symptomCheck.aiQWhichSpec', 'Which specialist should I consult?'),
        t('symptomCheck.aiQWhatToTell', 'What should I tell my doctor?')
      ]
    };
  };

  const handleSendMessage = (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      text
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    setTimeout(() => {
      const { reply, showActions, options } = generateAIResponse(text);
      const aiMsg: Message = {
        id: `ai-${Date.now()}`,
        role: 'ai',
        text: reply,
        showActions,
        options
      };
      setMessages(prev => [...prev, aiMsg]);
      setIsTyping(false);
    }, 600);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl bg-slate-50 dark:bg-slate-950 sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-xl flex flex-col overflow-hidden h-[92vh] sm:h-[680px] max-h-[100dvh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header — solid cyan band */}
        <div className="bg-cyan-600 dark:bg-cyan-700 text-white shrink-0">
          {/* Mobile top pull indicator */}
          <div className="pt-2.5 pb-1 flex justify-center sm:hidden">
            <div className="w-10 h-1.5 bg-white/40 rounded-full" />
          </div>

          <div className="px-4 pb-3 pt-1 sm:pt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Robot Avatar */}
              <div className="h-10 w-10 rounded-2xl bg-white flex items-center justify-center shrink-0 overflow-hidden">
                <RoboAvatar size={34} isSpeaking={!!speakingMsgId} />
              </div>

              {/* Name + Specialty & Status */}
              <div className="min-w-0">
                <h3 className="text-[16px] font-semibold leading-tight truncate">
                  {t('symptomCheck.aiAssistantName', 'Mito')} · {t('symptomCheck.aiBadge', 'Clinical AI')}
                </h3>
                <p className="text-xs text-white/80 flex items-center gap-1.5 mt-0.5 truncate">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                  <span className="truncate">{t('symptomCheck.aiModalTitle', 'Symptom Screening AI Specialist')}</span>
                </p>
              </div>
            </div>

            {/* Action Buttons: Restart & Close */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleRestartChat}
                className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center text-white transition-colors cursor-pointer"
                title={t('common.reset', 'Restart Chat')}
                aria-label={t('common.reset', 'Restart Chat')}
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                onClick={onClose}
                className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center text-white transition-colors cursor-pointer"
                aria-label={t('common.close', 'Close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Clinical status row */}
        {score > 0 ? (
          <div className="bg-rose-50 dark:bg-rose-950/30 border-b border-rose-100 dark:border-rose-900/50 px-4 py-2 flex items-center justify-between gap-2 text-xs font-medium text-rose-800 dark:text-rose-200 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="truncate">{t('symptomCheck.reportedCount', { count: score })}</span>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 shrink-0">
              {score} {t('symptomCheck.flagged', 'Flagged')}
            </span>
          </div>
        ) : (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-900/50 px-4 py-2 flex items-center justify-between gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{t('symptomCheck.allClearNoSymptoms', 'All Clear · 0 Symptoms Reported')}</span>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 shrink-0">
              {t('symptomCheck.verified', 'Verified')}
            </span>
          </div>
        )}

        {/* Chat messages body */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 bg-slate-50 dark:bg-slate-950">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'ai' && (
                <div className="h-8 w-8 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 flex items-center justify-center shrink-0 mt-0.5">
                  <Stethoscope className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                </div>
              )}

              <div className={`flex flex-col min-w-0 max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start flex-1'}`}>
                <div
                  className={`px-4 py-3 text-[15px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-cyan-600 text-white rounded-2xl rounded-tr-md'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-2xl rounded-tl-md border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div
                    className="space-y-1.5 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: formatMessageText(msg.text)
                    }}
                  />
                </div>

                {/* AI voice readout — ghost controls under the bubble */}
                {msg.role === 'ai' && (
                  <div className="mt-1 ml-1 flex items-center gap-1 text-xs">
                    {/* Hearing speed selector */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCycleSpeed(msg.id, msg.text);
                      }}
                      className="h-7 px-2 rounded-full font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer active:scale-95"
                      title={t('common.playbackSpeed', 'Hearing Speed (Tap to cycle)')}
                    >
                      {ttsSpeed}x
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeak(msg.id, msg.text)}
                      className="h-7 px-2 rounded-full inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer active:scale-95 transition-colors"
                    >
                      {speakingMsgId === msg.id ? (
                        <>
                          <VolumeX className="w-4 h-4 text-rose-500" />
                          <span className="text-rose-600 dark:text-rose-400">{t('common.stop', 'Stop')}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          <span>{t('common.listen', 'Listen')}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* In-Chat Specialist Actions Card */}
                {msg.showActions && (
                  <div className="w-full mt-2.5 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-start gap-2.5 text-slate-800 dark:text-slate-100 text-sm font-medium">
                      <span className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      </span>
                      <span className="leading-snug pt-1">{t('symptomCheck.yesWarning', 'If Yes to any symptom, consult a specialist for thorough evaluation.')}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        onClick={handleConsultSpecialist}
                        className="flex-1 min-h-11 py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors active:scale-[0.98]"
                      >
                        <Stethoscope className="w-4 h-4" />
                        <span>{t('symptomCheck.consultSpecialist', 'Consult a cancer specialist in your town')}</span>
                      </button>
                      {onBookAppointment && (
                        <button
                          onClick={() => {
                            onClose();
                            onBookAppointment('symptom_checkin');
                          }}
                          className="flex-1 min-h-11 py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-800/70 text-cyan-700 dark:text-cyan-300 font-semibold text-sm flex items-center justify-center gap-1.5 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 cursor-pointer transition-colors"
                        >
                          <Calendar className="w-4 h-4" />
                          <span>{t('symptomCheck.bookApptInApp', 'Book In App')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Quick Prompt Pills */}
                {msg.options && msg.options.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {msg.options.map((opt, oIdx) => (
                      <button
                        key={oIdx}
                        onClick={() => handleSendMessage(opt)}
                        className="min-h-10 px-4 py-2 rounded-full border border-cyan-200 dark:border-cyan-800/70 bg-white dark:bg-slate-900 text-[13px] font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 transition-colors cursor-pointer text-left"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 flex items-center justify-center shrink-0">
                <Stethoscope className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-tl-md px-4 py-2.5 flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" />
                <span>{t('symptomCheck.aiThinking', 'Analyzing clinical warning criteria...')}</span>
              </div>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Input bar */}
        <div className="px-3 pt-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 pb-[calc(env(safe-area-inset-bottom,8px)+12px)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t('symptomCheck.aiInputPlaceholder', 'Ask anything about these 12 symptoms or specialists...')}
              className="flex-1 min-w-0 h-11 text-[15px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-cyan-300 dark:focus:border-cyan-700 transition-colors"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="h-11 w-11 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer active:scale-95"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center mt-2 leading-snug">
            {t('symptomCheck.aiDisclaimer', 'AI guide for early detection education · In case of medical emergency, seek urgent care.')}
          </p>
        </div>
      </div>
    </div>
  );
};
