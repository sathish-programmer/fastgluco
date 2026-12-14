import React, { useState, useEffect, useRef } from 'react';
import { X, Send, HeartHandshake, Calendar, RefreshCw, Moon, PhoneCall, Zap, Volume2, VolumeX, HeartPulse } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { HabitsService } from '../services/habitsService';
import {
  normalizeLang,
  MIA_SPECIFIC_TIPS,
  getGuidedReplyFallback,
  getStepQuickRepliesFallback,
  getSpecialistCardDataLocalized,
  getShortcutExerciseDataLocalized,
  detectIssueKeyMultilingual
} from '../data/miaData';
import { speakText, stopSpeaking, useTtsSpeed, getStoredTtsSpeed, resumeSpeakingAtRate } from '../utils/ttsHelper';
import { escapeHtml } from '../utils/sanitizeHtml';
import { apiFetch } from '../utils/apiFetch';

interface DeStressAIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'stress' | 'sleep';
  initialCategory?: string;
  onBookAppointment?: (reason: string) => void;
}

interface Message {
  id: string;
  role: 'ai' | 'user';
  text: string;
  options?: string[];
  isLifestyleCard?: boolean;
  lifestyleData?: {
    title: string;
    intro?: string;
    tips: string[];
    outro: string;
  };
  isFollowupCard?: boolean;
  isContinueCard?: boolean;
  isSpecialistCard?: boolean;
  specialistData?: {
    title: string;
    body: string;
    primaryBtnLabel: string;
    primaryReason: string;
    secondaryBtnLabel?: string;
    secondaryReason?: string;
  };
}

const MIA_STORAGE_KEY = (userId?: string, lang: string = 'en') => `mito_mia_state_${userId || 'guest'}_${lang}`;
const MIA_FOLLOWUP_KEY = (userId?: string, lang: string = 'en') => `mr_mia_followup_${userId || 'guest'}_${lang}`;

export const DeStressAIChatModal: React.FC<DeStressAIChatModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'stress',
  initialCategory = 'general',
  onBookAppointment
}) => {
  const { apiUrl, token, user } = useAuth();
  const { t, language } = useLanguage();
  const curLang = normalizeLang(language);

  const [mode, setMode] = useState<'stress' | 'sleep'>(initialMode);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [exchangeCount, setExchangeCount] = useState<number>(0);
  const [identifiedIssue, setIdentifiedIssue] = useState<string>(initialCategory);
  const [, setLifestyleGiven] = useState<boolean>(false);
  const [followupShown, setFollowupShown] = useState<boolean>(false);
  const [phase, setPhase] = useState<'identify' | 'lifestyle' | 'followup' | 'continue' | 'specialist'>('identify');
  const [activeQuickReplies, setActiveQuickReplies] = useState<string[]>([]);
  const [showQuickShortcuts, setShowQuickShortcuts] = useState<boolean>(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      // Check saved followup state
      try {
        const savedFollowup = localStorage.getItem(MIA_FOLLOWUP_KEY(user?.id, curLang));
        if (savedFollowup) {
          const parsed = JSON.parse(savedFollowup);
          const hoursAgo = (Date.now() - (parsed.ts || 0)) / 3600000;
          if (parsed.awaitingFollowup && hoursAgo >= 18) {
            setMode(parsed.mode || 'stress');
            setIdentifiedIssue(parsed.issue || 'general');
            showReturningUserFlow(parsed);
            return;
          }
        }
      } catch (err) {}

      startChatSession(initialMode);
    } else {
      stopSpeaking();
      setSpeakingMsgId(null);
    }
  }, [isOpen, curLang]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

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
      const textToSpeak = activeMsg ? (activeMsg.text || activeMsg.lifestyleData?.intro || '') : (msgText || '');
      if (textToSpeak) {
        stopSpeaking();
        setTimeout(() => {
          handleSpeak(activeMsgId, textToSpeak, nextSpeed);
        }, 60);
      }
    }
  };

  const showReturningUserFlow = (savedData: any) => {
    setExchangeCount(4);
    setLifestyleGiven(true);
    setFollowupShown(true);
    setPhase('followup');

    const greeting = curLang === 'ta'
      ? `மீண்டும் வருக 💙 உங்களை நினைத்துக் கொண்டிருந்தேன். நேற்று நாம் பேசிய **${savedData.issueLabel || 'உங்கள் நல்வாழ்வு'}** அடிப்படையில் 4 தனிப்பயனாக்கப்பட்ட வாழ்க்கைமுறை படிகளை பரிந்துரைத்தேன்.\n\nநேற்றைய தினத்துடன் ஒப்பிடும்போது இன்று நீங்கள் எப்படி உணர்கிறீர்கள்?`
      : curLang === 'kn'
      ? `ಮರಳಿ ಸ್ವಾಗತ 💙 ನಿಮ್ಮ ಬಗ್ಗೆ ಯೋಚಿಸುತ್ತಿದ್ದೆ. ನಿನ್ನೆ ನಾವು ಚರ್ಚಿಸಿದ **${savedData.issueLabel || 'ನಿಮ್ಮ ಕ್ಷೇಮ'}** ಆಧಾರದ ಮೇಲೆ 4 ಜೀವನಶೈಲಿ ಕ್ರಮಗಳನ್ನು ಸೂಚಿಸಿದ್ದೆ.\n\nನಿನ್ನೆಗೆ ಹೋಲಿಸಿದರೆ ಇಂದು ನಿಮಗೆ ಹೇಗನಿಸುತ್ತಿದೆ?`
      : curLang === 'hi'
      ? `पुनः स्वागत है 💙 मैं आपके बारे में ही सोच रही थी। कल हमने **${savedData.issueLabel || 'आपकी सेहत'}** के बारे में बात की थी और 4 उपाय सुझाए थे।\n\nकल की तुलना में आज आप कैसा महसूस कर रहे हैं?`
      : curLang === 'te'
      ? `తిరిగి స్వాగతం 💙 నేను మీ గురించే ఆలోచిస్తున్నాను. నిన్న మనం చర్చించిన **${savedData.issueLabel || 'మీ శ్రేయస్సు'}** ఆధారంగా 4 జీవనశైలి మార్పులను సూచించాను.\n\nనిన్నటితో పోలిస్తే ఈ రోజు మీరు ఎలా ఉన్నారు?`
      : `Welcome back 💙 I've been thinking about you. Yesterday we talked about what was going on with **${savedData.issueLabel || 'your wellbeing'}** and I suggested 4 personalized steps to try.\n\nHow are you feeling today compared to yesterday?`;

    const options = [
      t('mia.returningBetter', 'I feel noticeably better'),
      t('mia.returningSame', 'About the same — no real change'),
      t('mia.returningWorse', 'I feel worse actually'),
      t('mia.returningSome', 'I tried some things but not all')
    ];

    setMessages([
      {
        id: `ret-${Date.now()}`,
        role: 'ai',
        text: greeting,
        options
      }
    ]);
    setActiveQuickReplies(options);
  };

  const startChatSession = (currentMode: 'stress' | 'sleep' = mode) => {
    setMode(currentMode);
    setExchangeCount(0);
    setLifestyleGiven(false);
    setFollowupShown(false);
    setPhase('identify');
    setIdentifiedIssue('general');
    setShowQuickShortcuts(false);
    stopSpeaking();
    setSpeakingMsgId(null);

    if (currentMode === 'stress') {
      const greeting = t('mia.greetingStress', `Hello 💙 I'm **Mia**, your Mental Health AI Expert at Mito Reboot. I can see you're going through a tough time. I want to really understand what's going on for you — not give you generic advice.\n\nWhich of these is weighing on you most right now?`);
      const options = [
        t('mia.worklifeBurnout', 'Work-life balance & burnout'),
        t('mia.relationshipConflict', 'Relationship conflict'),
        t('mia.lossOfLovedOne', 'Loss of a loved one'),
        t('mia.hormonalMoodSwings', 'Premenstrual / hormonal mood swings'),
        t('mia.sexualHealthConcerns', 'Sexual health concerns'),
        t('mia.somethingElse', 'Something else entirely')
      ];
      setMessages([
        {
          id: `msg-init-mia-${Date.now()}`,
          role: 'ai',
          text: greeting,
          options
        }
      ]);
      setActiveQuickReplies(options);
    } else {
      const greeting = t('mia.greetingSleep', `Hello 🌙 I'm **Mia**, your Sleep Health & Mental Wellbeing expert. I'm going to ask a few questions to understand exactly what's affecting your sleep — and then give you targeted advice based on your specific situation.\n\nTo start: how long have you been struggling with sleep, and what happens when you try to sleep?`);
      const options = [
        t('mia.troubleFallingAsleep', 'Trouble falling asleep for weeks'),
        t('mia.fallAsleepWake34am', 'I fall asleep but wake up at 3-4am'),
        t('mia.wakeTooEarly', "I wake too early and can't go back"),
        t('mia.allPoorSleep', 'All of the above — just poor sleep'),
        t('mia.startedRecently', 'Started recently — last few days')
      ];
      setMessages([
        {
          id: `msg-init-mia-sleep-${Date.now()}`,
          role: 'ai',
          text: greeting,
          options
        }
      ]);
      setActiveQuickReplies(options);
    }
  };

  const switchMode = (newMode: 'stress' | 'sleep') => {
    if (newMode === mode) return;
    try {
      localStorage.removeItem(MIA_FOLLOWUP_KEY(user?.id, curLang));
    } catch (e) {}
    startChatSession(newMode);
  };

  const restartChatSession = () => {
    try {
      localStorage.removeItem(MIA_FOLLOWUP_KEY(user?.id, curLang));
      localStorage.removeItem(MIA_STORAGE_KEY(user?.id, curLang));
    } catch (e) {}
    startChatSession(mode);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    const userMsg: Message = { id: `user-${Date.now()}`, role: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setActiveQuickReplies([]);
    setShowQuickShortcuts(false);
    setIsTyping(true);

    const newCount = exchangeCount + 1;
    setExchangeCount(newCount);

    const detectedCat = detectIssueKeyMultilingual(text);
    if (newCount === 1) {
      setIdentifiedIssue(detectedCat);
    }

    // Save Habit log into DB ONCE
    if (newCount === 1 && token && apiUrl) {
      HabitsService.logHabit(apiUrl, token, mode === 'stress' ? 'Stress' : 'Sleep', {
        faceId: 'stressed',
        label: mode === 'stress' ? 'Mental Health AI Check' : 'Sleep Assessment',
        emoji: mode === 'stress' ? '🤍' : '🌙',
        subOption: detectedCat,
        option: text,
        source: 'ai_mia'
      }).catch(e => console.error('Error saving Mia habit log:', e));
    }

    // Handle Followup choices in all 5 languages
    const lower = text.toLowerCase();
    const isBetter = lower.includes('better') || lower.includes('good') || lower.includes('improved') || lower.includes('helped') ||
      lower.includes('நன்று') || lower.includes('மேம்பட்ட') || lower.includes('தேவல') ||
      lower.includes('ಉತ್ತಮ') || lower.includes('ಸುಧಾರಣೆ') ||
      lower.includes('बेहतर') || lower.includes('अच्छा') || lower.includes('सुधार') ||
      lower.includes('మెరుగైన') || lower.includes('నయమైంది') || lower.includes('బాగుంది');

    const isWorse = lower.includes('worse') || lower.includes('same') || lower.includes('no change') || lower.includes('still') || lower.includes('struggling') ||
      lower.includes('மோசம்') || lower.includes('மாற்றமில்லை') || lower.includes('சிரமம்') ||
      lower.includes('ಕೆಟ್ಟ') || lower.includes('ಬದಲಾವಣೆ ಇಲ್ಲ') || lower.includes('ಕಷ್ಟ') ||
      lower.includes('खराब') || lower.includes('कोई बदलाव नहीं') || lower.includes('मुश्किल') ||
      lower.includes('తీవ్రం') || lower.includes('మార్పు లేదు') || lower.includes('కష్టం');

    if (phase === 'followup' || followupShown) {
      if (isBetter && !isWorse) {
        setIsTyping(false);
        setPhase('continue');
        try { localStorage.removeItem(MIA_FOLLOWUP_KEY(user?.id)); } catch (e) {}
        
        const contOpts = curLang === 'ta'
          ? ['நன்றி! நான் தொடர்ந்து செய்வேன்', 'இடைவெளி ஏற்பட்டால் என்ன செய்வது?', 'மேலும் மாற்றங்களை சேர்க்கலாமா?']
          : curLang === 'kn'
          ? ['ಧನ್ಯವಾದಗಳು! ನಾನು ಮುಂದುವರಿಸುತ್ತೇನೆ', 'ತಪ್ಪಿದರೆ ಏನು ಮಾಡುವುದು?', 'ಇನ್ನಷ್ಟು ಬದಲಾವಣೆಗಳನ್ನು ಸೇರಿಸಬಹುದೇ?']
          : curLang === 'hi'
          ? ['धन्यवाद! मैं इसे जारी रखूँगा', 'यदि कोई नियम छूट जाए तो?', 'क्या मैं और बदलाव जोड़ सकता हूँ?']
          : curLang === 'te'
          ? ['ధన్యవాదాలు! నేను కొనసాగిస్తాను', 'ఒకవేళ మిస్ అయితే ఏమి చేయాలి?', 'మరిన్ని మార్పులు జోడించవచ్చా?']
          : ['Thank you! I will keep going', 'What if I slip up?', 'Can I add more changes?'];

        setMessages(prev => [
          ...prev,
          {
            id: `cont-${Date.now()}`,
            role: 'ai',
            text: '',
            isContinueCard: true,
            options: contOpts
          }
        ]);
        setActiveQuickReplies(contOpts);
        return;
      } else if (isWorse || (!isBetter && newCount >= 4)) {
        setIsTyping(false);
        setPhase('specialist');
        try { localStorage.removeItem(MIA_FOLLOWUP_KEY(user?.id)); } catch (e) {}

        const compassion = mode === 'sleep'
          ? (curLang === 'ta'
              ? `வாழ்க்கைமுறை மாற்றங்கள் முழு நிவாரணம் அளிக்கவில்லை என்பது வருத்தமளிக்கிறது. உங்கள் உடலுக்கும் நரம்பு மண்டலத்திற்கும் சிறப்பு மருத்துவ உதவி தேவை என்பதை இது காட்டுகிறது.`
              : curLang === 'kn'
              ? `ಜೀವನಶೈಲಿಯ ಬದಲಾವಣೆಗಳು ಸಂಪೂರ್ಣ ಪರಿಹಾರ ನೀಡಿಲ್ಲದಿರುವುದು ವಿಷಾದನೀಯ. ನಿಮ್ಮ ನರಮಂಡಲಕ್ಕೆ ತಜ್ಞರ ವೈದ್ಯಕೀಯ ಬೆಂಬಲದ ಅಗತ್ಯವಿದೆ.`
              : curLang === 'hi'
              ? `मुझे खेद है कि जीवनशैली में बदलाव से पूरा आराम नहीं मिला। इसका संकेत है कि आपके शरीर और तंत्रिका तंत्र को विशेषज्ञ के समर्थन की आवश्यकता है।`
              : curLang === 'te'
              ? `జీవనశైలి మార్పులు పూర్తి ఉపశమనాన్ని ఇవ్వనందుకు చింతిస్తున్నాను. మీ నాడీ వ్యవస్థకు నిపుణుల వైద్య మద్దతు అవసరమని ఇది సూచిస్తుంది.`
              : `I'm sorry the lifestyle changes haven't brought full relief yet. That tells me your nervous system and body need more targeted specialist support.`)
          : (curLang === 'ta'
              ? `நீங்கள் இன்னும் சிரமப்படுகிறீர்கள் என்பது வருத்தமளிக்கிறது. அதை வெளிப்படையாக ஒப்புக்கொள்வது பெரும் துணிச்சல். உங்களுக்கு அர்ப்பணிப்புள்ள மருத்துவப் பராமரிப்பு அவசியம்.`
              : curLang === 'kn'
              ? `ನೀವು ಇನ್ನೂ ಕಷ್ಟಪಡುತ್ತಿದ್ದೀರಿ ಎಂಬುದು ಬೇಸರದ ಸಂಗತಿ. ಅದನ್ನು ಮುಕ್ತವಾಗಿ ಒಪ್ಪಿಕೊಳ್ಳಲು ನಿಜವಾದ ಧೈರ್ಯ ಬೇಕು. ನಿಮಗೆ ಸೂಕ್ತ ವೃತ್ತಿಪರ ಆರೈಕೆ ಸಿಗಬೇಕು.`
              : curLang === 'hi'
              ? `मुझे खेद है कि आप अभी भी संघर्ष कर रहे हैं। इसे स्वीकार करना वास्तविक साहस दिखाता है, और आप समर्पित पेशेवर देखभाल के हकदार हैं।`
              : curLang === 'te'
              ? `మీరు ఇంకా ఇబ్బంది పడుతున్నందుకు చింతిస్తున్నాను. దాన్ని అంగీకరించడం నిజమైన ధైర్యం, మీకు నిపుణుల ప్రత్యేక సంరక్షణ అవసరం.`
              : `I'm sorry you're still struggling. Admitting that takes real courage, and it shows you deserve dedicated, professional care.`);

        const specData = getSpecialistCardDataLocalized(detectedCat || identifiedIssue, mode, curLang);

        setMessages(prev => [
          ...prev,
          { id: `comp-${Date.now()}`, role: 'ai', text: compassion },
          { id: `spec-${Date.now()}`, role: 'ai', text: '', isSpecialistCard: true, specialistData: specData }
        ]);
        return;
      }
    }

    try {
      const res = await apiFetch(`${apiUrl}/ai/de-stress-chat`, {
        timeoutMs: 180000, // AI / large-payload request: allow longer than the 20s default
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: text,
          mode,
          exchangeCount: newCount,
          identifiedIssue: detectedCat || identifiedIssue,
          language: curLang,
          history: messages.map(m => ({ role: m.role, content: m.text }))
        })
      });

      let replyText = '';
      let responseOptions: string[] | undefined = undefined;
      let responseTips: string[] | undefined = undefined;

      if (res.ok) {
        const data = await res.json();
        replyText = data.reply || data.message;
        if (Array.isArray(data.options) && data.options.length > 0) {
          responseOptions = data.options;
        }
        if (Array.isArray(data.tips) && data.tips.length > 0) {
          responseTips = data.tips;
        }
      } else {
        replyText = getGuidedReplyFallback(newCount, mode, detectedCat || identifiedIssue, curLang);
        responseOptions = getStepQuickRepliesFallback(newCount, mode, curLang);
      }

      setIsTyping(false);

      // Phase 2: Lifestyle Advice Card (at step 2 or 3)
      if ((newCount === 2 && mode === 'stress') || (newCount === 3 && mode === 'sleep')) {
        setLifestyleGiven(true);
        setPhase('lifestyle');
        
        const catKey = detectedCat || identifiedIssue || 'general';
        const tipsList = responseTips && responseTips.length > 0
          ? responseTips
          : (MIA_SPECIFIC_TIPS[curLang]?.[catKey] || MIA_SPECIFIC_TIPS[curLang]?.general || MIA_SPECIFIC_TIPS.en[catKey] || MIA_SPECIFIC_TIPS.en.general);

        const lifestyleTitle = t('mia.lifestyleTitle', '🌿 4 Personalised Changes for You');
        const lifestyleOutro = t('mia.lifestyleOutro', '📅 Try these 4 steps today and come back tomorrow to tell me how you feel.');

        setMessages(prev => [
          ...prev,
          {
            id: `life-${Date.now()}`,
            role: 'ai',
            text: '',
            isLifestyleCard: true,
            lifestyleData: {
              title: lifestyleTitle,
              intro: replyText,
              tips: tipsList,
              outro: lifestyleOutro
            }
          }
        ]);

        // Save Followup state
        saveFollowupToStorage(catKey);

        // Append Followup Check-in Card
        setTimeout(() => {
          setFollowupShown(true);
          setPhase('followup');
          const folOpts = [
            t('mia.feelBetterChoice', 'I feel noticeably better'),
            t('mia.stillStrugglingChoice', 'Still struggling / Feeling worse')
          ];
          setMessages(prev => [
            ...prev,
            {
              id: `fol-${Date.now()}`,
              role: 'ai',
              text: '',
              isFollowupCard: true,
              options: folOpts
            }
          ]);
          setActiveQuickReplies(folOpts);
        }, 800);

        return;
      }

      // Regular question step
      const stepOptions = responseOptions || getStepQuickRepliesFallback(newCount, mode, curLang);
      setMessages(prev => [
        ...prev,
        { id: `ai-${Date.now()}`, role: 'ai', text: replyText, options: stepOptions }
      ]);
      setActiveQuickReplies(stepOptions || []);

    } catch (err) {
      console.error(err);
      setIsTyping(false);
      const fallback = getGuidedReplyFallback(newCount, mode, detectedCat || identifiedIssue, curLang);
      const stepOptions = getStepQuickRepliesFallback(newCount, mode, curLang);
      setMessages(prev => [...prev, { id: `ai-${Date.now()}`, role: 'ai', text: fallback, options: stepOptions }]);
      setActiveQuickReplies(stepOptions || []);
    }
  };

  const saveFollowupToStorage = (issueKey: string) => {
    const labels: Record<string, string> = {
      worklife: 'work-life balance', relationship: 'relationship stress',
      loss: 'grief and loss', hormonal: 'hormonal mood shifts',
      sexual: 'sexual health', sleep_stress: 'stress-driven sleep',
      sleep_disorder: 'sleep cycle', sleep_apnea: 'sleep breathing', general: 'your wellbeing'
    };
    try {
      localStorage.setItem(
        MIA_FOLLOWUP_KEY(user?.id),
        JSON.stringify({
          mode,
          issue: issueKey,
          issueLabel: labels[issueKey] || 'your wellbeing',
          awaitingFollowup: true,
          ts: Date.now()
        })
      );
    } catch (e) {}
  };

  const triggerShortcutExercise = (exerciseType: 'breathing' | 'grounding' | 'worry_dump') => {
    setShowQuickShortcuts(false);
    const exerciseData = getShortcutExerciseDataLocalized(exerciseType, curLang);

    const userMsg: Message = { id: `user-${Date.now()}`, role: 'user', text: exerciseData.userTitle };
    setMessages(prev => [
      ...prev,
      userMsg,
      {
        id: `ex-${Date.now()}`,
        role: 'ai',
        text: '',
        isLifestyleCard: true,
        lifestyleData: {
          title: exerciseData.cardTitle,
          intro: exerciseData.cardIntro,
          tips: exerciseData.steps,
          outro: exerciseData.outro
        }
      }
    ]);
  };

  if (!isOpen) return null;

  const aiMessages = messages.filter(m => m.role === 'ai');
  const latestAiMsgId = aiMessages.length > 0 ? aiMessages[aiMessages.length - 1].id : null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 dark:bg-slate-950 flex flex-col h-full w-full overflow-hidden font-sans animate-in fade-in slide-in-from-bottom-6 duration-300 text-slate-800 dark:text-slate-100">

      {/* Header — solid Mia rose band */}
      <div
        className="bg-rose-600 dark:bg-rose-700 text-white px-4 pb-3 shrink-0"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-white flex items-center justify-center text-lg shrink-0">
              {mode === 'stress' ? '🤍' : '🌙'}
            </div>
            <div className="min-w-0">
              <h3 className="text-[16px] font-semibold leading-tight truncate">
                Mia · {t('mia.mentalHealthAiExpert', 'Mental Health AI Expert')}
              </h3>
              <p className="text-xs text-white/80 flex items-center gap-1.5 mt-0.5 truncate">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0"></span>
                <span className="truncate">{t('mia.alwaysHere', 'Mito Reboot Care · Always Here')}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={restartChatSession}
              className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
              title={t('mia.restart', 'Restart')}
            >
              <RefreshCw className="h-4 w-4" />
              <span className="sr-only">{t('mia.restart', 'Restart')}</span>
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
      </div>

      {/* Mode Switcher — segmented control */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 shrink-0">
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => switchMode('stress')}
            className={`flex-1 h-9 px-3 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'stress'
                ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
            }`}
          >
            <span>{t('mia.stressSupport', 'Stress Support')}</span>
          </button>

          <button
            onClick={() => switchMode('sleep')}
            className={`flex-1 h-9 px-3 rounded-lg text-[13px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'sleep'
                ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
            }`}
          >
            <span>{t('mia.sleepAssessment', 'Sleep Assessment')}</span>
          </button>
        </div>
      </div>

      {/* Message Container */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 bg-slate-50 dark:bg-slate-950 scrollbar-thin">
        {messages.map(msg => (
          <div key={msg.id} className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'ai' && (
              <div className="h-8 w-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-sm shrink-0 mt-0.5">
                {mode === 'stress' ? '🤍' : '🌙'}
              </div>
            )}

            <div className={`max-w-[85%] min-w-0 ${msg.role === 'user' ? '' : 'flex-1'}`}>
            <div className={`${
              msg.role === 'user'
                ? 'bg-rose-600 text-white rounded-2xl rounded-tr-md px-4 py-3 text-[15px] leading-relaxed'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-2xl rounded-tl-md px-4 py-3 text-[15px] leading-relaxed'
            }`}>
              <div className="flex items-start justify-between gap-2">
                {msg.text && (
                  <div
                    className="space-y-1.5 flex-1 [&_strong]:font-semibold [&_strong]:text-slate-900 dark:[&_strong]:text-white [&_ul]:list-disc [&_ul]:pl-4"
                    dangerouslySetInnerHTML={{
                      __html: escapeHtml(msg.text)
                        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                        .replace(/\n/g, '<br />')
                    }}
                  />
                )}
              </div>

              {/* Inline Options Directly Below Question */}
              {msg.role === 'ai' && (() => {
                const isLatestAi = msg.id === latestAiMsgId;
                const optionsToDisplay = (msg.options && msg.options.length > 0)
                  ? msg.options
                  : (isLatestAi && activeQuickReplies && activeQuickReplies.length > 0 ? activeQuickReplies : undefined);

                if (!optionsToDisplay || optionsToDisplay.length === 0) return null;

                return (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 animate-in fade-in duration-200">
                    <p className="text-xs text-slate-500 dark:text-slate-400 lowercase first-letter:uppercase">
                      {t('mia.selectOptionToReply', '⚡ SELECT AN OPTION TO REPLY:')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {optionsToDisplay.map((opt, oIdx) => (
                        <button
                          key={oIdx}
                          disabled={!isLatestAi || isTyping}
                          onClick={() => handleSendMessage(opt)}
                          className={`min-h-10 px-4 py-2 rounded-full text-[13px] font-medium transition-colors border text-center active:scale-95 ${
                            isLatestAi && !isTyping
                              ? 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer'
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

              {/* Structured 4-Step Personalised Lifestyle Card */}
              {msg.isLifestyleCard && msg.lifestyleData && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 text-slate-800 dark:text-slate-200 mt-2">
                  <div className="flex items-center gap-2.5 font-semibold text-sm text-slate-900 dark:text-white">
                    <span className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
                      <HeartPulse className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </span>
                    <span>{msg.lifestyleData.title}</span>
                  </div>

                  {msg.lifestyleData.intro && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {msg.lifestyleData.intro}
                    </p>
                  )}

                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {msg.lifestyleData.tips.map((tip, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-sm py-2.5">
                        <div className="h-6 w-6 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>
                        <span className="leading-relaxed text-slate-700 dark:text-slate-200">{tip}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium text-center">
                    {msg.lifestyleData.outro}
                  </div>
                </div>
              )}

              {/* Followup Check-in Card */}
              {msg.isFollowupCard && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 mt-3">
                  <div className="flex items-center gap-2.5 font-semibold text-sm text-slate-900 dark:text-white">
                    <span className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                      <Calendar className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </span>
                    <span>{t('followUpCheckInTitle', '📅 Follow-Up Check-In')}</span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t('mia.followUpCardDesc', "I've saved your personalised 4-step plan. Please try these steps today and return tomorrow to check in with me. We'll decide your next steps together!")}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => handleSendMessage(t('mia.feelBetterChoice', 'I feel noticeably better'))}
                      className="h-11 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {t('mia.feelBetter', 'I feel better!')}
                    </button>

                    <button
                      onClick={() => handleSendMessage(t('mia.stillStrugglingChoice', 'Still struggling / Feeling worse'))}
                      className="h-11 px-3 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {t('mia.stillStruggling', 'Still struggling')}
                    </button>
                  </div>
                </div>
              )}

              {/* Celebration / Progress Card */}
              {msg.isContinueCard && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4 text-center space-y-1.5 mt-2">
                  <h4 className="font-semibold text-sm text-emerald-800 dark:text-emerald-300">
                    {t('mia.continueCardTitle', "That's wonderful — you're making real progress!")}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t('mia.continueCardDesc', "Keep going with your 4 lifestyle changes for the next 2 full weeks. Small consistent steps create lasting change at the cellular level. Come back anytime you need support. You are doing brilliantly! 💚")}
                  </p>
                </div>
              )}

              {/* Specialist Recommendation Card */}
              {msg.isSpecialistCard && msg.specialistData && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 mt-3">
                  <div className="flex items-center gap-2.5">
                    <span className="h-8 w-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center shrink-0">
                      <HeartHandshake className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    </span>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white">{msg.specialistData.title}</h4>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {msg.specialistData.body}
                  </p>

                  <div className="space-y-2 pt-1">
                    <button
                      onClick={() => {
                        onClose();
                        onBookAppointment?.(msg.specialistData?.primaryReason || 'Mental Health Specialist Consultation');
                      }}
                      className="w-full h-11 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Calendar className="h-4 w-4" />
                      <span>{msg.specialistData.primaryBtnLabel}</span>
                    </button>

                    {msg.specialistData.secondaryBtnLabel && (
                      <button
                        onClick={() => {
                          onClose();
                          onBookAppointment?.(msg.specialistData?.secondaryReason || 'Sleep Specialist Consultation');
                        }}
                        className="w-full h-11 px-3 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <Moon className="h-4 w-4" />
                        <span>{msg.specialistData.secondaryBtnLabel}</span>
                      </button>
                    )}

                    <a
                      href="tel:9152987821"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full h-11 px-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5 transition-colors text-center"
                    >
                      <PhoneCall className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>{t('mia.freeHelpline', 'iCall Free Helpline: 9152987821')}</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Per-message speak / speed controls */}
            {msg.role === 'ai' && (msg.text || msg.lifestyleData?.intro) && (
              <div className="flex items-center gap-1 mt-1 ml-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCycleSpeed(msg.id, msg.text || msg.lifestyleData?.intro || '');
                  }}
                  className="h-7 px-2 rounded-full text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer active:scale-95"
                  title={t('common.playbackSpeed', 'Hearing Speed (Tap to cycle)')}
                >
                  {ttsSpeed}x
                </button>
                <button
                  onClick={() => handleSpeak(msg.id, msg.text || msg.lifestyleData?.intro || '')}
                  className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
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
            <div className="h-8 w-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-sm shrink-0">
              {mode === 'stress' ? '🤍' : '🌙'}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-tl-md px-4 py-3 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full animate-bounce bg-rose-400"></span>
              <span className="w-2 h-2 rounded-full animate-bounce [animation-delay:0.2s] bg-rose-400"></span>
              <span className="w-2 h-2 rounded-full animate-bounce [animation-delay:0.4s] bg-rose-400"></span>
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
              <Zap className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('mia.quickToolsTitle', "Mia's Quick Tools & Relief Shortcuts")}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickShortcuts(false)}
              className="h-8 px-3 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {t('common.close', 'Close')}
            </button>
          </div>

          <div className="space-y-4">
            {/* Section 1: Instant Micro-Relief Exercises */}
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-2">
                🧘 {t('mia.instantCalmTitle', 'Instant Calm & Mind Exercises')}
              </span>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => triggerShortcutExercise('breathing')}
                  className="w-full px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    <span>🫁 {t('mia.breathingGuide', '4-7-8 Breathing Guide')}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('mia.breathingDesc', '2-min guided breathwork for instant calm')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => triggerShortcutExercise('grounding')}
                  className="w-full px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    <span>🌿 {t('mia.groundingGuide', '5-4-3-2-1 Grounding')}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('mia.groundingDesc', 'Quick sensory reset for panic & racing mind')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => triggerShortcutExercise('worry_dump')}
                  className="w-full px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    <span>📓 {t('mia.worryDumpGuide', '10-Min Worry Dump')}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('mia.worryDumpDesc', 'Structured journal exercise to quiet thoughts')}
                  </div>
                </button>
              </div>
            </div>

            {/* Section 2: Fast Topic Jumps */}
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-2">
                ⚡ {t('mia.jumpToTopic', 'Jump to Specific Wellness Topic')}
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: `💼 ${t('mia.worklifeBurnout', 'Work-life balance & burnout')}`, text: t('mia.worklifeBurnout', 'Work-life balance & burnout') },
                  { label: `❤️ ${t('mia.relationshipConflict', 'Relationship conflict')}`, text: t('mia.relationshipConflict', 'Relationship conflict') },
                  { label: `🌧️ ${t('mia.lossOfLovedOne', 'Loss of a loved one')}`, text: t('mia.lossOfLovedOne', 'Loss of a loved one') },
                  { label: `🌸 ${t('mia.hormonalMoodSwings', 'Premenstrual / hormonal mood swings')}`, text: t('mia.hormonalMoodSwings', 'Premenstrual / hormonal mood swings') },
                  { label: `🔥 ${t('mia.sexualHealthConcerns', 'Sexual health concerns')}`, text: t('mia.sexualHealthConcerns', 'Sexual health concerns') },
                  { label: `🌙 ${t('mia.sleepAssessment', 'Sleep Assessment')}`, text: t('mia.sleepAssessment', 'Sleep Assessment') }
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setShowQuickShortcuts(false);
                      if (item.label.includes('🌙') || item.label.includes('Sleep') || item.label.includes('தூக்கம்') || item.label.includes('ನಿದ್ರೆ') || item.label.includes('नींद') || item.label.includes('నిద్ర')) {
                        switchMode('sleep');
                      } else {
                        handleSendMessage(item.text);
                      }
                    }}
                    className="min-h-10 px-4 py-2 rounded-full border border-rose-200 dark:border-rose-800/70 bg-white dark:bg-slate-900 text-[13px] font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 3: Professional & Helpline */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowQuickShortcuts(false);
                  onClose();
                  onBookAppointment?.('Mental Health Specialist Consultation');
                }}
                className="h-10 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Calendar className="h-4 w-4" />
                <span>{t('mia.bookSpecialistConsultation', 'Book Specialist Consultation')}</span>
              </button>

              <a
                href="tel:9152987821"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-[13px] font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <PhoneCall className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t('mia.freeHelpline', 'iCall Free Helpline: 9152987821')}</span>
              </a>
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
                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title={t('mia.shortcuts', 'Shortcuts')}
          >
            <Zap className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <span>{t('mia.shortcuts', 'Shortcuts')}</span>
          </button>

          {/* Text Input */}
          <div className="relative flex-1 flex items-center h-11 bg-slate-100 dark:bg-slate-800 border border-transparent focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:border-rose-300 dark:focus-within:border-rose-700 rounded-xl transition-colors min-w-0">
            <HeartPulse className="h-4 w-4 ml-3 shrink-0 text-rose-500" />
            <input
              type="text"
              placeholder={mode === 'stress' ? t('mia.shareWithMia', "Share what's on your mind with Mia...") : t('mia.describeSleepDifficulty', "Describe your sleep difficulty with Mia...")}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 min-w-0 h-full bg-transparent border-none px-2.5 text-[15px] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isTyping || !inputText.trim()}
            className="h-11 w-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center mt-2 leading-snug">
          {t('mia.disclaimer', 'Mia is an AI companion — not a substitute for professional care · iCall Free Counselling: 9152987821')}
        </p>
      </div>
    </div>
  );
};
