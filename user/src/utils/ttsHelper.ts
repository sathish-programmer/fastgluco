import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

/**
 * Centralized Text-to-Speech (TTS) helper for 5-Language Support
 * Languages supported:
 *   - English (en) -> en-US
 *   - Tamil (ta) -> ta-IN
 *   - Telugu (te) -> te-IN
 *   - Kannada (kn) -> kn-IN
 *   - Hindi (hi) -> hi-IN
 */

export const TTS_LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const getTtsLocale = (language?: string): string => {
  const code = (language || 'en').toLowerCase().trim();
  return TTS_LOCALE_MAP[code] || 'en-US';
};

export const cleanTextForSpeech = (rawText: string): string => {
  if (!rawText) return '';
  return rawText
    .replace(/<[^>]*>/g, ' ') // Strip HTML tags
    .replace(/\*\*(.*?)\*\*/g, '$1') // Strip bold
    .replace(/\*(.*?)\*/g, '$1') // Strip italic
    .replace(/#{1,6}\s+/g, '') // Strip headers
    .replace(/`{1,3}[^`]*`{1,3}/g, '') // Strip code
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Strip markdown links
    .replace(/[•\-\*]\s+/g, ' ') // Strip bullets
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '') // Strip emojis
    .replace(/\s+/g, ' ')
    .trim();
};

export const TTS_SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type TtsSpeed = typeof TTS_SPEED_PRESETS[number];

export const TTS_SPEED_STORAGE_KEY = 'app_tts_speech_rate';

export const getStoredTtsSpeed = (): number => {
  if (typeof window === 'undefined') return 1.0;
  try {
    const val = parseFloat(localStorage.getItem(TTS_SPEED_STORAGE_KEY) || '1.0');
    return !isNaN(val) && (TTS_SPEED_PRESETS as readonly number[]).includes(val) ? val : 1.0;
  } catch {
    return 1.0;
  }
};

export const setStoredTtsSpeed = (speed: number): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TTS_SPEED_STORAGE_KEY, speed.toString());
    window.dispatchEvent(new CustomEvent('app_tts_speed_change', { detail: { speed } }));
  } catch (err) {
    console.warn('Failed to store TTS speed:', err);
  }
};

export const getNextTtsSpeed = (currentSpeed: number): number => {
  const index = TTS_SPEED_PRESETS.indexOf(currentSpeed as any);
  if (index === -1 || index === TTS_SPEED_PRESETS.length - 1) {
    return TTS_SPEED_PRESETS[0];
  }
  return TTS_SPEED_PRESETS[index + 1];
};

export const useTtsSpeed = () => {
  const [speed, setSpeedState] = useState<number>(() => getStoredTtsSpeed());

  useEffect(() => {
    const handleSpeedChange = (e: any) => {
      if (typeof e?.detail?.speed === 'number') {
        setSpeedState(e.detail.speed);
      }
    };
    window.addEventListener('app_tts_speed_change', handleSpeedChange);
    return () => window.removeEventListener('app_tts_speed_change', handleSpeedChange);
  }, []);

  const changeSpeed = (newSpeed: number) => {
    setSpeedState(newSpeed);
    setStoredTtsSpeed(newSpeed);
  };

  const cycleSpeed = (): number => {
    const next = getNextTtsSpeed(speed);
    changeSpeed(next);
    return next;
  };

  return { speed, changeSpeed, cycleSpeed };
};

export interface SpeakOptions {
  text: string;
  language: string;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err?: any) => void;
}

// ── Playback position tracking (lets a speed change continue from the current word) ──
let nativeRangeHandler: ((start: number) => void) | null = null;
let nativeRangeListenerReady = false;

/** Route native "word started" events (Android/iOS) to the current speech; pass null to detach. */
export const setNativeRangeHandler = (handler: ((start: number) => void) | null): void => {
  nativeRangeHandler = handler;
  if (!handler || nativeRangeListenerReady || !Capacitor.isNativePlatform()) return;
  nativeRangeListenerReady = true;
  try {
    TextToSpeech.addListener('onRangeStart', (info) => {
      if (nativeRangeHandler && typeof info?.start === 'number') nativeRangeHandler(info.start);
    }).catch(() => { nativeRangeListenerReady = false; });
  } catch {
    nativeRangeListenerReady = false;
  }
};

/** Move an index back to the start of the word it falls in, so resumed speech never starts mid-word. */
export const snapToWordStart = (text: string, index: number): number => {
  let i = Math.max(0, Math.min(index, text.length));
  while (i > 0 && !/\s/.test(text[i - 1])) i--;
  return i;
};

interface SpeechSession {
  fullText: string;
  offset: number;
  spokenIndex: number;
  language: string;
  pitch: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err?: any) => void;
  superseded: boolean;
}

let activeSession: SpeechSession | null = null;

export const stopSpeaking = (): void => {
  activeSession = null;
  if (Capacitor.isNativePlatform()) {
    try { TextToSpeech.stop(); } catch {}
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
};

export const isTtsSupported = (): boolean => {
  return Capacitor.isNativePlatform() || (typeof window !== 'undefined' && 'speechSynthesis' in window);
};

export const speakText = ({
  text,
  language,
  rate,
  pitch = 1.0,
  onStart,
  onEnd,
  onError
}: SpeakOptions): boolean => {
  if (!isTtsSupported()) {
    if (onError) onError(new Error('TTS not supported in this environment'));
    return false;
  }

  const clean = cleanTextForSpeech(text);
  if (!clean) {
    if (onEnd) onEnd();
    return false;
  }

  return runSpeech({
    fullText: clean,
    offset: 0,
    spokenIndex: 0,
    language,
    pitch,
    onStart,
    onEnd,
    onError,
    superseded: false
  }, typeof rate === 'number' ? rate : getStoredTtsSpeed());
};

/**
 * Change the speed of the speech that is playing now and continue from the current word
 * instead of starting the message again. Returns false when nothing is playing (the caller
 * can then fall back to speaking the message from the start).
 */
export const resumeSpeakingAtRate = (rate: number): boolean => {
  const session = activeSession;
  if (!session) return false;
  const resumeAt = snapToWordStart(session.fullText, session.offset + session.spokenIndex);
  if (!session.fullText.slice(resumeAt).trim()) return false;
  session.superseded = true;
  stopSpeaking();
  setTimeout(() => {
    runSpeech({ ...session, offset: resumeAt, spokenIndex: 0, superseded: false }, rate);
  }, 60);
  return true;
};

const runSpeech = (session: SpeechSession, activeRate: number): boolean => {
  const { language, pitch } = session;
  const clean = session.fullText.slice(session.offset);
  activeSession = session;
  const isCurrent = () => !session.superseded;
  const onStart = () => { if (isCurrent() && session.onStart) session.onStart(); };
  const onEnd = () => {
    if (!isCurrent()) return;
    if (activeSession === session) activeSession = null;
    if (session.onEnd) session.onEnd();
  };
  const onError = (err?: any) => {
    if (!isCurrent()) return;
    if (activeSession === session) activeSession = null;
    if (session.onError) session.onError(err);
  };
  const ttsLocale = getTtsLocale(language);

  // ── Native Mobile TTS (Android & iOS) ──
  if (Capacitor.isNativePlatform()) {
    try {
      TextToSpeech.stop().catch(() => {});
      setNativeRangeHandler((start) => { if (activeSession === session) session.spokenIndex = start; });
      if (onStart) onStart();
      TextToSpeech.speak({
        text: clean,
        lang: ttsLocale,
        rate: activeRate,
        pitch: pitch,
        volume: 1.0,
        category: 'ambient'
      }).then(() => {
        if (onEnd) onEnd();
      }).catch((err) => {
        console.warn('Native TTS playback error:', err);
        if (onError) onError(err);
      });
      return true;
    } catch (err) {
      console.warn('Native TTS invocation failed, falling back to Web Speech:', err);
    }
  }

  // ── Web Speech API Fallback ──
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    if (onEnd) onEnd();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = activeRate;
    utterance.pitch = pitch;
    utterance.lang = ttsLocale;

    const voices = window.speechSynthesis.getVoices();
    const langCode = (language || 'en').toLowerCase().trim();
    const targetPrefix = ttsLocale.toLowerCase().split('-')[0];

    if (voices.length > 0) {
      const matchedVoice = voices.find(v => {
        const vLang = v.lang.toLowerCase().replace('_', '-');
        const vName = v.name.toLowerCase();
        if (langCode === 'ta') return vLang.startsWith('ta') || vName.includes('tamil');
        if (langCode === 'te') return vLang.startsWith('te') || vName.includes('telugu');
        if (langCode === 'kn') return vLang.startsWith('kn') || vName.includes('kannada');
        if (langCode === 'hi') return vLang.startsWith('hi') || vName.includes('hindi');
        if (langCode === 'en') return vLang.startsWith('en');
        return vLang.startsWith(targetPrefix);
      });

      if (matchedVoice) {
        utterance.voice = matchedVoice;
      } else if (langCode === 'en') {
        const enVoice = voices.find(v =>
          v.lang.startsWith('en') &&
          (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Siri') || v.name.includes('Alex'))
        ) || voices[0];
        if (enVoice) utterance.voice = enVoice;
      }
      // CRITICAL: For non-English languages (ta, te, kn, hi), if no matching voice is found,
      // we NEVER assign an English voice. Leaving utterance.voice unassigned lets the platform TTS
      // resolve speech synthesis using utterance.lang without mangling pronunciation.
    }

    let finished = false;
    const handleEnd = () => {
      if (finished) return;
      finished = true;
      if (onEnd) onEnd();
    };

    const handleError = (e: any) => {
      if (finished) return;
      finished = true;
      if (onError) onError(e);
    };

    utterance.onstart = () => {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      if (onStart) onStart();
    };

    utterance.onend = handleEnd;
    utterance.onerror = handleError;
    utterance.onboundary = (e: SpeechSynthesisEvent) => {
      if (activeSession === session && typeof e.charIndex === 'number') session.spokenIndex = e.charIndex;
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    console.warn('TTS speech execution error:', err);
    if (onError) onError(err);
    return false;
  }
};
