import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Send, CheckCircle2, Upload, RefreshCw, ArrowRight, Pencil, Check, Volume2, VolumeX, Bell, BellOff, Clock, Zap, Lightbulb, ListChecks, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { scheduleDailyCheckinReminder, cancelDailyCheckinReminder, triggerTestNotification } from '../utils/notificationScheduler';
import { getDeviceLocation } from '../utils/geolocationHelper';
import type { FocusModeType } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  normalizeLang,
  localizeStepTitle as locStepTitle,
  localizeStepQuestion as locStepQuestion,
  localizeOptionText as locOptionText,
  mapLocalizedInputToCanonical,
  localizeReportUploadedQuestion,
  localizeClarification,
  getLocalizedFinishContent,
  localizeMultiHabitsSummary,
  localizeAQIStatus,
  localizeReminderMsg
} from '../utils/dailyLoggingLocalization';
import { RoboAvatar } from './RoboAvatar';
import { useTtsSpeed, setNativeRangeHandler, snapToWordStart } from '../utils/ttsHelper';
import { apiFetch } from '../utils/apiFetch';
import { HabitsService } from '../services/habitsService';
import { timeoutSignal } from '../utils/timeoutSignal';

interface WorkflowStep {
  stepId: string;
  title: string;
  questionPrompt: string;
  inputType: 'YES_NO' | 'OPTIONS' | 'NUMBER' | 'TEXT' | 'FILE';
  options?: string[];
  order: number;
  isEnabled: boolean;
  habitType?: string;
}

interface Workflow {
  _id?: string;
  name: string;
  targetMode: string;
  steps: WorkflowStep[];
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  title?: string;
  isLoggedBadge?: boolean;
  loggedValue?: string;
  timestamp: string;
  inputType?: 'YES_NO' | 'OPTIONS' | 'NUMBER' | 'TEXT' | 'FILE';
  options?: string[];
  stepId?: string;
  isMultiHabitSummary?: boolean;
  multiHabitsList?: { name: string; value: string }[];
}

interface DailyLoggingChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiUrl: string;
  token: string | null;
  userMode?: FocusModeType;
  onRefreshDashboard?: () => void;
}

export const DailyLoggingChatbotModal: React.FC<DailyLoggingChatbotModalProps> = ({
  isOpen,
  onClose,
  apiUrl,
  token,
  userMode = 'PREVENTION',
  onRefreshDashboard
}) => {
  const { language, currentLanguageOption, t } = useLanguage();
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [loggedHabits, setLoggedHabits] = useState<any[]>([]);
  const [todayReports, setTodayReports] = useState<any[]>([]);
  const [isVoiceMuted, setIsVoiceMuted] = useState<boolean>(() => localStorage.getItem('mito_ai_voice_muted') === 'true');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const { speed: ttsSpeed, cycleSpeed: cycleTtsSpeed } = useTtsSpeed();
  const ttsSpeedRef = useRef(ttsSpeed);
  useEffect(() => { ttsSpeedRef.current = ttsSpeed; }, [ttsSpeed]);
  const lastSpokenTextRef = useRef<string>('');
  // Playback position, so a speed change continues from the current word
  const speechGenRef = useRef(0);
  const supersededGenRef = useRef<number | null>(null);
  const speechOffsetRef = useRef(0);
  const spokenIndexRef = useRef(0);
  const lastOnDoneRef = useRef<(() => void) | undefined>(undefined);
  const [showQuickShortcuts, setShowQuickShortcuts] = useState<boolean>(false);

  // Edit state
  const [editInputText, setEditInputText] = useState<string>('');

  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const activeStepIndexRef = useRef(activeStepIndex);
  const workflowRef = useRef(workflow);
  const messagesRef = useRef(messages);
  const isVoiceMutedRef = useRef(isVoiceMuted);

  useEffect(() => { activeStepIndexRef.current = activeStepIndex; }, [activeStepIndex]);
  useEffect(() => { workflowRef.current = workflow; }, [workflow]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { isVoiceMutedRef.current = isVoiceMuted; }, [isVoiceMuted]);

  const [showReminderSettings, setShowReminderSettings] = useState<boolean>(false);
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(() => localStorage.getItem('mito_checkin_reminder_enabled') !== 'false' && Boolean(localStorage.getItem('mito_checkin_reminder_time')));
  const [reminderTime, setReminderTime] = useState<string>(() => localStorage.getItem('mito_checkin_reminder_time') || '');
  const [customTimeInput, setCustomTimeInput] = useState<string>(() => localStorage.getItem('mito_checkin_reminder_time') || '20:30');
  const [reminderStatusMsg, setReminderStatusMsg] = useState<string>('');

  const [sessionAnswers, setSessionAnswers] = useState<Record<string, string>>({});
  const [sessionSummary, setSessionSummary] = useState<{
    damageScore: number;
    repairScore: number;
    netBalance: number;
    damageHighlights: string[];
    repairHighlights: string[];
    priorityActionHints: string[];
    tipsToReduceDamage?: { title: string; desc: string; category: string }[];
  }>({
    damageScore: 0,
    repairScore: 0,
    netBalance: 0,
    damageHighlights: [],
    repairHighlights: [],
    priorityActionHints: [],
    tipsToReduceDamage: []
  });

  const sessionAnswersRef = useRef(sessionAnswers);
  useEffect(() => { sessionAnswersRef.current = sessionAnswers; }, [sessionAnswers]);

  
  const handleModalClose = () => {
    stopListening();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (onRefreshDashboard) {
      onRefreshDashboard();
    }
    onClose();
  };

  const computeSessionScoreSummary = (answers: Record<string, string>) => {
    let damageCount = 0;
    let repairCount = 0;
    const damageHighlights: string[] = [];
    const repairHighlights: string[] = [];
    const damageActionHints: string[] = [];
    const repairActionHints: string[] = [];

    // Helper to extract text / values from current session answers or loaded habits
    const getAnswer = (keys: string[]) => {
      // 1. Check current in-memory session answers
      for (const k of keys) {
        if (answers[k] !== undefined && answers[k] !== '') return `${answers[k]}`;
        const foundKey = Object.keys(answers).find(ak =>
          ak.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(ak.toLowerCase())
        );
        if (foundKey && answers[foundKey] !== undefined && answers[foundKey] !== '') {
          return `${answers[foundKey]}`;
        }
      }

      // 2. Check loaded today's / recent habits
      const todayStr = new Date().toDateString();
      const match = loggedHabits.find(h => {
        const isToday = new Date(h.timestamp || (h as any).createdAt || 0).toDateString() === todayStr;
        const typeUpper = (h.type || '').toUpperCase();
        return isToday && keys.some(k => typeUpper.includes(k.toUpperCase()) || k.toUpperCase().includes(typeUpper));
      }) || loggedHabits.find(h => {
        const typeUpper = (h.type || '').toUpperCase();
        return keys.some(k => typeUpper.includes(k.toUpperCase()) || k.toUpperCase().includes(typeUpper));
      });

      if (match) {
        const val = match.value;
        if (val == null) return '';
        if (typeof val === 'object') {
          if (keys.some(k => k.includes('high_temp') || k.includes('cooking_temp')) && val.answers?.kitchenQ4 !== undefined) {
            return val.answers.kitchenQ4 === false ? 'No (Safe / Gentle Cooking)' : 'Yes (High Temp / Fried / Charred)';
          }
          if (keys.some(k => k.includes('smoked_fish') || k.includes('smoked')) && val.answers?.kitchenQ5 !== undefined) {
            return val.answers.kitchenQ5 === false ? 'No (Clean Day)' : 'Yes (Smoked / Salted Fish)';
          }
          if (keys.some(k => k === 'kitchen' || k === 'kitchen_audit' || k === 'env_kitchen') && (val.answers?.kitchenQ1 !== undefined || val.answers?.kitchenQ2 !== undefined || val.answers?.kitchenQ3 !== undefined)) {
            const isSafe = val.answers.kitchenQ1 === false && val.answers.kitchenQ2 === false && val.answers.kitchenQ3 === false;
            return isSafe ? 'Yes (Safe / Non-Plastic)' : 'No (Plastic / Non-Stick Risk)';
          }
          return (val.option || val.notes || val.faceId || val.activity || (val.hours != null ? `${val.hours}` : '') || (val.minutes != null ? `${val.minutes}` : '') || JSON.stringify(val));
        }
        return `${val}`;
      }
      return '';
    };

    // 1. Stress
    const stressVal = getAnswer(['stress', 'caregiver_stress', 'stress_level']).toLowerCase();
    if (stressVal) {
      if (stressVal.includes('high') || stressVal.includes('tense') || stressVal.includes('stressed') || stressVal.includes('severe') || stressVal.includes('strain') || stressVal.includes('drained') || stressVal.includes('maxed') || stressVal.includes('yes') || stressVal === '3') {
        damageCount += 1;
        damageHighlights.push('High Stress / Cortisol');
        damageActionHints.push('Lower cortisol with 10 minutes of stillness breathwork or meditation.');
      } else if (stressVal.includes('calm') || stressVal.includes('low') || stressVal.includes('none') || stressVal.includes('good') || stressVal.includes('steady') || stressVal.includes('no stress') || stressVal === '1') {
        repairCount += 1;
        repairHighlights.push('Calm Nervous System');
      }
    }

    const breathRateVal = getAnswer(['stress_breath_rate', 'breath_rate']).toLowerCase();
    if (breathRateVal) {
      if (breathRateVal.includes('elevated') || breathRateVal.includes('>12') || breathRateVal.includes('high')) {
        damageCount += 1;
        damageHighlights.push('Elevated Resting Breath Rate (>12/min)');
        damageActionHints.push('Resting breath rate > 12 indicates sympathetic stress activation. Practice slow nasal exhalations.');
      } else if (breathRateVal.includes('calm') || breathRateVal.includes('≤12') || breathRateVal.includes('<=12') || breathRateVal.includes('normal')) {
        repairCount += 1;
        repairHighlights.push('Calm Resting Breath Rate (≤12/min)');
      }
    }

    // 2. Sleep & Snoring
    const sleepVal = getAnswer(['sleep', 'sleep_duration', 'sleep_hours']).toLowerCase();
    if (sleepVal) {
      const sleepHours = parseFloat(sleepVal);
      if ((sleepHours && sleepHours < 6) || sleepVal.includes('poor') || sleepVal.includes('low') || sleepVal.includes('<6')) {
        damageCount += 1;
        damageHighlights.push('Sleep Debt (<6h)');
        damageActionHints.push('Protect cellular mitochondria by getting at least 7-8 hours of sleep.');
      } else if ((sleepHours && sleepHours >= 6) || sleepVal.includes('good') || sleepVal.includes('restful') || sleepVal.includes('7') || sleepVal.includes('8') || sleepVal.includes('9')) {
        repairCount += 1;
        repairHighlights.push('7+ Hours Restorative Sleep');
      }
    }

    const latencyVal = getAnswer(['sleep_latency', 'sleep_onset']).toLowerCase();
    if (latencyVal) {
      if (latencyVal.includes('yes') || latencyVal.includes('30+') || latencyVal.includes('difficulty')) {
        damageCount += 1;
        damageHighlights.push('Sleep Latency (>30 mins)');
        damageActionHints.push('Difficulty falling asleep delays sleep cycles. Dim screen lights 2 hours before bed.');
      } else if (latencyVal.includes('no') || latencyVal.includes('easily') || latencyVal.includes('fall asleep')) {
        repairCount += 1;
        repairHighlights.push('Rapid Sleep Onset');
      }
    }

    const snoringVal = getAnswer(['snoring', 'sleep_snoring', 'sleep_apnea']).toLowerCase();
    if (snoringVal) {
      if (snoringVal.includes('yes') || snoringVal.includes('snore') || snoringVal.includes('gasp')) {
        damageCount += 1;
        damageHighlights.push('Sleep Snoring / Airway Gasps');
        damageActionHints.push('Loud snoring or waking with dry mouth indicates airway resistance. Elevate your head or consult a sleep specialist.');
      } else if (snoringVal.includes('no') || snoringVal.includes('quiet') || snoringVal.includes('silent') || snoringVal.includes('clean')) {
        repairCount += 1;
        repairHighlights.push('Restful Airway Sleep');
      }
    }

    // 3. Smoking & Tobacco Chewing
    const smokingVal = getAnswer(['smoking', 'tobacco', 'chewing', 'gutkha', 'khaini']).toLowerCase();
    if (smokingVal) {
      const numSmk = parseFloat(smokingVal);
      if (smokingVal.includes('yes') || smokingVal.includes('smoke') || smokingVal.includes('chew') || smokingVal.includes('tobacco') || smokingVal.includes('gutkha') || smokingVal.includes('khaini') || (!isNaN(numSmk) && numSmk > 0)) {
        damageCount += 1;
        damageHighlights.push('Tobacco (Smoking / Chewing)');
        damageActionHints.push('Avoid smoking and chewing tobacco triggers tomorrow to prevent oral and systemic oncogenic stress.');
      } else if (smokingVal.includes('no') || smokingVal.includes('clean') || smokingVal === '0' || smokingVal.includes('none')) {
        repairCount += 1;
        repairHighlights.push('Tobacco & Smoke-Free Day');
      }
    }

    // 4. Alcohol
    const alcoholVal = getAnswer(['alcohol', 'drinks']).toLowerCase();
    if (alcoholVal) {
      const numAlc = parseFloat(alcoholVal);
      if (alcoholVal.includes('yes') || alcoholVal.includes('drink') || (!isNaN(numAlc) && numAlc > 0)) {
        damageCount += 1;
        damageHighlights.push('Alcohol Intake');
        damageActionHints.push('Plan an alcohol-free day tomorrow with herbal tea and high hydration.');
      } else if (alcoholVal.includes('no') || alcoholVal.includes('clean') || alcoholVal === '0' || alcoholVal.includes('none')) {
        repairCount += 1;
        repairHighlights.push('Zero Alcohol Exposure');
      }
    }

    // 5. Environmental Toxins
    const envVal = getAnswer(['environmental', 'env_air', 'env_pesticides', 'env_microplastics', 'env_water', 'substances']).toLowerCase();
    if (envVal) {
      if (envVal.includes('exposed') || envVal.includes('plastic') || envVal.includes('chemical') || envVal.includes('smog') || envVal.includes('tap') || envVal.includes('used') || envVal.includes('yes')) {
        damageCount += 1;
        damageHighlights.push('Environmental Toxins');
        damageActionHints.push('Upgrade to Dual Filtration (Activated Carbon + RO) to eliminate heavy metals, pesticides, and PFAS.');
      } else if (envVal.includes('clean') || envVal.includes('filtered') || envVal.includes('organic') || envVal.includes('plastic-free') || envVal.includes('no') || envVal.includes('none')) {
        repairCount += 1;
        repairHighlights.push('Low Toxic Burden');
      }
    }

    // Kitchen Audit
    const kitchenVal = getAnswer(['kitchen', 'kitchen_audit', 'env_kitchen']).toLowerCase();
    if (kitchenVal) {
      if (kitchenVal.includes('plastic') || kitchenVal.includes('non-stick') || kitchenVal.includes('risk') || kitchenVal.includes('no')) {
        damageCount += 1;
        damageHighlights.push('Kitchen Plastic & Cookware Risk');
        damageActionHints.push('Replace plastic water cans and synthetic non-stick pans with stainless steel, glass, or natural cookware.');
      } else if (kitchenVal.includes('yes') || kitchenVal.includes('safe') || kitchenVal.includes('clean') || kitchenVal.includes('non-plastic')) {
        repairCount += 1;
        repairHighlights.push('Safe Plastic-Free Kitchen');
      }
    }

    const highTempVal = getAnswer(['kitchen_high_temp', 'cooking_temp']).toLowerCase();
    if (highTempVal) {
      if (highTempVal.includes('yes') || highTempVal.includes('fried') || highTempVal.includes('charred') || highTempVal.includes('high temp')) {
        damageCount += 1;
        damageHighlights.push('High-Temp Fried / Charred Food');
        damageActionHints.push('Avoid high-temp pan-frying or heavily browned/charred foods to minimize HCAs, PAHs, and acrylamide.');
      } else if (highTempVal.includes('no') || highTempVal.includes('safe') || highTempVal.includes('gentle')) {
        repairCount += 1;
        repairHighlights.push('Gentle & Clean Cooking');
      }
    }

    const smokedFishVal = getAnswer(['kitchen_smoked_fish', 'smoked_fish']).toLowerCase();
    if (smokedFishVal) {
      if (smokedFishVal.includes('yes') || smokedFishVal.includes('smoked') || smokedFishVal.includes('salted')) {
        damageCount += 1;
        damageHighlights.push('Smoked / Salted Fish (Nitrosamines)');
        damageActionHints.push('Avoid smoked or salt-cured fish containing high nitrosamines.');
      } else if (smokedFishVal.includes('no') || smokedFishVal.includes('clean')) {
        repairCount += 1;
        repairHighlights.push('Low Nitrosamine Diet');
      }
    }

    // Dental Health Check
    const dentalVal = getAnswer(['dental', 'dental_health']).toLowerCase();
    if (dentalVal) {
      if (dentalVal.includes('yes') || dentalVal.includes('sharp') || dentalVal.includes('discomfort') || dentalVal.includes('pain') || dentalVal.includes('ulcer') || dentalVal.includes('bleed')) {
        damageCount += 1;
        damageHighlights.push('Dental / Sharp Tooth Discomfort');
        damageActionHints.push('Consult a dentist to smooth sharp tooth edges and heal irritated oral mucosal tissue.');
      } else if (dentalVal.includes('no') || dentalVal.includes('healthy') || dentalVal.includes('clean') || dentalVal.includes('none')) {
        repairCount += 1;
        repairHighlights.push('Clean Dental & Oral Health');
      }
    }

    // 6. Gastritis / Acidity / Refined Sugar
    const gutVal = getAnswer(['gut_health', 'gastritis', 'damage_habits']).toLowerCase();
    if (gutVal) {
      if (gutVal.includes('gastritis') || gutVal.includes('acidity') || gutVal.includes('discomfort') || gutVal.includes('yes')) {
        damageCount += 1;
        damageHighlights.push('Gastric Acidity / Reflux');
        damageActionHints.push('Avoid spicy, fried, or highly acidic foods to soothe your stomach lining.');
      } else if (gutVal.includes('none') || gutVal.includes('healthy') || gutVal.includes('clean') || gutVal.includes('no')) {
        repairCount += 1;
        repairHighlights.push('Healthy Gut Balance');
      }
    }

    // Diet & Junk Food vs Balanced Nutrition
    const dietVal = getAnswer(['diet', 'balanced_diet', 'junk_food', 'nutrition']).toLowerCase();
    if (dietVal) {
      if (dietVal.includes('junk') || dietVal.includes('ultra-processed') || dietVal.includes('-1') || dietVal.includes('processed') || dietVal.includes('fast food')) {
        damageCount += 1;
        damageHighlights.push('Junk / Ultra-Processed Food');
        damageActionHints.push('Eliminate packaged foods with long shelf lives and chemical preservatives; aim for 50% fresh vegetables.');
      }
      if (dietVal.includes('balanced') || dietVal.includes('+1') || dietVal.includes('clean') || (!dietVal.includes('junk') && dietVal.includes('yes'))) {
        repairCount += 1;
        repairHighlights.push('50·25·25 Balanced Diet');
      }
    }

    // 7. Fasting (Circadian Repair)
    const fastingVal = getAnswer(['fasting', 'fasting_hours']).toLowerCase();
    if (fastingVal) {
      const numF = parseFloat(fastingVal);
      if (fastingVal.includes('yes') || fastingVal.includes('14') || fastingVal.includes('16') || fastingVal.includes('12') || fastingVal.includes('completed') || (!isNaN(numF) && numF >= 12)) {
        repairCount += 1;
        repairHighlights.push('Circadian Fasting (14h+)');
      } else {
        repairActionHints.push('Complete a 14-hour overnight fasting window to activate cellular autophagy.');
      }
    } else {
      repairActionHints.push('Target a 14-hour overnight fasting window to activate cellular autophagy.');
    }

    // 8. Movement / Physical Activity
    const movementVal = getAnswer(['movement', 'movement_mins', 'exercise']).toLowerCase();
    if (movementVal) {
      const isNoMovement = movementVal.includes('no movement') || movementVal.includes('no exercise') || movementVal.includes('rest day') || movementVal.includes('bed rest') || movementVal.includes('not today') || movementVal.includes('none') || movementVal.startsWith('0 min') || movementVal.includes(' 0 min') || movementVal.includes('zero min') || movementVal.includes('did not') || movementVal.includes("didn't") || movementVal.trim() === 'no';
      const numM = parseFloat(movementVal);
      if (!isNoMovement && (movementVal.includes('walk') || movementVal.includes('run') || movementVal.includes('30+') || movementVal.includes('yoga') || movementVal.includes('strength') || (!isNaN(numM) && numM >= 20) || (movementVal.includes('yes') && !movementVal.includes('no')))) {
        repairCount += 1;
        repairHighlights.push('20+ Mins Aerobic Movement');
      } else {
        repairActionHints.push('Take a brisk 20-minute walk or light exercise session tomorrow.');
      }
    } else {
      repairActionHints.push('Take a brisk 20-minute walk or light exercise session tomorrow.');
    }

    // 9. Antioxidants & Phytonutrients
    const antioxVal = getAnswer(['antioxidants', 'repair_habits']).toLowerCase();
    if (antioxVal) {
      const isNoAntiox = antioxVal.includes('not today') || antioxVal.includes('no') || antioxVal.includes('none') || antioxVal.includes('skip');
      if (!isNoAntiox && (antioxVal.includes('yes') || antioxVal.includes('consumed') || antioxVal.includes('berries') || antioxVal.includes('vegetables') || antioxVal.includes('greens') || antioxVal.includes('turmeric'))) {
        repairCount += 1;
        repairHighlights.push('Antioxidant Cellular Protection');
      } else {
        repairActionHints.push('Add antioxidant-rich berries, dark greens, or turmeric to your meals.');
      }
    } else {
      repairActionHints.push('Add antioxidant-rich berries, dark greens, or turmeric to your meals.');
    }

    // 10. Power of Breath
    const breathVal = getAnswer(['breath', 'power_of_breath', 'breathwork']).toLowerCase();
    if (breathVal) {
      const isNoBreath = breathVal.includes('not today') || breathVal.includes('no') || breathVal.includes('skip') || breathVal.includes('none');
      if (!isNoBreath && (breathVal.includes('yes') || breathVal.includes('practiced') || breathVal.includes('box') || breathVal.includes('pranayama') || breathVal.includes('5') || breathVal.includes('10'))) {
        repairCount += 1;
        repairHighlights.push('Power of Breath Reset');
      } else {
        repairActionHints.push('Practice 5 to 10 minutes of box breathing or slow pranayama to oxygenate cells.');
      }
    }

    // 11. Stillness & Meditation
    const stillnessVal = getAnswer(['stillness']).toLowerCase();
    if (stillnessVal) {
      const isNoStillness = stillnessVal.includes('not today') || stillnessVal.includes('no') || stillnessVal.includes('skip') || stillnessVal.includes('none');
      if (!isNoStillness && (stillnessVal.includes('yes') || stillnessVal.includes('sat') || stillnessVal.includes('practiced') || stillnessVal.includes('10+'))) {
        repairCount += 1;
        repairHighlights.push('Stillness & Meditation');
      }
    }

    // 12. Things You Love (Joy)
    const joyVal = getAnswer(['joy', 'loved', 'gratitude']).toLowerCase();
    if (joyVal) {
      const isNoJoy = joyVal.includes('not today') || joyVal.includes('no') || joyVal.includes('skip') || joyVal.includes('none');
      if (!isNoJoy && (joyVal.includes('yes') || joyVal.includes('done') || joyVal.includes('loved'))) {
        repairCount += 1;
        repairHighlights.push('Things You Love & Joy');
      }
    }

    // 13. Safer Personal Care Products
    const saferVal = getAnswer(['safer_products', 'saferproducts']).toLowerCase();
    if (saferVal) {
      const isNoSafer = saferVal.includes('not today') || saferVal.includes('no') || saferVal.includes('none') || saferVal.includes('skip') || saferVal.includes('synthetic');
      if (!isNoSafer && (saferVal.includes('yes') || saferVal.includes('safe') || saferVal.includes('clean'))) {
        repairCount += 1;
        repairHighlights.push('Safer Personal Care Products');
      }
    }

    // Dynamic consolidated priority action hints based on user's real answers
    const finalPriorityHints: string[] = [];
    if (damageActionHints.length > 0) {
      finalPriorityHints.push(damageActionHints[0]);
    } else if (damageCount > 0) {
      finalPriorityHints.push('Focus on reducing daily stress and avoiding processed snacks.');
    } else {
      finalPriorityHints.push('Maintain your zero damage streak by protecting against toxic exposures.');
    }

    if (repairActionHints.length > 0) {
      finalPriorityHints.push(repairActionHints[0]);
    } else {
      finalPriorityHints.push('Keep boosting your repair defense with 14-hour intermittent fasting and exercise.');
    }

    const tipsToReduceDamage: { title: string; desc: string; category: string }[] = [];

    const substancesAnswer = getAnswer(["substances", "genetics_substances", "environmental", "env_air", "env_pesticides", "env_microplastics", "env_water"]).toLowerCase();
    if (substancesAnswer && (substancesAnswer.includes("yes") || substancesAnswer.includes("exposed") || substancesAnswer.includes("chemical") || substancesAnswer.includes("plastic") || substancesAnswer.includes("smog") || substancesAnswer.includes("tap"))) {
      tipsToReduceDamage.push({
        title: "Environmental & Chemical Detox",
        desc: "Drink double-filtered water (RO + Activated Carbon) and ensure adequate ventilation to assist liver and cellular clearance.",
        category: "damage"
      });
    } else {
      tipsToReduceDamage.push({
        title: "Clean Day Environmental Shield",
        desc: "Continue protecting your cellular terrain by avoiding synthetic fragrances, industrial solvents, and pesticide residues.",
        category: "repair"
      });
    }

    const stressAnswer = getAnswer(["stress", "caregiver_stress"]).toLowerCase();
    if (stressAnswer && (stressAnswer.includes("high") || stressAnswer.includes("strain") || stressAnswer.includes("severe") || stressAnswer.includes("drained") || stressAnswer.includes("tense") || stressAnswer.includes("stress"))) {
      tipsToReduceDamage.push({
        title: "Vagus Nerve Reset (Lower Cortisol)",
        desc: "Practice 5 minutes of 4-7-8 diaphragmatic breathing before bed to neutralize stress hormones and prevent oxidative cellular damage.",
        category: "damage"
      });
    }

    const sleepAnswer = getAnswer(["sleep"]).toLowerCase();
    const sleepNum = parseFloat(sleepAnswer);
    if (!isNaN(sleepNum) && sleepNum < 7) {
      tipsToReduceDamage.push({
        title: "Circadian Sleep Optimization",
        desc: "Target a full 7-8 hour sleep window tonight in a cool, dark room. Deep delta sleep is the body’s primary DNA repair and autophagy phase.",
        category: "damage"
      });
    } else if (!isNaN(sleepNum) && sleepNum >= 7) {
      tipsToReduceDamage.push({
        title: "Restorative Sleep Architecture",
        desc: "Keep a consistent bedtime routine without blue light 1 hour before bed to sustain natural killer (NK) cell immune surveillance.",
        category: "repair"
      });
    }

    const fastingAnswer = getAnswer(["fasting", "fasting_hours"]).toLowerCase();
    if (fastingAnswer && (fastingAnswer.includes("yes") || fastingAnswer.includes("14") || fastingAnswer.includes("16") || fastingAnswer.includes("completed"))) {
      tipsToReduceDamage.push({
        title: "Sustain Autophagy Window",
        desc: "Break your fast with nutrient-dense whole foods, healthy fats (olive oil, avocados), and polyphenols to sustain cellular repair.",
        category: "repair"
      });
    } else {
      tipsToReduceDamage.push({
        title: "Cellular Autophagy Activation",
        desc: "Aim for an overnight 12 to 14-hour fasting window tomorrow to trigger cellular autophagy and mitochondrial renewal.",
        category: "repair"
      });
    }

    const kitchenAnswer = getAnswer(["kitchen", "kitchen_audit", "env_kitchen"]).toLowerCase();
    if (kitchenAnswer && (kitchenAnswer.includes("plastic") || kitchenAnswer.includes("non-stick") || kitchenAnswer.includes("risk"))) {
      tipsToReduceDamage.push({
        title: "Microplastic & Cookware Detox",
        desc: "Switch to glass or stainless steel food containers and avoid non-stick cookware to minimize synthetic plasticizer exposure.",
        category: "damage"
      });
    }

    return {
      damageScore: damageCount,
      repairScore: repairCount,
      netBalance: repairCount - damageCount,
      damageHighlights,
      repairHighlights,
      priorityActionHints: finalPriorityHints.slice(0, 2),
      tipsToReduceDamage: tipsToReduceDamage.slice(0, 3)
    };
  };

  const handleSaveReminder = async (time: string) => {
    if (!time) return;
    setReminderTime(time);
    setCustomTimeInput(time);
    setReminderEnabled(true);
    setReminderStatusMsg(localizeReminderMsg('set', formatDisplayTime(time), curLang));
    await scheduleDailyCheckinReminder(time);
    setTimeout(() => {
      setReminderStatusMsg('');
      setShowReminderSettings(false);
    }, 1200);
  };

  const handleCancelReminder = async () => {
    await cancelDailyCheckinReminder();
    setReminderEnabled(false);
    setReminderTime('');
    setReminderStatusMsg(localizeReminderMsg('off', '', curLang));
    setTimeout(() => {
      setReminderStatusMsg('');
      setShowReminderSettings(false);
    }, 1200);
  };

  const formatDisplayTime = (timeStr: string) => {
    if (!timeStr) return 'Off';
    const [hours, minutes] = timeStr.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) return timeStr;
    const period = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;
    const mStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${h12}:${mStr} ${period}`;
  };

  const calcIndianAQI = (pm25: number): number => {
    if (pm25 <= 0) return 0;
    if (pm25 <= 30) return Math.round((50 / 30) * pm25);
    if (pm25 <= 60) return Math.round(50 + (50 / 30) * (pm25 - 30));
    if (pm25 <= 90) return Math.round(100 + (100 / 30) * (pm25 - 60));
    if (pm25 <= 120) return Math.round(200 + (100 / 30) * (pm25 - 90));
    if (pm25 <= 250) return Math.round(300 + (100 / 130) * (pm25 - 120));
    return Math.round(400 + (100 / 100) * (pm25 - 250));
  };

  const fetchAndCacheLiveAQI = async () => {
    try {
      const fetchByCoords = async (lat: number, lon: number, cityName: string, isFallback: boolean) => {
        try {
          const res = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10&forecast_days=1`, { signal: timeoutSignal(8000) });
          if (!res.ok) return;
          const data = await res.json();
          const pm25 = Number((data.current?.pm2_5 || 12).toFixed(1));
          const inAqi = calcIndianAQI(pm25);
          const status = inAqi <= 50 ? 'Good' : inAqi <= 100 ? 'Satisfactory' : inAqi <= 200 ? 'Moderate' : inAqi <= 300 ? 'Poor' : 'Severe';
          localStorage.setItem('mito_live_aqi', JSON.stringify({
            inAqi,
            pm25,
            cityName,
            status,
            isFallback,
            updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }));
        } catch {}
      };

      const loc = await getDeviceLocation();
      if (loc) {
        try {
          const geoRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${loc.lat}&longitude=${loc.lon}&localityLanguage=en`, { signal: timeoutSignal(8000) });
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            const place = geoData.locality || geoData.city || geoData.principalSubdivision || 'Your City';
            await fetchByCoords(loc.lat, loc.lon, place, false);
            return;
          }
        } catch {}
        await fetchByCoords(loc.lat, loc.lon, 'Your City', false);
      } else {
        await fetchByCoords(12.9716, 77.5946, 'Bangalore', true);
      }
    } catch (e) {
      console.warn('Chatbot AQI background fetch error:', e);
    }
  };

  const curLang = normalizeLang(language);
  const localizeStepTitle = (stepId?: string, fallbackTitle?: string) =>
    locStepTitle(stepId, curLang, fallbackTitle);
  const localizeStepQuestion = (stepId?: string, fallbackPrompt?: string) =>
    locStepQuestion(stepId, fallbackPrompt, curLang);
  const localizeOptionText = (opt: string) =>
    locOptionText(opt, curLang);

  const getLiveAQIInfoString = (): string => {
    try {
      const raw = localStorage.getItem('mito_live_aqi');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.inAqi != null) {
          return localizeAQIStatus(parsed.status || 'Tracked', parsed.inAqi, parsed.cityName, curLang);
        }
      }
    } catch (e) {}
    return localizeAQIStatus('Moderate', 65, undefined, curLang);
  };

  const formatQuestionPromptWithAQI = (stepId: string, prompt: string): string => {
    if (!prompt) return prompt;
    const s = (stepId || '').toLowerCase();
    const pLower = prompt.toLowerCase();
    if (s === 'env_air' || s.includes('air') || pLower.includes('air pollution') || pLower.includes('smog') || pLower.includes('traffic') || pLower.includes('incense')) {
      const aqiPrefix = getLiveAQIInfoString();
      if (!prompt.includes('Live Air Quality') && !prompt.includes('AQI') && !prompt.includes('காற்றின் தரம்') && !prompt.includes('वायु गुणवत्ता')) {
        return `${aqiPrefix}${prompt}`;
      }
    }
    return prompt;
  };

  useEffect(() => {
    if (editingMessageId) {
      setTimeout(() => editInputRef.current?.focus(), 100);
    }
  }, [editingMessageId]);

  // Text-To-Speech (Native Android/iOS + Web Speech Synthesis fallback)
  const speakQuestion = async (text: string, onDone?: () => void, customRate?: number, startOffset = 0) => {
    // Immediately stop mic so it doesn't record speaker audio
    stopListening();

    if (isVoiceMutedRef.current) {
      setIsSpeaking(false);
      if (onDone) {
        setTimeout(onDone, 300);
      }
      return;
    }

    setIsSpeaking(true);
    lastSpokenTextRef.current = text;
    lastOnDoneRef.current = onDone;
    const gen = ++speechGenRef.current;
    const isSuperseded = () => supersededGenRef.current === gen;
    speechOffsetRef.current = startOffset;
    spokenIndexRef.current = 0;

    const fullClean = text.replace(/[*_#•]/g, '').trim();
    const clean = fullClean.slice(startOffset).trim() ? fullClean.slice(startOffset) : fullClean;
    if (!clean) {
      setIsSpeaking(false);
      if (onDone) onDone();
      return;
    }

    const ttsLocale = currentLanguageOption?.localeTag || (language === 'ta' ? 'ta-IN' : language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : language === 'te' ? 'te-IN' : 'en-US');
    const effectiveRate = typeof customRate === 'number' ? customRate : (ttsSpeedRef.current || ttsSpeed || 1.0);

    // ── NATIVE CAPACITOR (Android & iOS) ──
    if (Capacitor.isNativePlatform()) {
      try {
        setIsSpeaking(true);
        try { await TextToSpeech.stop(); } catch {}
        setNativeRangeHandler((start) => { if (speechGenRef.current === gen) spokenIndexRef.current = start; });
        await TextToSpeech.speak({
          text: clean,
          lang: ttsLocale,
          rate: effectiveRate,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient'
        });
      } catch (err) {
        console.warn('Native TTS error:', err);
      } finally {
        if (!isSuperseded()) {
          setIsSpeaking(false);
          if (onDone) {
            setTimeout(onDone, 400);
          }
        }
      }
      return;
    }

    // ── WEB BROWSER FALLBACK ──
    if (!window.speechSynthesis) {
      if (onDone) onDone();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = effectiveRate;
      utterance.pitch = 1.0;
      utterance.lang = ttsLocale;

      // Pick best matching voice for current language
      const voices = window.speechSynthesis.getVoices();
      const langCode = (language || 'en').toLowerCase();
      const targetPrefix = ttsLocale.toLowerCase().split('-')[0];

      if (voices.length > 0) {
        const matchedVoice = voices.find(v => {
          const vLang = v.lang.toLowerCase().replace('_', '-');
          const vName = v.name.toLowerCase();
          if (langCode === 'ta') return vLang.startsWith('ta') || vName.includes('tamil');
          if (langCode === 'te') return vLang.startsWith('te') || vName.includes('telugu');
          if (langCode === 'hi') return vLang.startsWith('hi') || vName.includes('hindi');
          if (langCode === 'kn') return vLang.startsWith('kn') || vName.includes('kannada');
          if (langCode === 'en') return vLang.startsWith('en');
          return vLang.startsWith(targetPrefix);
        });

        if (matchedVoice) {
          utterance.voice = matchedVoice;
        } else if (langCode === 'en') {
          const enVoice = voices.find(v => 
            v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Siri') || v.name.includes('Alex'))
          ) || voices[0];
          if (enVoice) utterance.voice = enVoice;
        }
        // If not English and no voice matches the list, we deliberately do NOT set utterance.voice to an English voice.
        // Leaving utterance.voice unset lets the browser and OS handle utterance.lang properly without English corruption.
      }

      let doneFired = false;
      const handleFinish = () => {
        if (doneFired || isSuperseded()) return;
        doneFired = true;
        setIsSpeaking(false);
        if (onDone) {
          setTimeout(onDone, 400);
        }
      };

      utterance.onend = handleFinish;
      utterance.onerror = handleFinish;
      utterance.onboundary = (e: SpeechSynthesisEvent) => {
        if (speechGenRef.current === gen && typeof e.charIndex === 'number') spokenIndexRef.current = e.charIndex;
      };

      utterance.onstart = () => {
        setIsSpeaking(true);
        window.speechSynthesis.resume();
      };

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('TTS error:', e);
      setIsSpeaking(false);
      if (onDone) onDone();
    }
  };

  const toggleVoiceMute = async () => {
    const next = !isVoiceMuted;
    setIsVoiceMuted(next);
    isVoiceMutedRef.current = next; // Immediately update ref for instant response
    localStorage.setItem('mito_ai_voice_muted', String(next));

    if (next) {
      setIsSpeaking(false);
      if (Capacitor.isNativePlatform()) {
        try { await TextToSpeech.stop(); } catch {}
      } else if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } else {
      if (Capacitor.isNativePlatform()) {
        try { await TextToSpeech.stop(); } catch {}
      } else if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume();
      }
      // When unmuting, immediately speak current active step question or last message
      const currentStep = workflowRef.current?.steps[activeStepIndexRef.current];
      const lastBotMsg = [...(messagesRef.current || [])].reverse().find(m => m.sender === 'bot');
      const textToSpeak = (currentStep ? formatQuestionPromptWithAQI(currentStep.stepId, localizeStepQuestion(currentStep.stepId, currentStep.questionPrompt)) : null) || lastBotMsg?.text || (language === 'ta' ? 'அனைத்து தினசரி சரிபார்ப்புகளும் முடிவடைந்தன.' : language === 'hi' ? 'सभी दैनिक चेक-इन पूरे हो गए।' : language === 'kn' ? 'ಎಲ್ಲಾ ದೈನಂದಿನ ಚೆಕ್-ಇನ್‌ಗಳು ಪೂರ್ಣಗೊಂಡಿವೆ.' : 'All daily check-ins completed. Your data is synced.');
      speakQuestion(textToSpeak);
    }
  };

  const handleCycleSpeed = () => {
    const nextSpeed = cycleTtsSpeed();
    ttsSpeedRef.current = nextSpeed;
    if (isSpeaking && lastSpokenTextRef.current && !isVoiceMutedRef.current) {
      // Continue from the word being spoken (not from the start) and keep the original "done" step
      const fullClean = lastSpokenTextRef.current.replace(/[*_#•]/g, '').trim();
      const resumeAt = snapToWordStart(fullClean, speechOffsetRef.current + spokenIndexRef.current);
      const textToResume = lastSpokenTextRef.current;
      const onDoneToKeep = lastOnDoneRef.current;
      supersededGenRef.current = speechGenRef.current;
      if (Capacitor.isNativePlatform()) {
        try { TextToSpeech.stop(); } catch {}
      } else if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      setTimeout(() => {
        speakQuestion(textToResume, onDoneToKeep, nextSpeed, resumeAt);
      }, 80);
    }
  };


  const validateAndMapAnswer = (
    inputText: string,
    currentStep?: WorkflowStep
  ): { valid: boolean; mappedValue: string; clarificationMsg?: string } => {
    if (!inputText || !inputText.trim()) {
      return { valid: false, mappedValue: '', clarificationMsg: localizeClarification('empty', curLang) };
    }

    const clean = inputText.trim().toLowerCase();
    if (!currentStep) {
      return { valid: true, mappedValue: inputText.trim() };
    }

    const { inputType, options = [], stepId = '' } = currentStep;
    const s = stepId.toLowerCase();

    // ── 1. NUMBER / SLEEP TYPE ──
    if (inputType === 'NUMBER' || s === 'sleep' || s === 'glucose_check') {
      const match = clean.match(/(\d+(\.\d+)?)/);
      if (match) {
        const numVal = parseFloat(match[1]);
        if (s === 'sleep') {
          if (numVal >= 0 && numVal <= 24) {
            return { valid: true, mappedValue: `${numVal}` };
          } else {
            return { valid: false, mappedValue: '', clarificationMsg: localizeClarification('sleep', curLang) };
          }
        }
        return { valid: true, mappedValue: `${numVal}` };
      }
      return { valid: false, mappedValue: '', clarificationMsg: localizeClarification('number', curLang) };
    }

    // ── 2. OPTIONS / YES_NO TYPES ──
    if (inputType === 'OPTIONS' || inputType === 'YES_NO') {
      if (options.length === 0) {
        return { valid: true, mappedValue: inputText.trim() };
      }

      // First try canonical dictionary & substring mapper for active language
      const mappedCanonical = mapLocalizedInputToCanonical(inputText, options, curLang);
      if (mappedCanonical) {
        return { valid: true, mappedValue: mappedCanonical };
      }

      // Exact match with an option
      const exact = options.find(o => o.toLowerCase() === clean);
      if (exact) return { valid: true, mappedValue: exact };

      // Exact match with localized option text (e.g. Tamil, Telugu, Hindi, Kannada)
      const locExact = options.find(o => {
        const loc = localizeOptionText(o).toLowerCase();
        return loc === clean || loc.replace(/[()]/g, ' ').trim() === clean;
      });
      if (locExact) return { valid: true, mappedValue: locExact };

      // Substring match
      const sub = options.find(o => {
        const oLower = o.toLowerCase();
        const stripped = oLower.replace(/[()]/g, ' ');
        return stripped.includes(clean) || clean.includes(oLower);
      });
      if (sub) return { valid: true, mappedValue: sub };

      // Substring match with localized option text
      const locSub = options.find(o => {
        const loc = localizeOptionText(o).toLowerCase();
        const stripped = loc.replace(/[()]/g, ' ');
        return stripped.includes(clean) || clean.includes(stripped);
      });
      if (locSub) return { valid: true, mappedValue: locSub };

      // Step-specific smart semantic matching
      // STRESS
      if (s === 'stress' || s === 'caregiver_stress' || s === 'found_stress' || s === 'pcod_stress' || s === 'diab_stress' || s === 'htn_stress' || s === 'cardiac_stress') {
        if (['calm', 'no stress', 'zero', 'peaceful', 'none', 'good', 'fine', 'relaxed', 'normal', 'low stress', 'அமைதி', 'शांत', 'ಶಾಂತ', 'శాంత'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('calm') || o.toLowerCase().includes('no stress')) || options[0] };
        }
        if (['mild', 'little', 'slightly', 'small', 'லேசான', 'हल्की', 'ಸೌಮ್ಯ', 'తేలికపాటి'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('mild')) || options[1] };
        }
        if (['moderate', 'medium', 'average', 'some', 'okay', 'மிதமான', 'मध्यम', 'ಮಧ್ಯಮ', 'మితమైన'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('moderate')) || options[2] || options[1] };
        }
        if (['high', 'severe', 'lot of stress', 'heavy', 'extreme', 'overwhelmed', 'drained', 'very stressed', 'அதிக', 'அத்தியாவசிய', 'अत्यधिक', 'ಹೆಚ್ಚಿನ', 'అధిక'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('high')) || options[options.length - 1] };
        }
      }

      // RESTING BREATH RATE & STRESS ASSESSMENT
      if (s === 'stress_breath_rate') {
        const numMatch = clean.match(/(\d+)/);
        if (numMatch) {
          const count = parseInt(numMatch[1], 10);
          if (count <= 12) {
            return { valid: true, mappedValue: options.find(o => o.includes('≤12') || o.toLowerCase().includes('calm')) || options[0] };
          } else {
            return { valid: true, mappedValue: options.find(o => o.includes('>12') || o.toLowerCase().includes('elevated')) || options[options.length - 1] };
          }
        }
        if (['calm', 'low', 'normal', 'slow', 'peaceful', 'good', 'fine', 'steady', '<=12', '≤12', 'அமைதி', 'சாதாரண', 'மெதுவான', 'शांत', 'सामान्य', 'धीमी', 'ಶಾಂತ', 'ಸಾಮಾನ್ಯ', 'ప్రశాంతం', 'సాధారణ'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('≤12') || o.toLowerCase().includes('calm')) || options[0] };
        }
        if (['elevated', 'high', 'fast', 'rapid', 'tense', 'stressed', 'gasp', 'heavy', '>12', 'அதிக', 'அதிவேக', 'கூடுதல்', 'अत्यधिक', 'तेज', 'बढ़ा', 'ಹೆಚ್ಚು', 'ವೇಗ', 'అధిక', 'వేగంగా'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('>12') || o.toLowerCase().includes('elevated')) || options[options.length - 1] };
        }
      }

      // SLEEP LATENCY CHECK
      if (s === 'sleep_latency') {
        if (['no', 'easily', 'fast', 'quick', 'easy', 'immediate', 'sound', 'good', 'இல்லை', 'எளிதாக', 'नहीं', 'आसानी', 'ಇಲ್ಲ', 'ಸುಲಭ', 'లేదు', 'సులభ'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().startsWith('no') || o.toLowerCase().includes('easily')) || options[0] };
        }
        if (['yes', 'takes', '30', 'hard', 'difficult', 'insomnia', 'delay', 'trouble', 'long', 'late', 'struggle', 'ஆம்', 'சிரமம்', 'हाँ', 'कठिनाई', 'हौదు', 'ಕಷ್ಟ', 'అవును', 'ఇబ్బంది'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().startsWith('yes') || o.toLowerCase().includes('30+')) || options[options.length - 1] };
        }
      }

      // SLEEP SNORING CHECK
      if (s === 'snoring' || s === 'sleep_snoring') {
        if (['no', 'quiet', 'peaceful', 'silent', 'clean', 'none', 'never', 'sound', 'இல்லை', 'அமைதி', 'नहीं', 'शांत', 'ಇಲ್ಲ', 'ಶಾಂತ', 'లేదు', 'ప్రశాంత'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().startsWith('no') || o.toLowerCase().includes('quiet')) || options[0] };
        }
        if (['yes', 'snore', 'snoring', 'gasp', 'airway', 'loud', 'apnea', 'choke', 'dry mouth', 'ஆம்', 'குறட்டை', 'हाँ', 'खर्राटे', 'ಹೌದು', 'ಗೊರಕೆ', 'అవును', 'గురక'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().startsWith('yes') || o.toLowerCase().includes('snoring') || o.toLowerCase().includes('airway')) || options[options.length - 1] };
        }
      }

      // FASTING
      if (s === 'fasting') {
        if (['16', '17', '18', '19', '20', '24', 'omad', 'long fast'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('16+')) || options[0] };
        }
        if (['12', '13', '14', '15'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('12-16')) || options[1] };
        }
        if (['partial', 'less than 12', 'under 12', '8 hours', '10 hours', 'பகுதி', 'आंशिक', 'ಭಾಗಶಃ', 'పాక్షిక'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('<12') || o.toLowerCase().includes('partial')) || options[2] };
        }
        if (['no', 'skip', 'didn\'t fast', 'ate normal', 'none', 'தவிர்', 'छोड़', 'ಬಿಟ್ಟು', 'దాటవే'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('skip') || o.toLowerCase().includes('no')) || options[options.length - 1] };
        }
      }

      // MOVEMENT
      if (s === 'movement') {
        if (['30', '40', '45', '60', 'brisk', 'long walk', 'workout', 'gym', 'run', 'நடை', 'दौड़', 'ನಡಿಗೆ', 'నడక'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('30+')) || options[0] };
        }
        if (['yoga', 'stretch', 'stretching', 'pilates', 'mobility', 'யோகா', 'योग', 'ಯೋಗ', 'యోగా'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('yoga')) || options[1] };
        }
        if (['light', 'short walk', '10 min', '15 min', '<20', 'less than 20', 'லேசான', 'हल्की', 'ಲಘು', 'తేలికపాటి'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('<20') || o.toLowerCase().includes('light')) || options[2] };
        }
        if (['bed rest', 'rest only', 'no movement', 'none', 'tired', 'rest', 'ஓய்வு', 'विश्राम', 'ವಿಶ್ರಾಂತಿ', 'విశ్రాంతి'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('bed') || o.toLowerCase().includes('rest')) || options[options.length - 1] };
        }
      }

      // ALCOHOL
      if (s === 'alcohol') {
        if (['no', 'none', 'clean', 'zero', 'didn\'t drink', 'not today', 'sober', 'சுத்தமான', 'स्वच्छ', 'ಸ್ವಚ್ಛ', 'స్వచ్ఛమైన'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('no alcohol') || o.toLowerCase().includes('clean')) || options[0] };
        }
        if (['1', '2', 'one', 'two', 'couple', 'beer', 'glass'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('1-2')) || options[1] };
        }
        if (['3', '4', '5', 'heavy', 'lot', 'many', 'party'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.includes('3+')) || options[options.length - 1] };
        }
      }

      // GUT HEALTH
      if (s === 'gut_health') {
        if (['no', 'healthy', 'fine', 'good', 'neither', 'no issue', 'clean', 'calm', 'ஆரோக்கியம்', 'स्वस्थ', 'ಆರೋಗ್ಯಕರ', 'ఆరోగ్యకర'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('no issues') || o.toLowerCase().includes('healthy')) || options[0] };
        }
        if (['both', 'all', 'இரண்டும்', 'दोनों', 'ಎರಡೂ', 'రెండూ'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('both')) || options[options.length - 1] };
        }
        if (['gastritis', 'acidity', 'gas', 'acid', 'stomach', 'heartburn', 'bloating', 'அசிடிட்டி', 'एसिडिटी', 'ಅಸಿಡಿಟಿ', 'ఎసిడిటీ'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('gastritis') || o.toLowerCase().includes('acidity')) || options[1] };
        }
        if (['dental', 'tooth', 'teeth', 'gum', 'mouth', 'oral', 'பல்', 'दांत', 'ಹಲ್ಲು', 'పంటి'].some(w => clean.includes(w))) {
          return { valid: true, mappedValue: options.find(o => o.toLowerCase().includes('dental')) || options[2] };
        }
      }

      // GENERAL POSITIVE INTENTS (Multilingual: EN, TA, HI, KN, TE)
      if ([
        'yes', 'yeah', 'yep', 'done', 'completed', 'good', 'true', 'taken', 'did', 'practiced', 'safe', 'clean', 'positive',
        'ஆம்', 'ஆமாம்', 'சரி', 'முடிந்தது',
        'हाँ', 'हां', 'सही', 'किया',
        'ಹೌದು', 'ಸರಿ', 'ಮಾಡಿದ್ದೇನೆ',
        'అవును', 'సరే', 'పూర్తయింది', 'చేశాను'
      ].some(w => clean.includes(w))) {
        const posOpt = options.find(o => 
          o.toLowerCase().startsWith('yes') || 
          o.toLowerCase().includes('consumed') || 
          o.toLowerCase().includes('practiced') || 
          o.toLowerCase().includes('safe') || 
          o.toLowerCase().includes('clean') ||
          (o.toLowerCase().startsWith('no') && (s.startsWith('env_') || s === 'smoking' || s === 'genetics' || s === 'substances'))
        );
        if (posOpt) return { valid: true, mappedValue: posOpt };
        return { valid: true, mappedValue: options[0] };
      }

      // GENERAL NEGATIVE INTENTS (Multilingual: EN, TA, HI, KN, TE)
      if ([
        'no', 'nope', 'nah', 'not today', 'none', 'skipped', 'missed', 'never', 'zero', 'negative', 'avoided',
        'இல்லை', 'தவிர்', 'இன்று இல்லை',
        'नहीं', 'छोड़ें', 'आज नहीं',
        'ಇಲ್ಲ', 'ಬಿಟ್ಟುಬಿಡಿ', 'ಇಂದಲ್ಲ',
        'లేదు', 'వద్దు', 'దాటవేయి', 'ఈరోజు కాదు'
      ].some(w => clean.includes(w))) {
        const negOpt = options.find(o => 
          o.toLowerCase().includes('not today') || 
          o.toLowerCase().includes('skipped') || 
          o.toLowerCase().includes('no family') ||
          o.toLowerCase().includes('no alcohol') ||
          o.toLowerCase().startsWith('no') ||
          (o.toLowerCase().startsWith('yes') && (s.startsWith('env_') || s === 'smoking' || s === 'substances'))
        );
        if (negOpt) return { valid: true, mappedValue: negOpt };
        return { valid: true, mappedValue: options[options.length - 1] };
      }

      // If unrecognized/irrelevant speech:
      return {
        valid: false,
        mappedValue: '',
        clarificationMsg: localizeClarification('unrecognized', curLang, options)
      };
    }

    return { valid: true, mappedValue: inputText.trim() };
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        const old = recognitionRef.current;
        old.onstart = null; old.onresult = null; old.onerror = null; old.onend = null;
        old.stop();
        old.abort();
      } catch (e) {}
      recognitionRef.current = null;
    }
  };


  const getConditionWorkflow = (targetMode: string): Workflow | null => {
    if (targetMode === 'AGEING') {
      return {
        name: 'Healthy Ageing & Longevity Protocol',
        targetMode: 'AGEING',
        steps: [
          {
            stepId: 'found_exercise',
            title: 'Daily Movement',
            questionPrompt: 'Did you get in some exercise or resistance movement today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 1,
            isEnabled: true
          },
          {
            stepId: 'found_sleep',
            title: '8 Hours Sleep',
            questionPrompt: 'Did you get 8 hours of restorative sleep last night?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 2,
            isEnabled: true
          },
          {
            stepId: 'sleep_latency',
            title: 'Sleep Latency Check',
            questionPrompt: 'Did you have difficulty in beginning to fall asleep?',
            inputType: 'YES_NO',
            options: ['No (Fall Asleep Easily)', 'Yes (Takes 30+ mins)'],
            order: 3,
            isEnabled: true
          },
          {
            stepId: 'snoring',
            title: 'Sleep Snoring & Airway Check',
            questionPrompt: 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?',
            inputType: 'YES_NO',
            options: ['No (Quiet Peaceful Sleep)', 'Yes (Snoring / Airway Gasps)'],
            order: 4,
            isEnabled: true
          },
          {
            stepId: 'found_diet',
            title: 'Whole-Food Diet',
            questionPrompt: 'Did you eat a balanced, whole-food diet with minimal processed foods today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 5,
            isEnabled: true
          },
          {
            stepId: 'found_fasting',
            title: 'Fasting Window',
            questionPrompt: 'Did you adhere to your intermittent circadian fasting window today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 6,
            isEnabled: true
          },
          {
            stepId: 'found_antioxidants',
            title: 'Antioxidant Foods',
            questionPrompt: 'Did you include antioxidant-rich vegetables, berries, or greens today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 7,
            isEnabled: true
          },
          {
            stepId: 'found_stress',
            title: 'Stress Level',
            questionPrompt: 'On a scale from 1 (Calm) to 10 (High), what was your stress level today?',
            inputType: 'NUMBER',
            order: 8,
            isEnabled: true
          },
          {
            stepId: 'stress_breath_rate',
            title: 'Resting Breath Rate & Stress Check',
            questionPrompt: 'What is your resting breath rate right now (inhalations per minute)? More than 12 breaths per minute indicates elevated sympathetic stress.',
            inputType: 'OPTIONS',
            options: ['Calm (≤12 / min)', 'Elevated (>12 / min)'],
            order: 9,
            isEnabled: true
          }
        ]
      };
    }
    if (targetMode === 'PCOD') {
      return {
        name: 'PCOD & Hormonal Balance Protocol',
        targetMode: 'PCOD',
        steps: [
          {
            stepId: 'pcod_exercise',
            title: '20 Min Exercise',
            questionPrompt: 'Did you complete 20 minutes of exercise or strength movement today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 1,
            isEnabled: true
          },
          {
            stepId: 'pcod_junk',
            title: 'Junk / Processed Food',
            questionPrompt: 'Did you consume any junk food, refined sugar, or ultra-processed snacks today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 2,
            isEnabled: true
          },
          {
            stepId: 'pcod_sleep',
            title: '8 Hours Sleep',
            questionPrompt: 'Did you get 8 hours of restorative sleep?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 3,
            isEnabled: true
          },
          {
            stepId: 'sleep_latency',
            title: 'Sleep Latency Check',
            questionPrompt: 'Did you have difficulty in beginning to fall asleep?',
            inputType: 'YES_NO',
            options: ['No (Fall Asleep Easily)', 'Yes (Takes 30+ mins)'],
            order: 4,
            isEnabled: true
          },
          {
            stepId: 'snoring',
            title: 'Sleep Snoring & Airway Check',
            questionPrompt: 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?',
            inputType: 'YES_NO',
            options: ['No (Quiet Peaceful Sleep)', 'Yes (Snoring / Airway Gasps)'],
            order: 5,
            isEnabled: true
          },
          {
            stepId: 'pcod_stress',
            title: 'Stress Scale',
            questionPrompt: 'On a scale from 1 to 10, how stressed did you feel today?',
            inputType: 'NUMBER',
            order: 6,
            isEnabled: true
          },
          {
            stepId: 'stress_breath_rate',
            title: 'Resting Breath Rate & Stress Check',
            questionPrompt: 'What is your resting breath rate right now (inhalations per minute)? More than 12 breaths per minute indicates elevated sympathetic stress.',
            inputType: 'OPTIONS',
            options: ['Calm (≤12 / min)', 'Elevated (>12 / min)'],
            order: 7,
            isEnabled: true
          },
          {
            stepId: 'pcod_hirsutism',
            title: 'Symptom Check-in',
            questionPrompt: 'Are you noticing any excess facial/body hair growth (hirsutism) or hormonal breakouts?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 8,
            isEnabled: true
          }
        ]
      };
    }
    if (targetMode === 'DIABETES') {
      return {
        name: 'Diabetes & Glycemic Protocol',
        targetMode: 'DIABETES',
        steps: [
          {
            stepId: 'diab_exercise',
            title: '20 Min Exercise',
            questionPrompt: 'Did you get in at least 20 minutes of exercise or walking today to activate glucose uptake?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 1,
            isEnabled: true
          },
          {
            stepId: 'diab_alcohol',
            title: 'Alcohol Intake',
            questionPrompt: 'Did you have any alcoholic beverages today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 2,
            isEnabled: true
          },
          {
            stepId: 'diab_junk',
            title: 'High-Carb / Sugar Foods',
            questionPrompt: 'Did you eat high-carb, sugary, or refined junk food today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 3,
            isEnabled: true
          },
          {
            stepId: 'diab_sleep',
            title: '8 Hours Sleep',
            questionPrompt: 'Did you sleep 8 hours last night to maintain healthy insulin sensitivity?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 4,
            isEnabled: true
          },
          {
            stepId: 'sleep_latency',
            title: 'Sleep Latency Check',
            questionPrompt: 'Did you have difficulty in beginning to fall asleep?',
            inputType: 'YES_NO',
            options: ['No (Fall Asleep Easily)', 'Yes (Takes 30+ mins)'],
            order: 5,
            isEnabled: true
          },
          {
            stepId: 'snoring',
            title: 'Sleep Snoring & Airway Check',
            questionPrompt: 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?',
            inputType: 'YES_NO',
            options: ['No (Quiet Peaceful Sleep)', 'Yes (Snoring / Airway Gasps)'],
            order: 6,
            isEnabled: true
          },
          {
            stepId: 'diab_stress',
            title: 'Stress Level',
            questionPrompt: 'On a scale from 1 (Calm) to 10 (High), what was your stress level today?',
            inputType: 'NUMBER',
            order: 7,
            isEnabled: true
          },
          {
            stepId: 'stress_breath_rate',
            title: 'Resting Breath Rate & Stress Check',
            questionPrompt: 'What is your resting breath rate right now (inhalations per minute)? More than 12 breaths per minute indicates elevated sympathetic stress.',
            inputType: 'OPTIONS',
            options: ['Calm (≤12 / min)', 'Elevated (>12 / min)'],
            order: 8,
            isEnabled: true
          }
        ]
      };
    }
    if (targetMode === 'HYPERTENSION') {
      return {
        name: 'Hypertension & Blood Pressure Protocol',
        targetMode: 'HYPERTENSION',
        steps: [
          {
            stepId: 'htn_exercise',
            title: '20 Min Exercise',
            questionPrompt: 'Did you get in at least 20 minutes of cardiovascular exercise or walking today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 1,
            isEnabled: true
          },
          {
            stepId: 'htn_meditated',
            title: 'Meditation & Breathwork',
            questionPrompt: 'Did you meditate or practice 10 minutes of deep slow breathing today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 2,
            isEnabled: true
          },
          {
            stepId: 'htn_lowsalt',
            title: 'Low-Salt DASH Diet',
            questionPrompt: 'Did you stick to a low-salt, DASH-friendly whole food diet today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 3,
            isEnabled: true
          },
          {
            stepId: 'htn_sleep',
            title: '8 Hours Sleep',
            questionPrompt: 'Did you get 8 hours of sleep last night?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 4,
            isEnabled: true
          },
          {
            stepId: 'sleep_latency',
            title: 'Sleep Latency Check',
            questionPrompt: 'Did you have difficulty in beginning to fall asleep?',
            inputType: 'YES_NO',
            options: ['No (Fall Asleep Easily)', 'Yes (Takes 30+ mins)'],
            order: 5,
            isEnabled: true
          },
          {
            stepId: 'snoring',
            title: 'Sleep Snoring & Airway Check',
            questionPrompt: 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?',
            inputType: 'YES_NO',
            options: ['No (Quiet Peaceful Sleep)', 'Yes (Snoring / Airway Gasps)'],
            order: 6,
            isEnabled: true
          },
          {
            stepId: 'htn_stress',
            title: 'Stress Level',
            questionPrompt: 'On a scale from 1 to 10, how was your stress and vascular tension today?',
            inputType: 'NUMBER',
            order: 7,
            isEnabled: true
          },
          {
            stepId: 'stress_breath_rate',
            title: 'Resting Breath Rate & Stress Check',
            questionPrompt: 'What is your resting breath rate right now (inhalations per minute)? More than 12 breaths per minute indicates elevated sympathetic stress.',
            inputType: 'OPTIONS',
            options: ['Calm (≤12 / min)', 'Elevated (>12 / min)'],
            order: 8,
            isEnabled: true
          }
        ]
      };
    }
    if (targetMode === 'PARKINSON') {
      return {
        name: "Parkinson's Motor & Dopamine Protocol",
        targetMode: 'PARKINSON',
        steps: [
          {
            stepId: 'pd_tremor',
            title: 'Tremor Severity',
            questionPrompt: 'On a scale from 1 (Minimal) to 10 (Severe), how is your tremor today?',
            inputType: 'NUMBER',
            order: 1,
            isEnabled: true
          },
          {
            stepId: 'pd_rigidity',
            title: 'Muscle Rigidity',
            questionPrompt: 'On a scale from 1 (Loose) to 10 (Very Stiff), rate your muscle stiffness today:',
            inputType: 'NUMBER',
            order: 2,
            isEnabled: true
          },
          {
            stepId: 'pd_bradykinesia',
            title: 'Movement Slowness',
            questionPrompt: 'On a scale from 1 to 10, rate any slowness of movement (bradykinesia) today:',
            inputType: 'NUMBER',
            order: 3,
            isEnabled: true
          },
          {
            stepId: 'pd_sleep',
            title: '8 Hours Sleep',
            questionPrompt: 'Did you get 8 hours of restful sleep last night?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 4,
            isEnabled: true
          },
          {
            stepId: 'sleep_latency',
            title: 'Sleep Latency Check',
            questionPrompt: 'Did you have difficulty in beginning to fall asleep?',
            inputType: 'YES_NO',
            options: ['No (Fall Asleep Easily)', 'Yes (Takes 30+ mins)'],
            order: 5,
            isEnabled: true
          },
          {
            stepId: 'snoring',
            title: 'Sleep Snoring & Airway Check',
            questionPrompt: 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?',
            inputType: 'YES_NO',
            options: ['No (Quiet Peaceful Sleep)', 'Yes (Snoring / Airway Gasps)'],
            order: 6,
            isEnabled: true
          },
          {
            stepId: 'stress_breath_rate',
            title: 'Resting Breath Rate & Stress Check',
            questionPrompt: 'What is your resting breath rate right now (inhalations per minute)? More than 12 breaths per minute indicates elevated sympathetic stress.',
            inputType: 'OPTIONS',
            options: ['Calm (≤12 / min)', 'Elevated (>12 / min)'],
            order: 7,
            isEnabled: true
          },
          {
            stepId: 'pd_loved',
            title: 'Dopamine Booster',
            questionPrompt: 'Did you engage in an activity you love, spend time in sunlight, or enjoy dark chocolate today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 8,
            isEnabled: true
          }
        ]
      };
    }
    if (targetMode === 'CARDIAC') {
      return {
        name: 'Cardiovascular Health Protocol',
        targetMode: 'CARDIAC',
        steps: [
          {
            stepId: 'cardiac_exercise',
            title: 'Cardiovascular Movement',
            questionPrompt: 'Did you complete 20 minutes of cardio or light movement today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 1,
            isEnabled: true
          },
          {
            stepId: 'cardiac_lowsalt',
            title: 'Low-Salt Meals',
            questionPrompt: 'Did you eat low-salt meals to protect arterial pressure today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 2,
            isEnabled: true
          },
          {
            stepId: 'cardiac_lowjunk',
            title: 'Low-Sugar / Low-Fat',
            questionPrompt: 'Did you eat low-sugar and low-fat whole foods today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 3,
            isEnabled: true
          },
          {
            stepId: 'cardiac_alcohol',
            title: 'Alcohol Intake',
            questionPrompt: 'Did you drink any alcohol today?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 4,
            isEnabled: true
          },
          {
            stepId: 'cardiac_sleep',
            title: '8 Hours Sleep',
            questionPrompt: 'Did you sleep 8 hours last night?',
            inputType: 'YES_NO',
            options: ['Yes', 'No'],
            order: 5,
            isEnabled: true
          },
          {
            stepId: 'sleep_latency',
            title: 'Sleep Latency Check',
            questionPrompt: 'Did you have difficulty in beginning to fall asleep?',
            inputType: 'YES_NO',
            options: ['No (Fall Asleep Easily)', 'Yes (Takes 30+ mins)'],
            order: 6,
            isEnabled: true
          },
          {
            stepId: 'snoring',
            title: 'Sleep Snoring & Airway Check',
            questionPrompt: 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?',
            inputType: 'YES_NO',
            options: ['No (Quiet Peaceful Sleep)', 'Yes (Snoring / Airway Gasps)'],
            order: 7,
            isEnabled: true
          },
          {
            stepId: 'cardiac_stress',
            title: 'Stress Level',
            questionPrompt: 'On a scale from 1 (Calm) to 10 (High), what was your stress level today?',
            inputType: 'NUMBER',
            order: 8,
            isEnabled: true
          },
          {
            stepId: 'stress_breath_rate',
            title: 'Resting Breath Rate & Stress Check',
            questionPrompt: 'What is your resting breath rate right now (inhalations per minute)? More than 12 breaths per minute indicates elevated sympathetic stress.',
            inputType: 'OPTIONS',
            options: ['Calm (≤12 / min)', 'Elevated (>12 / min)'],
            order: 9,
            isEnabled: true
          }
        ]
      };
    }
    return null;
  };

  const fetchWorkflow = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const customWf = getConditionWorkflow(userMode);

      // Map user journey mode to backend workflow mode
      let mode = 'STANDARD'; // PREVENTION
      if (userMode === 'TREATMENT') mode = 'CANCER_PATIENT';
      else if (userMode === 'SECONDARY_PREVENTION') mode = 'SECONDARY_PREVENTION';
      const [wfRes, habitsRes, reportsRes] = await Promise.all([
        customWf ? Promise.resolve({ ok: false } as any) : apiFetch(`${apiUrl}/daily-logging-workflows/active?mode=${mode}`, { headers: { 'Authorization': `Bearer ${token}` } }),
        apiFetch(`${apiUrl}/habits?type=all&days=2`, { headers: { 'Authorization': `Bearer ${token}` } }),
        apiFetch(`${apiUrl}/reports`, { headers: { 'Authorization': `Bearer ${token}` } }).catch(() => null)
      ]);

      let activeSteps: WorkflowStep[] = [];
      let wfData: Workflow | null = null;

      if (customWf) {
        wfData = customWf;
        activeSteps = customWf.steps;
      } else if (wfRes.ok) {
        wfData = await wfRes.json();
        activeSteps = (wfData?.steps || []).filter(s => s.isEnabled).sort((a, b) => a.order - b.order);
      }
      let todayHabits: any[] = [];
      if (habitsRes.ok) todayHabits = await habitsRes.json();
      let todayReports: any[] = [];
      if (reportsRes && reportsRes.ok) todayReports = await reportsRes.json();
      setTodayReports(todayReports);
      setWorkflow(wfData ? { ...wfData, steps: activeSteps } : null);
      setLoggedHabits(todayHabits);

      if (activeSteps.length > 0) {
        const todayStr = new Date().toDateString();
        // Filter all habits logged today (both manual and chatbot)
        const todaysHabits = todayHabits.filter(h =>
          new Date(h.timestamp || h.createdAt).toDateString() === todayStr
        );
        const isLogged = (stepId: string): boolean => {
          const s = stepId.toLowerCase();

          // Direct match by stepId in saved logs
          if (todaysHabits.some(h => h.value?.stepId === stepId || h.value?.stepId === s)) {
            return true;
          }

          // ── Cancer Treatment steps (match exact types saved by manual screens) ──
          // Fasting screen → saves type: 'Fasting'
          if (s === 'fasting') return todaysHabits.some(h =>
            h.type === 'Fasting' || h.type?.toUpperCase() === 'FASTING'
          );
          // Movement screen → saves type: 'Movement'
          if (s === 'movement') return todaysHabits.some(h =>
            h.type === 'Movement' || h.type?.toUpperCase() === 'MOVEMENT'
          );
          // Stillness screen → saves type: 'Stillness'
          if (s === 'stillness') return todaysHabits.some(h =>
            h.type === 'Stillness' || h.type?.toUpperCase() === 'STILLNESS'
          );
          // Joy screen → saves type: 'Joy'
          if (s === 'joy') return todaysHabits.some(h =>
            h.type === 'Joy' || h.type?.toUpperCase() === 'JOY'
          );
          // Stress / StressLog screen → saves type: 'Stress'
          if (s === 'stress' || s === 'caregiver_stress') return todaysHabits.some(h =>
            (h.type === 'Stress' || h.type?.toUpperCase() === 'STRESS') && (h.value?.faceId !== undefined || h.value?.stressScore !== undefined || h.value?.option !== undefined)
          );
          if (s === 'stress_breath_rate') return todaysHabits.some(h =>
            h.value?.stepId === 'stress_breath_rate' || h.value?.breathCount !== undefined || h.value?.breathRate !== undefined
          );

          // ── Cancer Prevention / Secondary Prevention steps ──
          // Sleep screen → saves type: 'Sleep'
          if (s === 'sleep') return todaysHabits.some(h =>
            (h.type === 'Sleep' || h.type?.toUpperCase() === 'SLEEP') && h.value?.hours !== undefined
          );
          if (s === 'sleep_latency') return todaysHabits.some(h =>
            h.value?.stepId === 'sleep_latency' || (h.value?.difficultyFallingAsleep !== undefined && h.value?.difficultyFallingAsleep !== null)
          );
          if (s === 'snoring' || s === 'sleep_snoring') return todaysHabits.some(h =>
            h.value?.stepId === 'snoring' || h.value?.stepId === 'sleep_snoring' || (h.value?.snoring !== undefined && h.value?.snoring !== null)
          );
          // Smoking screen → saves type: 'Smoking'
          if (s === 'smoking') return todaysHabits.some(h =>
            h.type === 'Smoking' || h.type?.toUpperCase().includes('SMOKING')
          );
          // Alcohol check
          if (s === 'alcohol') return todaysHabits.some(h =>
            h.type === 'Alcohol' || h.type?.toUpperCase().includes('ALCOHOL')
          );
          // Antioxidants check
          if (s === 'antioxidants') return todaysHabits.some(h =>
            h.type === 'Antioxidants' || h.type?.toUpperCase().includes('ANTIOXIDANT')
          );
          // Environmental check (single module or granular env_*)
          if (s.startsWith('env_') || s === 'environmental' || s === 'environment') {
            const envHabits = todaysHabits.filter(h => h.type === 'Environmental' || h.type?.toUpperCase() === 'ENVIRONMENTAL' || h.value?.stepId?.startsWith('env_') || h.type === 'Environment' || h.type === 'DAMAGE_HABIT');
            if (envHabits.length === 0) return false;

            if (s === 'env_air') {
              return envHabits.some(h => h.value?.stepId === 'env_air' || h.value?.answers?.airQ1 !== undefined || h.value?.answers?.airQ3 !== undefined || (h.value?.option && (h.value.option.toLowerCase().includes('air') || h.value.option.toLowerCase().includes('pollution') || h.value.option.toLowerCase().includes('smog') || h.value.option.toLowerCase().includes('smoke') || h.value.option.toLowerCase().includes('fume') || h.value.option.toLowerCase().includes('fog') || h.value.option.toLowerCase().includes('clean'))));
            }
            if (s === 'env_water') {
              return envHabits.some(h => h.value?.stepId === 'env_water' || h.value?.answers?.waterQ1 !== undefined || (h.value?.option && (h.value.option.toLowerCase().includes('water') || h.value.option.toLowerCase().includes('tap') || h.value.option.toLowerCase().includes('filter'))));
            }
            return true;
          }
          // Check Your Kitchen Audit
          if (s === 'kitchen' || s === 'env_kitchen') return todaysHabits.some(h =>
            (h.type === 'Kitchen' || h.type?.toUpperCase().includes('KITCHEN')) && (h.value?.answers?.kitchenQ1 !== undefined || (typeof h.value === 'object' && h.value?.score !== undefined && !h.value?.answers?.kitchenQ4 && !h.value?.answers?.kitchenQ5))
          );
          if (s === 'kitchen_high_temp' || s === 'cooking_temp') return todaysHabits.some(h =>
            (h.type === 'Kitchen' || h.type?.toUpperCase().includes('KITCHEN')) && h.value?.answers?.kitchenQ4 !== undefined
          );
          if (s === 'kitchen_smoked_fish' || s === 'smoked_fish') return todaysHabits.some(h =>
            (h.type === 'Kitchen' || h.type?.toUpperCase().includes('KITCHEN')) && h.value?.answers?.kitchenQ5 !== undefined
          );
          // Obesity & Weight Check
          if (s === 'obesity' || s === 'weight') return todaysHabits.some(h =>
            (h.type || '').toUpperCase().includes('OBESITY') || (h.type || '').toUpperCase().includes('WEIGHT')
          );
          // Dental health check
          if (s === 'dental' || s === 'dental_health') return todaysHabits.some(h =>
            h.type === 'Dental' || h.type?.toUpperCase().includes('DENTAL')
          );
          // Gut & Gastritis check
          if (s === 'gut_health' || s === 'gastritis') return todaysHabits.some(h =>
            h.type === 'Gastritis' || h.type === 'Dental' ||
            h.type?.toUpperCase().includes('GASTR') || h.type?.toUpperCase().includes('DENTAL')
          );
          // Snoring check
          if (s === 'snoring' || s === 'sleep_snoring') return todaysHabits.some(h =>
            h.value?.stepId === 'snoring' || h.value?.stepId === 'sleep_snoring' || (h.source === 'chatbot' && h.value?.snoring !== undefined)
          );
          // Diet & Nutrition check
          if (s === 'diet' || s === 'balanced_diet' || s === 'junk_food') return todaysHabits.some(h =>
            h.type === 'Diet' || h.type?.toUpperCase().includes('DIET')
          );
          // Power of breath check
          if (s === 'breath' || s === 'power_of_breath' || s === 'breathwork') return todaysHabits.some(h =>
            h.type === 'Breath' || h.type?.toUpperCase().includes('BREATH')
          );
          // Safer Personal Care Products check
          if (s === 'safer_products' || s === 'saferproducts') return todaysHabits.some(h =>
            (h.type || '').toUpperCase().includes('SAFERPRODUCT')
          );
          // Genetics / Family History of Cancer
          if (s === 'genetic' || s === 'genetics' || s === 'genetics_substances') return todaysHabits.some(h =>
            h.type === 'Genetic' || h.type?.toUpperCase().includes('GENETIC')
          );
          // Substances check
          if (s === 'substances') return todaysHabits.some(h =>
            h.type === 'Substances' || h.type?.toUpperCase().includes('SUBSTANCE')
          );
          // Damage Habits → saves type: 'DAMAGE_HABIT'
          if (s === 'damage_habits') return todaysHabits.some(h =>
            h.type === 'DAMAGE_HABIT' || h.type === 'Environmental' || h.type?.toUpperCase().includes('DAMAGE')
          );
          // Repair Habits / Antioxidants → saves type: 'REPAIR_HABIT'
          if (s === 'repair_habits') return todaysHabits.some(h =>
            h.type === 'REPAIR_HABIT' || h.type === 'Antioxidants' || h.type?.toUpperCase().includes('REPAIR')
          );
          // Joy + Stillness combined step
          if (s === 'joy_stillness') return todaysHabits.some(h =>
            h.type === 'Joy' || h.type === 'Stillness' ||
            h.type?.toUpperCase().includes('JOY') || h.type?.toUpperCase().includes('STILLNESS')
          );
          // Screening → saves type: 'Screening'
          if (s === 'screening') return todaysHabits.some(h =>
            h.type === 'Screening' || h.type?.toUpperCase().includes('SCREEN')
          );
          // Report upload → check reports collection
          if (s === 'report_upload') return todayReports.some(r =>
            new Date(r.createdAt || r.uploadDate || Date.now()).toDateString() === todayStr
          );

          return false;
        };


        const getLoggedHabitSummary = (stepId: string, habitsList: any[]): { valText: string; isManual: boolean } => {
          const s = stepId.toLowerCase();
          const habit = habitsList.find(h => {
            const t = (h.type || '').toLowerCase();
            if (s === 'fasting') return t === 'fasting';
            if (s === 'stress' || s === 'caregiver_stress') return t === 'stress' && (h.value?.faceId !== undefined || h.value?.stressScore !== undefined || h.value?.option !== undefined);
            if (s === 'stress_breath_rate') return h.value?.stepId === 'stress_breath_rate' || h.value?.breathCount !== undefined || h.value?.breathRate !== undefined;
            if (s === 'sleep') return t === 'sleep' && h.value?.hours !== undefined;
            if (s === 'sleep_latency') return h.value?.stepId === 'sleep_latency' || (h.value?.difficultyFallingAsleep !== undefined && h.value?.difficultyFallingAsleep !== null);
            if (s === 'snoring' || s === 'sleep_snoring') return h.value?.stepId === 'snoring' || h.value?.stepId === 'sleep_snoring' || (h.value?.snoring !== undefined && h.value?.snoring !== null);
            if (s === 'diet' || s === 'balanced_diet' || s === 'junk_food') return t.includes('diet');
            if (s === 'breath' || s === 'power_of_breath' || s === 'breathwork') return t.includes('breath');
            if (s === 'dental' || s === 'dental_health') return t.includes('dental');
            if (s === 'movement') return t === 'movement';
            if (s === 'stillness') return t === 'stillness';
            if (s === 'joy') return t === 'joy';
            if (s === 'antioxidants') return t === 'antioxidants';
            if (s === 'kitchen' || s === 'env_kitchen') return (t === 'kitchen' || t.includes('kitchen')) && (h.value?.answers?.kitchenQ1 !== undefined || (!h.value?.answers?.kitchenQ4 && !h.value?.answers?.kitchenQ5));
            if (s === 'kitchen_high_temp' || s === 'cooking_temp') return (t === 'kitchen' || t.includes('kitchen')) && h.value?.answers?.kitchenQ4 !== undefined;
            if (s === 'kitchen_smoked_fish' || s === 'smoked_fish') return (t === 'kitchen' || t.includes('kitchen')) && h.value?.answers?.kitchenQ5 !== undefined;
            if (s === 'obesity' || s === 'weight') return t.includes('obesity') || t.includes('weight');
            if (s === 'gastritis' || s === 'gut_health') return t.includes('gastr');
            if (s === 'safer_products' || s === 'saferproducts') return t.includes('saferproduct');
            if (s.startsWith('env_') || s === 'environmental' || s === 'environment') return t === 'environmental' || t === 'environment' || t.includes('damage');
            if (s === 'genetic' || s === 'genetics') return t === 'genetic';
            if (s === 'substances') return t === 'substances';
            if (s === 'damage_habits') return t.includes('damage') || t === 'smoking' || t === 'alcohol';
            if (s === 'repair_habits') return t.includes('repair') || t === 'antioxidants';
            if (s === 'joy_stillness') return t === 'joy' || t === 'stillness';
            if (s === 'smoking') return t.includes('smoking') || t.includes('alcohol');
            if (s === 'screening') return t.includes('screen');
            if (s === 'report_upload') return t.includes('report');
            return t.includes(s) || s.includes(t);
          });

          if (s === 'report_upload' && todayReports.length > 0) {
            const rep = todayReports[0];
            const repName = rep.originalName || rep.title || 'Lab / CGM Report';
            const uploadedTag = curLang === 'ta' ? `பதிவேற்றப்பட்டது (${repName}) · AI பதிவு` :
                                curLang === 'kn' ? `ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ (${repName}) · AI ಲಾಗ್` :
                                curLang === 'hi' ? `अपलोड किया गया (${repName}) · AI लॉग` :
                                curLang === 'te' ? `అప్‌లోడ్ చేయబడింది (${repName}) · AI లాగ్` :
                                `Uploaded (${repName}) · AI Log`;
            return { valText: uploadedTag, isManual: false };
          }

          if (!habit) {
            const loggedToday = curLang === 'ta' ? 'இன்று பதிவு செய்யப்பட்டது' :
                                curLang === 'kn' ? 'ಇಂದು ದಾಖಲಿಸಲಾಗಿದೆ' :
                                curLang === 'hi' ? 'आज दर्ज किया गया' :
                                curLang === 'te' ? 'ఈరోజు లాగ్ చేయబడింది' :
                                'Logged for Today';
            return { valText: loggedToday, isManual: true };
          }

          let valStr = '';
          const v = habit.value;
          if (typeof v === 'string') {
            valStr = v;
          } else if (typeof v === 'number') {
            valStr = `${v}`;
          } else if (v) {
            valStr = v.option || v.notes || v.label || v.level || v.face || v.activity || v.joyActivity || v.fastingHours ||
              (v.hours !== undefined && v.hours > 0 ? `${v.hours} hrs` : '') ||
              (v.minutes !== undefined && v.minutes > 0 ? `${v.minutes} mins` : '') ||
              (v.count !== undefined && v.count > 0 ? `${v.count} sticks` : '') ||
              (v.value !== undefined ? (typeof v.value === 'object' ? '' : `${v.value}`) : '');
          }

          if (s === 'stress_breath_rate') {
            const br = v?.breathCount ?? v?.breathRate;
            valStr = br !== undefined ? `${br} / min` : (v?.option || '');
          } else if (s === 'sleep_latency') {
            if (v?.difficultyFallingAsleep !== undefined) {
              valStr = v.difficultyFallingAsleep ? 'Yes (Takes 30+ mins)' : 'No (Fall Asleep Easily)';
            }
          } else if (s === 'snoring' || s === 'sleep_snoring') {
            if (v?.snoring !== undefined) {
              valStr = v.snoring ? 'Yes (Snoring / Airway Gasps)' : 'No (Quiet Peaceful Sleep)';
            }
          } else if (s === 'kitchen' || s === 'env_kitchen') {
            const ans = habit?.value?.answers || (typeof habit?.value === 'object' ? habit?.value : {});
            if (ans && (ans.kitchenQ1 !== undefined || ans.kitchenQ2 !== undefined || ans.kitchenQ3 !== undefined)) {
              const isSafe = ans.kitchenQ1 === false && ans.kitchenQ2 === false && ans.kitchenQ3 === false;
              valStr = isSafe ? 'Yes (Safe / Non-Plastic)' : 'No (Plastic / Non-Stick Risk)';
            } else if (habit?.value?.option) {
              valStr = habit.value.option;
            }
          } else if (s === 'kitchen_high_temp' || s === 'cooking_temp') {
            const ans = habit?.value?.answers || (typeof habit?.value === 'object' ? habit?.value : {});
            if (ans && ans.kitchenQ4 !== undefined) {
              valStr = ans.kitchenQ4 === false ? 'No (Safe / Gentle Cooking)' : 'Yes (High Temp / Fried / Charred)';
            } else if (habit?.value?.option) {
              valStr = habit.value.option;
            }
          } else if (s === 'kitchen_smoked_fish' || s === 'smoked_fish') {
            const ans = habit?.value?.answers || (typeof habit?.value === 'object' ? habit?.value : {});
            if (ans && ans.kitchenQ5 !== undefined) {
              valStr = ans.kitchenQ5 === false ? 'No (Clean Day)' : 'Yes (Smoked / Salted Fish)';
            } else if (habit?.value?.option) {
              valStr = habit.value.option;
            }
          } else if (s.includes('sleep') && valStr && !isNaN(Number(valStr.trim()))) {
            valStr = `${valStr.trim()} hrs`;
          }

          const isManual = habit ? habit.source !== 'chatbot' : true;
          const tag = isManual
            ? (curLang === 'ta' ? 'கையேடு பதிவு' : curLang === 'hi' ? 'मैन्युअल लॉग' : curLang === 'kn' ? 'ಹಸ್ತಚಾಲಿತ ಲಾಗ್' : curLang === 'te' ? 'మాన్యువల్ లాగ్' : 'Manual Log')
            : (curLang === 'ta' ? 'AI பதிவு' : curLang === 'hi' ? 'AI लॉग' : curLang === 'kn' ? 'AI ಲಾಗ್' : curLang === 'te' ? 'AI లాగ్' : 'AI Log');
          const loggedPrefix = curLang === 'ta' ? 'பதிவு செய்யப்பட்டது' : curLang === 'hi' ? 'लॉग किया गया' : curLang === 'kn' ? 'ದಾಖಲಿಸಲಾಗಿದೆ' : curLang === 'te' ? 'లాగ్ చేయబడింది' : 'Logged';
          const locValStr = valStr ? locOptionText(valStr, curLang) : '';
          const displayValue = locValStr && locValStr !== 'true' && locValStr !== 'false' ? `${locValStr} · ${tag}` : `${loggedPrefix} · ${tag}`;
          return { valText: displayValue, isManual };
        };

        const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const initialMessages: ChatMessage[] = [{
          id: 'welcome', sender: 'bot',
          text: t('chatbot.greetingProgress', "Hi! I'm your AI Check-in Assistant. Here's your progress for today:"),
          timestamp: ts
        }];

        let firstUnloggedIndex = -1;
        activeSteps.forEach((step, idx) => {
          if (isLogged(step.stepId)) {
            const summary = getLoggedHabitSummary(step.stepId, todaysHabits);
            const locTitle = localizeStepTitle(step.stepId, step.title);
            initialMessages.push({
              id: `logged_${step.stepId}`,
              sender: 'bot',
              title: locTitle,
              isLoggedBadge: true,
              stepId: step.stepId,
              loggedValue: summary.valText,
              text: `${locTitle} ${t('chatbot.completed', 'completed')}`,
              timestamp: ts
            });
          } else if (firstUnloggedIndex === -1) {
            firstUnloggedIndex = idx;
          }
        });

        if (firstUnloggedIndex !== -1) {
          const nextStep = activeSteps[firstUnloggedIndex];
          setActiveStepIndex(firstUnloggedIndex);

          let questionText = formatQuestionPromptWithAQI(nextStep.stepId, localizeStepQuestion(nextStep.stepId, nextStep.questionPrompt));
          let questionOptions = nextStep.options;

          if (nextStep.stepId === 'report_upload' && todayReports.length > 0) {
            const existingRep = todayReports[0];
            const fileName = existingRep.originalName || existingRep.title || 'Uploaded Report';
            questionText = localizeReportUploadedQuestion(fileName, curLang);
            questionOptions = ['Keep Current Report', 'Re-upload / Update File'];
          }

          initialMessages.push({ id: `step_${firstUnloggedIndex}`, sender: 'bot', text: questionText, timestamp: ts, inputType: nextStep.inputType, options: questionOptions, stepId: nextStep.stepId });
          setMessages(initialMessages);
          speakQuestion(questionText);
        } else {
          setIsCompleted(true);
          const allDoneText = curLang === 'ta' ? 'அனைத்து தினசரி சரிபார்ப்புகளும் முடிவடைந்தன. உங்கள் தகவல்கள் சேமிக்கப்பட்டன.' :
                              curLang === 'kn' ? 'ಎಲ್ಲಾ ದೈನಂದಿನ ಚೆಕ್-ಇನ್‌ಗಳು ಪೂರ್ಣಗೊಂಡಿವೆ. ನಿಮ್ಮ ಡೇಟಾ ಸಿಂಕ್ ಆಗಿದೆ.' :
                              curLang === 'hi' ? 'सभी दैनिक चेक-इन पूरे हो गए। आपका डेटा सिंक हो गया है।' :
                              curLang === 'te' ? 'అన్ని రోజువారీ చెక్-ఇన్‌లు పూర్తయ్యాయి. మీ డేటా సమకాలీకరించబడింది.' :
                              'All daily check-ins completed. Your data is synced.';
          initialMessages.push({ id: 'all_done', sender: 'bot', text: allDoneText, timestamp: ts });
          setMessages(initialMessages);
        }
      }
    } catch (err) {
      console.error('Error loading workflow:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setIsCompleted(false);
      fetchAndCacheLiveAQI();
      fetchWorkflow();
    } else {
      // Stop mic and speech when modal closes
      stopListening();
      if (Capacitor.isNativePlatform()) {
        try { TextToSpeech.stop(); } catch {}
      }
    }
  }, [isOpen, language]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const saveHabitToBackend = async (stepId: string, valueStr: string) => {
    setSessionAnswers(prev => ({ ...prev, [stepId]: valueStr }));
    if (!token) return;
    try {
      const lowerVal = valueStr.toLowerCase();
      const isYes = lowerVal.includes('yes') || lowerVal.includes('completed') || lowerVal.includes('good') || lowerVal.includes('done') || lowerVal.includes('positive');
      let habitType = 'GENERAL', habitValue: any = { value: 1 };

      if (stepId === 'stress' || stepId === 'caregiver_stress') {
        habitType = 'Stress';
        const todayStr = new Date().toDateString();
        const existingStress = loggedHabits.find(h => (h.type === 'Stress' || h.type?.toUpperCase() === 'STRESS') && new Date(h.timestamp || h.createdAt).toDateString() === todayStr);
        const prevVal = existingStress?.value || {};
        habitValue = {
          ...prevVal,
          faceId: (lowerVal.includes('high') || lowerVal.includes('strain') || lowerVal.includes('severe') || lowerVal.includes('drained')) ? 'stressed' : 'calm'
        };
      } else if (stepId === 'stress_breath_rate') {
        habitType = 'Stress';
        const todayStr = new Date().toDateString();
        const existingStress = loggedHabits.find(h => (h.type === 'Stress' || h.type?.toUpperCase() === 'STRESS') && new Date(h.timestamp || h.createdAt).toDateString() === todayStr);
        const prevVal = existingStress?.value || {};
        const isElevated = lowerVal.includes('elevated') || lowerVal.includes('>12') || lowerVal.includes('high') || lowerVal.includes('fast');
        const numMatch = lowerVal.match(/(\d+)/);
        let count = isElevated ? 16 : 10;
        if (numMatch) {
          const parsed = parseInt(numMatch[1], 10);
          if (!isNaN(parsed) && parsed > 0 && parsed <= 60) count = parsed;
        }
        habitValue = {
          ...prevVal,
          breathCount: count,
          breathRate: count,
          isElevated: count > 12,
          option: valueStr,
          score: count > 12 ? -1 : 0
        };
      } else if (stepId === 'sleep') {
        habitType = 'Sleep';
        const todayStr = new Date().toDateString();
        const existingSleep = loggedHabits.find(h => (h.type === 'Sleep' || h.type?.toUpperCase() === 'SLEEP') && new Date(h.timestamp || h.createdAt).toDateString() === todayStr);
        const prevVal = existingSleep?.value || {};
        const h = parseFloat(valueStr) || 7;
        habitValue = {
          ...prevVal,
          hours: h,
          quality: h >= 6 ? 'good' : 'poor'
        };
      } else if (stepId === 'sleep_latency') {
        habitType = 'Sleep';
        const todayStr = new Date().toDateString();
        const existingSleep = loggedHabits.find(h => (h.type === 'Sleep' || h.type?.toUpperCase() === 'SLEEP') && new Date(h.timestamp || h.createdAt).toDateString() === todayStr);
        const prevVal = existingSleep?.value || {};
        const hasDifficulty = lowerVal.includes('yes') || lowerVal.includes('30+') || lowerVal.includes('difficulty') || lowerVal.includes('insomnia');
        habitValue = {
          ...prevVal,
          difficultyFallingAsleep: hasDifficulty,
          option: valueStr,
          score: hasDifficulty ? -1 : 0
        };
      } else if (stepId === 'snoring' || stepId === 'sleep_snoring') {
        habitType = 'Sleep';
        const todayStr = new Date().toDateString();
        const existingSleep = loggedHabits.find(h => (h.type === 'Sleep' || h.type?.toUpperCase() === 'SLEEP') && new Date(h.timestamp || h.createdAt).toDateString() === todayStr);
        const prevVal = existingSleep?.value || {};
        const hasSnoring = lowerVal.includes('yes') || lowerVal.includes('snore') || lowerVal.includes('gasp') || lowerVal.includes('apnea');
        habitValue = {
          ...prevVal,
          snoring: hasSnoring,
          option: valueStr,
          score: hasSnoring ? -1 : (prevVal.score !== undefined ? prevVal.score : 0)
        };
      } else if (stepId === 'fasting') {
        habitType = 'Fasting';
        habitValue = { completed: isYes, hours: lowerVal.includes('16') ? 16 : lowerVal.includes('12') ? 12 : isYes ? 14 : 0 };
      } else if (stepId === 'movement') {
        habitType = 'Movement';
        const isNoMovement = lowerVal.includes('no movement') || lowerVal.includes('no exercise') || lowerVal.includes('rest day') || lowerVal.includes('bed rest') || lowerVal.includes('not today') || lowerVal.includes('none') || lowerVal.startsWith('0 min') || lowerVal.includes(' 0 min') || lowerVal.includes('zero min') || lowerVal.includes('did not') || lowerVal.includes("didn't") || lowerVal.trim() === 'no';
        let mins = 0;
        if (!isNoMovement) {
          if (lowerVal.includes('30+') || lowerVal.includes('30 min') || lowerVal.includes('45 min') || lowerVal.includes('60 min') || lowerVal.includes('1 hour') || lowerVal.includes('strength training') || lowerVal.includes('walk / run') || lowerVal.includes('jog') || lowerVal.includes('gym')) {
            mins = 30;
          } else if (lowerVal.includes('<20') || lowerVal.includes('light') || lowerVal.includes('stretch') || lowerVal.includes('15') || lowerVal.includes('10')) {
            mins = 15;
          } else if (lowerVal.includes('20+') || lowerVal.includes('20 min') || lowerVal.includes('20')) {
            mins = 20;
          } else if (isYes || lowerVal.includes('walk') || lowerVal.includes('yoga') || lowerVal.includes('exercise') || lowerVal.includes('workout') || lowerVal.includes('cycling') || lowerVal.includes('swimming')) {
            mins = 30;
          }
        }
        const isCompleted = mins >= 20;
        habitValue = { minutes: mins, done: isCompleted, isCompleted, score: isCompleted ? 1 : 0, activity: valueStr, option: valueStr };
      } else if (stepId === 'smoking') {
        habitType = 'Smoking';
        const isClean = lowerVal.includes('no') || lowerVal.includes('clean');
        habitValue = { 
          count: isClean ? 0 : 1,
          cigarettesCount: isClean ? 0 : (lowerVal.includes('chew') || lowerVal.includes('gutkha') || lowerVal.includes('khaini') ? 0 : 1),
          chewingCount: (lowerVal.includes('chew') || lowerVal.includes('gutkha') || lowerVal.includes('khaini')) ? 1 : 0,
          option: valueStr 
        };
      } else if (stepId === 'damage_habits') {
        habitType = 'DAMAGE_HABIT';
        habitValue = { isExposure: !lowerVal.includes('clean'), score: lowerVal.includes('clean') ? 0 : -1, notes: valueStr };
      } else if (stepId === 'repair_habits') {
        habitType = 'Antioxidants';
        habitValue = { consumed: isYes, score: isYes ? 1 : 0, notes: valueStr };
      } else if (stepId === 'nutrition') {
        habitType = 'Diet';
        habitValue = { score: isYes ? 1 : 0, balancedDiet: isYes, notes: `Nutrition: ${valueStr}` };
      } else if (stepId === 'medication') {
        habitType = 'Medication';
        habitValue = { taken: isYes, notes: valueStr };
      } else if (stepId === 'screening') {
        habitType = 'Screening';
        habitValue = { done: isYes, notes: valueStr };
      } else if (stepId === 'glucose_check') {
        habitType = 'Glucose';
        const gVal = parseFloat(valueStr);
        habitValue = { value: gVal || 0, unit: 'mg/dL' };
      } else if (stepId === 'alcohol') {
        habitType = 'Alcohol';
        habitValue = { drinks: lowerVal.includes('no') ? 0 : 1, option: valueStr };
      } else if (stepId === 'antioxidants') {
        habitType = 'Antioxidants';
        habitValue = { consumed: isYes, option: valueStr };
      } else if (stepId.startsWith('env_') || stepId === 'environmental' || stepId === 'environment') {
        habitType = 'Environmental';
        if (stepId === 'environmental' || stepId === 'environment' || stepId === 'env_air') {
          const isPolluted = lowerVal.includes('yes') || lowerVal.includes('pollution') || lowerVal.includes('smog') || lowerVal.includes('toxin') || lowerVal.includes('smoke') || lowerVal.includes('fume') || lowerVal.includes('fumes') || lowerVal.includes('fog');
          habitValue = {
            score: isPolluted ? -1 : 0,
            isExposure: isPolluted,
            answers: { airQ1: isPolluted, airQ2: isPolluted, airQ3: isPolluted },
            option: valueStr
          };
        } else {
        // Look up any existing Environmental habit from today to preserve other answers
        const todayStr = new Date().toDateString();
        const existingEnv = loggedHabits.find(h => 
          (h.type === 'Environmental' || h.type?.toUpperCase() === 'ENVIRONMENTAL') &&
          new Date(h.timestamp || h.createdAt).toDateString() === todayStr
        );
        const prevAnswers = existingEnv?.value?.answers || {};
        const updatedAnswers = { ...prevAnswers };

        if (stepId === 'env_water') {
          updatedAnswers.waterQ1 = lowerVal.includes('yes') || lowerVal.includes('safe') || lowerVal.includes('filtered');
        }

        let calcScore = 0;
        if (updatedAnswers.airQ1 === true || updatedAnswers.airQ2 === true || updatedAnswers.airQ3 === true) calcScore -= 1;
        if (updatedAnswers.waterQ1 === false) calcScore -= 1;

          habitValue = {
            score: calcScore,
            answers: updatedAnswers,
            option: valueStr
          };
        }
      } else if (stepId === 'kitchen' || stepId === 'env_kitchen' || stepId === 'kitchen_high_temp' || stepId === 'cooking_temp' || stepId === 'kitchen_smoked_fish' || stepId === 'smoked_fish') {
        habitType = 'Kitchen';
        const todayStr = new Date().toDateString();
        const existingKitchen = loggedHabits.find((h: any) => 
          (h.type === 'Kitchen' || h.type?.toUpperCase() === 'KITCHEN') &&
          new Date(h.timestamp || h.createdAt).toDateString() === todayStr
        );
        const prevAnswers = existingKitchen?.value?.answers || (typeof existingKitchen?.value === 'object' ? existingKitchen.value : {}) || {};
        const updatedAnswers = { ...prevAnswers };

        if (stepId === 'kitchen' || stepId === 'env_kitchen') {
          const isSafe = isYes || lowerVal.includes('safe') || lowerVal.includes('no plastic') || lowerVal.includes('clean') || lowerVal.includes('non-toxic');
          updatedAnswers.kitchenQ1 = !isSafe;
          updatedAnswers.kitchenQ2 = !isSafe;
          updatedAnswers.kitchenQ3 = !isSafe;
        } else if (stepId === 'kitchen_high_temp' || stepId === 'cooking_temp') {
          const hasRisk = isYes || lowerVal.includes('yes') || lowerVal.includes('fried') || lowerVal.includes('charred') || lowerVal.includes('high temp');
          const isSafe = !hasRisk && (lowerVal.includes('no') || lowerVal.includes('safe') || lowerVal.includes('gentle'));
          updatedAnswers.kitchenQ4 = isSafe ? false : true;
        } else if (stepId === 'kitchen_smoked_fish' || stepId === 'smoked_fish') {
          const hasRisk = isYes || lowerVal.includes('yes') || lowerVal.includes('smoked') || lowerVal.includes('salted');
          const isSafe = !hasRisk && (lowerVal.includes('no') || lowerVal.includes('clean'));
          updatedAnswers.kitchenQ5 = isSafe ? false : true;
        }

        let calcScore = 0;
        if (updatedAnswers.kitchenQ1 === true) calcScore -= 1;
        if (updatedAnswers.kitchenQ2 === true) calcScore -= 1;
        if (updatedAnswers.kitchenQ3 === true) calcScore -= 1;
        if (updatedAnswers.kitchenQ4 === true) calcScore -= 1;
        if (updatedAnswers.kitchenQ5 === true) calcScore -= 1;

        habitValue = {
          score: calcScore,
          answers: updatedAnswers,
          option: valueStr
        };
      } else if (stepId === 'diet' || stepId === 'balanced_diet' || stepId === 'junk_food') {
        habitType = 'Diet';
        const isBalanced = lowerVal.includes('balanced') || lowerVal.includes('+1') || (isYes && !lowerVal.includes('junk'));
        const ateJunk = lowerVal.includes('junk') || lowerVal.includes('-1') || lowerVal.includes('ultra-processed') || lowerVal.includes('processed') || lowerVal.includes('fast food');
        const netScore = (isBalanced ? 1 : 0) + (ateJunk ? -1 : 0);
        habitValue = {
          balancedDiet: isBalanced,
          junkFood: ateJunk,
          score: netScore,
          netScore: netScore,
          balancedScore: isBalanced ? 1 : 0,
          junkScore: ateJunk ? -1 : 0,
          option: valueStr
        };
      } else if (stepId === 'breath' || stepId === 'power_of_breath' || stepId === 'breathwork') {
        habitType = 'Breath';
        const isNotToday = lowerVal.includes('not today') || lowerVal.includes('no') || lowerVal.includes('skip') || lowerVal.includes('none');
        const isPracticed = !isNotToday && (isYes || lowerVal.includes('yes') || lowerVal.includes('practiced') || lowerVal.includes('5-10') || lowerVal.includes('box') || lowerVal.includes('pranayama'));
        habitValue = {
          minutes: isPracticed ? 10 : 0,
          technique: 'Box Breathing / Pranayama',
          done: isPracticed,
          isCompleted: isPracticed,
          score: isPracticed ? 1 : 0,
          option: valueStr
        };
      } else if (stepId === 'dental' || stepId === 'dental_health') {
        habitType = 'Dental';
        const hasIssue = lowerVal.includes('yes') || lowerVal.includes('sharp') || lowerVal.includes('discomfort') || lowerVal.includes('pain') || lowerVal.includes('stain') || lowerVal.includes('ulcer');
        habitValue = {
          score: hasIssue ? -1 : 0,
          sharpTooth: hasIssue,
          tobacco: false,
          illFittingDenture: false,
          option: valueStr
        };
      } else if (stepId === 'gut_health') {
        habitType = 'Gastritis';
        habitValue = { gastritis: lowerVal.includes('gastritis') || lowerVal.includes('both'), option: valueStr };
        if (lowerVal.includes('dental') || lowerVal.includes('both')) {
          apiFetch(`${apiUrl}/habits`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ type: 'Dental', value: { sharpTooth: true, tobaccoStain: false, option: valueStr }, source: 'chatbot', timestamp: new Date().toISOString() })
          }).catch(() => {});
        }
      } else if (stepId === 'genetics' || stepId === 'genetic') {
        habitType = 'Genetic';
        const isNeg = lowerVal.includes('no family') || lowerVal.includes('no history') || lowerVal.includes('none') || lowerVal.includes('no (no') || lowerVal.includes('clean') || lowerVal.includes('standard');
        const hasGeneticLink = !isNeg && (lowerVal.includes('yes') || lowerVal.includes('family') || lowerVal.includes('relative') || lowerVal.includes('personal') || lowerVal.includes('cancer'));
        habitValue = { geneticLink: hasGeneticLink, score: hasGeneticLink ? -1 : 0, option: valueStr };
      } else if (stepId === 'obesity' || stepId === 'weight') {
        habitType = 'Obesity';
        const hasDifficulty = lowerVal.includes('yes') || lowerVal.includes('difficulty') || lowerVal.includes('overweight') || lowerVal.includes('bmi') || lowerVal.includes('weight');
        habitValue = { difficultyLosing: hasDifficulty, score: hasDifficulty ? -1 : 0, option: valueStr };
      } else if (stepId === 'safer_products' || stepId === 'saferproducts') {
        habitType = 'SaferProducts';
        const isNotToday = lowerVal.includes('not today') || lowerVal.includes('no') || lowerVal.includes('none') || lowerVal.includes('skip') || lowerVal.includes('synthetic');
        const isSafe = !isNotToday && (isYes || lowerVal.includes('yes') || lowerVal.includes('safe') || lowerVal.includes('clean'));
        habitValue = { saferProductsUsed: isSafe, score: isSafe ? 1 : 0, option: valueStr };
      } else if (stepId === 'gastritis') {
        habitType = 'Gastritis';
        const hasGastritis = lowerVal.includes('yes') || lowerVal.includes('gastritis') || lowerVal.includes('acidity') || lowerVal.includes('heartburn');
        habitValue = { gastritis: hasGastritis, score: hasGastritis ? -1 : 0, option: valueStr };
      } else if (stepId === 'substances') {
        habitType = 'Substances';
        const isClean = lowerVal.includes('clean') || lowerVal.includes('no') || lowerVal.includes('none') || lowerVal.includes('zero') || lowerVal.includes('avoid');
        habitValue = { used: !isClean, option: valueStr };
      } else if (stepId === 'report_upload') {
        habitType = 'ReportUpload';
        habitValue = { uploaded: true, option: valueStr };
      } else if (stepId === 'genetics_substances') {
        habitType = 'Genetic';
        const isNoFam = lowerVal.includes('no family') || lowerVal.includes('no history') || lowerVal.includes('none') || lowerVal.includes('no (no');
        const hasGenLink = !isNoFam && (lowerVal.includes('family') || lowerVal.includes('both') || lowerVal.includes('yes'));
        habitValue = { geneticLink: hasGenLink, score: hasGenLink ? -1 : 0, option: valueStr };
        if (lowerVal.includes('substance') || lowerVal.includes('both')) {
          apiFetch(`${apiUrl}/habits`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ type: 'Substances', value: { used: true, option: valueStr }, source: 'chatbot', timestamp: new Date().toISOString() })
          }).catch(() => {});
        }
      // ── Individual cancer treatment / prevention steps matching manual screen types ──
      } else if (stepId === 'joy') {
        // Joy / Things You Love screen saves type: 'Joy', value: { done: true/false }
        habitType = 'Joy';
        const isNotToday = lowerVal.includes('not today') || lowerVal.includes('no') || lowerVal.includes('none') || lowerVal.includes('skip');
        const isDone = !isNotToday && (isYes || lowerVal.includes('yes') || lowerVal.includes('done'));
        habitValue = { done: isDone, isCompleted: isDone, score: isDone ? 1 : 0, option: valueStr };
      } else if (stepId === 'stillness') {
        // Stillness screen saves type: 'Stillness', value: { sat: true/false }
        habitType = 'Stillness';
        const isNotToday = lowerVal.includes('not today') || lowerVal.includes('no') || lowerVal.includes('none') || lowerVal.includes('skip');
        const isSat = !isNotToday && (isYes || lowerVal.includes('yes') || lowerVal.includes('practiced') || lowerVal.includes('10+'));
        habitValue = { sat: isSat, isCompleted: isSat, done: isSat, score: isSat ? 1 : 0, option: valueStr };
      } else if (stepId === 'joy_stillness') {
        // Combined legacy step
        habitType = 'Joy';
        const isNotToday = lowerVal.includes('not today') || lowerVal.includes('no') || lowerVal.includes('none') || lowerVal.includes('skip');
        const isDone = !isNotToday && (isYes || lowerVal.includes('yes') || lowerVal.includes('done'));
        habitValue = { done: isDone, isCompleted: isDone, score: isDone ? 1 : 0, option: valueStr };
      // ── Condition-specific steps sync to localStorage and backend ──
      } else if (stepId.startsWith('found_')) {
        habitType = stepId === 'found_exercise' ? 'Movement' : stepId === 'found_sleep' ? 'Sleep' : stepId === 'found_fasting' ? 'Fasting' : stepId === 'found_antioxidants' ? 'Antioxidants' : stepId === 'found_stress' ? 'Stress' : 'Food';
        habitValue = { value: isYes ? 1 : 0 };
        try {
          const stored = JSON.parse(localStorage.getItem('mito_ageing_factors') || '{}');
          stored[stepId] = isYes || (!isNaN(Number(valueStr)) && Number(valueStr) <= 5);
          localStorage.setItem('mito_ageing_factors', JSON.stringify(stored));
        } catch {}
      } else if (stepId.startsWith('pcod_')) {
        habitType = stepId === 'pcod_exercise' ? 'Movement' : stepId === 'pcod_sleep' ? 'Sleep' : stepId === 'pcod_stress' ? 'Stress' : 'Food';
        habitValue = { value: isYes ? 1 : 0 };
        if (stepId === 'pcod_exercise') localStorage.setItem('mito_pcod_exercised', String(isYes));
        else if (stepId === 'pcod_junk') localStorage.setItem('mito_pcod_junk', String(isYes));
        else if (stepId === 'pcod_sleep') localStorage.setItem('mito_pcod_slept8', String(isYes));
        else if (stepId === 'pcod_stress') localStorage.setItem('mito_pcod_stress', String(parseFloat(valueStr) || 5));
        else if (stepId === 'pcod_hirsutism') localStorage.setItem('mito_pcod_hirsutism', String(isYes));
      } else if (stepId.startsWith('diab_')) {
        habitType = stepId === 'diab_exercise' ? 'Movement' : stepId === 'diab_alcohol' ? 'Alcohol' : stepId === 'diab_sleep' ? 'Sleep' : stepId === 'diab_stress' ? 'Stress' : 'Food';
        habitValue = { value: isYes ? 1 : 0 };
        if (stepId === 'diab_exercise') localStorage.setItem('mito_diab_exercised', String(isYes));
        else if (stepId === 'diab_alcohol') localStorage.setItem('mito_diab_alcohol', String(isYes));
        else if (stepId === 'diab_junk') localStorage.setItem('mito_diab_junk', String(isYes));
        else if (stepId === 'diab_sleep') localStorage.setItem('mito_diab_slept8', String(isYes));
        else if (stepId === 'diab_stress') localStorage.setItem('mito_diab_stress', String(parseFloat(valueStr) || 5));
      } else if (stepId.startsWith('htn_')) {
        habitType = stepId === 'htn_exercise' ? 'Movement' : stepId === 'htn_meditated' ? 'Stillness' : stepId === 'htn_sleep' ? 'Sleep' : stepId === 'htn_stress' ? 'Stress' : 'Food';
        habitValue = { value: isYes ? 1 : 0 };
        if (stepId === 'htn_exercise') localStorage.setItem('mito_htn_exercised', String(isYes));
        else if (stepId === 'htn_meditated') localStorage.setItem('mito_htn_meditated', String(isYes));
        else if (stepId === 'htn_lowsalt') localStorage.setItem('mito_htn_lowsalt', String(isYes));
        else if (stepId === 'htn_sleep') localStorage.setItem('mito_htn_slept8', String(isYes));
        else if (stepId === 'htn_stress') localStorage.setItem('mito_htn_stress', String(parseFloat(valueStr) || 5));
      } else if (stepId.startsWith('pd_')) {
        habitType = stepId === 'pd_sleep' ? 'Sleep' : stepId === 'pd_loved' ? 'Joy' : 'Symptoms';
        habitValue = { value: isYes ? 1 : 0 };
        if (stepId === 'pd_sleep') localStorage.setItem('mito_pd_slept8', String(isYes));
        else if (stepId === 'pd_loved') localStorage.setItem('mito_pd_loved', String(isYes));
        else {
          try {
            const stored = JSON.parse(localStorage.getItem('mito_pd_symptom_scores') || '{}');
            const sympKey = stepId.replace('pd_', '');
            stored['9:00 AM'] = { ...(stored['9:00 AM'] || {}), [sympKey]: parseFloat(valueStr) || 1 };
            localStorage.setItem('mito_pd_symptom_scores', JSON.stringify(stored));
          } catch {}
        }
      } else if (stepId.startsWith('cardiac_')) {
        habitType = stepId === 'cardiac_exercise' ? 'Movement' : stepId === 'cardiac_alcohol' ? 'Alcohol' : stepId === 'cardiac_sleep' ? 'Sleep' : stepId === 'cardiac_stress' ? 'Stress' : 'Food';
        habitValue = { value: isYes ? 1 : 0 };
        if (stepId === 'cardiac_exercise') localStorage.setItem('mito_cardiac_exercised', String(isYes));
        else if (stepId === 'cardiac_lowsalt') localStorage.setItem('mito_cardiac_lowsalt', String(isYes));
        else if (stepId === 'cardiac_lowjunk') localStorage.setItem('mito_cardiac_lowjunk', String(isYes));
        else if (stepId === 'cardiac_alcohol') localStorage.setItem('mito_cardiac_alcohol', String(isYes));
        else if (stepId === 'cardiac_sleep') localStorage.setItem('mito_cardiac_slept8', String(isYes));
        else if (stepId === 'cardiac_stress') localStorage.setItem('mito_cardiac_stress', String(parseFloat(valueStr) || 5));
      }

      // Condition-programme steps (diabetes, BP, PCOD, Parkinson's, cardiac, ageing) are saved under
      // the generic habit types. Give them the fields those habit screens read (they used to send
      // only {value}, which showed as "undefined drinks" / "0 hours" or was hidden), and never let
      // them overwrite a fuller entry the user already logged today on that habit's own screen.
      const isConditionStep = /^(diab|htn|pcod|pd|cardiac|found)_/.test(stepId);
      let skipServerSave = false;
      if (isConditionStep) {
        const done = !!isYes;
        if (habitType === 'Movement') habitValue = { minutes: done ? 20 : 0, done, isCompleted: done, score: done ? 1 : 0 };
        else if (habitType === 'Alcohol') habitValue = { drinks: done ? 1 : 0 };
        else if (habitType === 'Sleep') habitValue = done ? { hours: 8, slept8: true } : { slept8: false };
        else if (habitType === 'Stillness') habitValue = { sat: done, done, isCompleted: done, score: done ? 1 : 0 };
        else if (habitType === 'Joy') habitValue = { done, isCompleted: done, score: done ? 1 : 0 };
        const todayKey = new Date().toDateString();
        skipServerSave = loggedHabits.some(h =>
          String(h.type || '').toLowerCase() === String(habitType).toLowerCase() &&
          new Date(h.timestamp || h.createdAt).toDateString() === todayKey &&
          !/^(diab|htn|pcod|pd|cardiac|found)_/.test(String(h.value?.stepId || ''))
        );
      }

      // A fast timed on the Fasting screen (has start/end) is more precise than a chat answer:
      // don't overwrite its measured hours or mark it not completed.
      if (habitType === 'Fasting') {
        const todayKey = new Date().toDateString();
        if (loggedHabits.some(h =>
          String(h.type || '').toLowerCase() === 'fasting' &&
          new Date(h.timestamp || h.createdAt).toDateString() === todayKey &&
          h.value?.started && h.value?.ended
        )) skipServerSave = true;
      }

      // Ensure option & notes & stepId are attached for clear summary rendering next time
      habitValue = {
        ...habitValue,
        stepId,
        option: valueStr,
        notes: valueStr
      };

      if (!skipServerSave) {
        // Throws on a non-2xx response, so a failed save is reported instead of looking logged.
        await HabitsService.logHabit(apiUrl, token, habitType, habitValue, undefined, 'chatbot');
      }

      // Update in-memory state so subsequent checks in the same session immediately know it is logged
      const todayStr = new Date().toDateString();
      setLoggedHabits(prev => {
        const existing = prev.find(h => h.type === habitType && new Date(h.timestamp || (h as any).createdAt).toDateString() === todayStr);
        const mergedAnswers = (existing?.value?.answers || habitValue?.answers) ? {
          ...(existing?.value?.answers || {}),
          ...(habitValue?.answers || {})
        } : undefined;
        const mergedValue = existing?.value && typeof existing.value === 'object' && typeof habitValue === 'object'
          ? { 
              ...existing.value, 
              ...habitValue,
              ...(mergedAnswers ? { answers: mergedAnswers } : {})
            }
          : habitValue;
        return [
          {
            type: habitType,
            value: mergedValue,
            source: 'chatbot',
            timestamp: new Date().toISOString()
          },
          ...prev.filter(h => !(h.type === habitType && new Date(h.timestamp || (h as any).createdAt).toDateString() === todayStr))
        ];
      });

      if (onRefreshDashboard) onRefreshDashboard();
    } catch (e) { console.error('Error saving habit:', e); }
  };

  const handleStartEditLoggedStep = (stepId: string) => {
    if (editingStepId === stepId) return; // Prevent duplicate clicks

    const targetIdx = workflow?.steps.findIndex(s => s.stepId === stepId);
    if (targetIdx !== undefined && targetIdx !== -1 && workflow) {
      const targetStep = workflow.steps[targetIdx];
      setEditingStepId(stepId);
      setActiveStepIndex(targetIdx);
      setIsCompleted(false);
      const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
      const locTitle = localizeStepTitle(targetStep.stepId, targetStep.title);
      const locQuestion = localizeStepQuestion(targetStep.stepId, targetStep.questionPrompt);
      const promptWithAQI = formatQuestionPromptWithAQI(targetStep.stepId, locQuestion);
      const relogPrefix = curLang === 'ta' ? '✏️ மீண்டும் பதிவுசெய்கிறது' :
                          curLang === 'hi' ? '✏️ पुनः लॉग किया जा रहा है' :
                          curLang === 'kn' ? '✏️ ಮರು-ದಾಖಲಿಸಲಾಗುತ್ತಿದೆ' :
                          curLang === 'te' ? '✏️ మళ్లీ లాగ్ చేస్తోంది' :
                          '✏️ Re-logging';
      setMessages(prev => {
        const filtered = prev.filter(m => !m.id.startsWith('relog_'));
        return [
          ...filtered,
          {
            id: `relog_${stepId}`,
            sender: 'bot',
            text: `${relogPrefix} ${locTitle}: ${promptWithAQI}`,
            timestamp: ts,
            inputType: targetStep.inputType,
            options: targetStep.options,
            stepId: targetStep.stepId
          }
        ];
      });
      speakQuestion(promptWithAQI);
    }
  };

  const handleCancelEdit = () => {
    setEditingStepId(null);
    setMessages(prev => prev.filter(m => !m.id.startsWith('relog_')));
  };

  const parseMultiHabitsFromText = (input: string): { stepId: string; valueStr: string; name: string }[] => {
    const text = input.toLowerCase();
    const detected: { stepId: string; valueStr: string; name: string }[] = [];

    // Sleep
    const sleepMatch = text.match(/(\d+(\.\d+)?)\s*(hours|hrs|hr)?\s*(of\s*)?sleep/) || text.match(/slept\s*(for\s*)?(\d+(\.\d+)?)/);
    if (sleepMatch) {
      const hrs = sleepMatch[1] || sleepMatch[2];
      detected.push({ stepId: 'sleep', valueStr: `${hrs} hrs`, name: `Sleep (${hrs} hrs)` });
    }

    // Movement / Walking
    const isNoMovement = text.includes('no movement') || text.includes('no exercise') || text.includes('no walk') || text.includes('didnt walk') || text.includes("didn't walk") || text.includes('rest day') || text.includes('bed rest') || text.includes('not today') || text.includes('no physical');
    if (isNoMovement) {
      detected.push({ stepId: 'movement', valueStr: 'No Movement Today', name: 'Movement (No Movement)' });
    } else {
      const walkMatch = text.match(/(\d+)\s*(mins?|minutes?)\s*(walk|run|workout|exercise|jog)/) || text.match(/walk(ed)?\s*(for\s*)?(\d+)?/);
      if (walkMatch || text.includes('yoga') || text.includes('exercise') || text.includes('workout') || text.includes('gym')) {
        const mins = walkMatch?.[1] || walkMatch?.[3] || '30';
        detected.push({ stepId: 'movement', valueStr: `${mins}+ min Walk`, name: `Movement (${mins} mins)` });
      }
    }

    // Fasting
    if (text.includes('16:8') || text.includes('16 hours') || text.includes('fasted') || text.includes('fasting done') || text.includes('completed fast')) {
      detected.push({ stepId: 'fasting', valueStr: 'Yes (16+ hrs)', name: 'Intermittent Fasting' });
    } else if (text.includes('skipped fast') || text.includes('no fast')) {
      detected.push({ stepId: 'fasting', valueStr: 'No (Skipped)', name: 'Fasting (Skipped)' });
    }

    // Stillness / Meditation
    if (text.includes('stillness') || text.includes('meditation') || text.includes('meditated') || text.includes('deep breathing')) {
      detected.push({ stepId: 'stillness', valueStr: 'Yes (10+ min)', name: 'Stillness & Meditation' });
    }

    // Joy / Things you love
    if (text.includes('things i love') || text.includes('hobbies') || text.includes('played music') || text.includes('spent time with family') || text.includes('did things i love')) {
      detected.push({ stepId: 'joy', valueStr: 'Yes (Done)', name: 'Things You Love' });
    }

    // Stress
    if (text.includes('no stress') || text.includes('calm') || text.includes('relaxed') || text.includes('peaceful') || text.includes('felt good')) {
      detected.push({ stepId: 'stress', valueStr: 'No Stress (Calm)', name: 'Stress (Calm / No Stress)' });
    } else if (text.includes('high stress') || text.includes('very stressed') || text.includes('anxious')) {
      detected.push({ stepId: 'stress', valueStr: 'High Stress', name: 'Stress (High Stress)' });
    } else if (text.includes('mild stress') || text.includes('little stress')) {
      detected.push({ stepId: 'stress', valueStr: 'Mild Stress', name: 'Stress (Mild)' });
    }

    // Smoking & Chewing Tobacco
    if (text.includes('no smoke') || text.includes('no smoking') || text.includes('didnt smoke') || text.includes('no tobacco') || text.includes('no gutkha') || text.includes('clean day')) {
      detected.push({ stepId: 'smoking', valueStr: 'No (Clean Day)', name: 'Tobacco (Clean Day)' });
    } else if (text.includes('smoked') || text.includes('cigarettes') || text.includes('chewed') || text.includes('gutkha') || text.includes('khaini') || text.includes('tobacco')) {
      detected.push({ stepId: 'smoking', valueStr: 'Yes (Smoked / Chewed Tobacco)', name: 'Tobacco (Exposed)' });
    }

    // Alcohol
    if (text.includes('no alcohol') || text.includes('no drink') || text.includes('no beer') || text.includes('no wine') || text.includes('sober')) {
      detected.push({ stepId: 'alcohol', valueStr: 'No Alcohol (Clean Day)', name: 'Alcohol (Clean Day)' });
    } else if (text.includes('had alcohol') || text.includes('1 drink') || text.includes('2 drinks') || text.includes('had a beer')) {
      detected.push({ stepId: 'alcohol', valueStr: '1-2 Drinks', name: 'Alcohol (1-2 Drinks)' });
    }

    // Antioxidants
    if (text.includes('antioxidant') || text.includes('berries') || text.includes('turmeric') || text.includes('green tea') || text.includes('amla')) {
      detected.push({ stepId: 'antioxidants', valueStr: 'Yes (Consumed)', name: 'Antioxidants & Repair Foods' });
    }

    // Environment
    if (text.includes('clean air') || text.includes('no pollution') || text.includes('no smoke') || text.includes('no fume') || text.includes('no fumes') || text.includes('no fog')) {
      detected.push({ stepId: 'env_air', valueStr: 'No (Clean Air)', name: 'Air Pollution, Smoke, Fumes & Fog (Clean)' });
      detected.push({ stepId: 'environmental', valueStr: 'No (Clean Air)', name: 'Air Pollution, Smoke, Fumes & Fog (Clean)' });
    } else if (text.includes('pollution') || text.includes('smoke') || text.includes('fume') || text.includes('fumes') || text.includes('fog')) {
      detected.push({ stepId: 'env_air', valueStr: 'Yes (Pollution / Smoke / Fumes / Fog)', name: 'Air Pollution, Smoke, Fumes & Fog' });
      detected.push({ stepId: 'environmental', valueStr: 'Yes (Pollution / Smoke / Fumes / Fog)', name: 'Air Pollution, Smoke, Fumes & Fog' });
    }
    if (text.includes('filtered water') || text.includes('ro water') || text.includes('safe water') || text.includes('clean drinking water')) {
      detected.push({ stepId: 'env_water', valueStr: 'Yes (Safe Filtered)', name: 'Water Filter (Safe RO)' });
    }
    if (text.includes('kitchen') || text.includes('utensils') || text.includes('water container') || text.includes('iron pan') || text.includes('brass pan')) {
      detected.push({ stepId: 'kitchen', valueStr: 'Yes (Safe / Non-Plastic)', name: 'Check Your Kitchen (Safe)' });
    }
    if (text.includes('fried meat') || text.includes('grilled meat') || text.includes('high temp') || text.includes('deep fried') || text.includes('charred') || text.includes('burnt toast')) {
      detected.push({ stepId: 'kitchen_high_temp', valueStr: 'Yes (High Temp / Fried / Charred)', name: 'High-Temp / Fried Food' });
    } else if (text.includes('gentle cook') || text.includes('boiled') || text.includes('steamed') || text.includes('no fried food')) {
      detected.push({ stepId: 'kitchen_high_temp', valueStr: 'No (Safe / Gentle Cooking)', name: 'Gentle Cooking (Safe)' });
    }
    if (text.includes('smoked fish') || text.includes('salted fish') || text.includes('dry fish') || text.includes('karuvadu')) {
      detected.push({ stepId: 'kitchen_smoked_fish', valueStr: 'Yes (Smoked / Salted Fish)', name: 'Smoked / Salted Fish' });
    } else if (text.includes('no smoked fish') || text.includes('fresh fish') || text.includes('clean fish')) {
      detected.push({ stepId: 'kitchen_smoked_fish', valueStr: 'No (Clean Day)', name: 'Clean Day (No Smoked Fish)' });
    }

    return detected;
  };

  // isFreeText: the patient typed / spoke the answer. Tapped option buttons and shortcuts are a direct answer to the
  // current question only, so they must never trigger multi-habit detection (option labels like "No Alcohol (Clean Day)"
  // contain keywords of other habits and used to log extra, duplicate habits).
  const advanceToNextStep = (userAnswer: string, isFreeText = false) => {
    const currentWf = workflowRef.current;
    const currentIndex = activeStepIndexRef.current;
    const currentMsgs = messagesRef.current;
    if (!currentWf?.steps) return;
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Check for multi-habit NLP recognition (free text only; only habits that are steps of this check-in, each once)
    const currentStepForDetect = currentWf.steps[currentIndex];
    const typedMatchesOption = (currentStepForDetect?.options || []).some(
      (o: string) => o.trim().toLowerCase() === userAnswer.trim().toLowerCase()
    );
    const workflowStepIds = new Set(currentWf.steps.map(s => s.stepId));
    const seenSteps = new Set<string>();
    const seenNames = new Set<string>();
    const detectedMulti = (isFreeText && !typedMatchesOption ? parseMultiHabitsFromText(userAnswer) : []).filter(d => {
      if (!workflowStepIds.has(d.stepId) || seenSteps.has(d.stepId) || seenNames.has(d.name)) return false;
      seenSteps.add(d.stepId);
      seenNames.add(d.name);
      return true;
    });

    if (detectedMulti.length >= 2) {
      // Process all detected habits in parallel
      detectedMulti.forEach(item => {
        saveHabitToBackend(item.stepId, item.valueStr);
      });

      const userMsg: ChatMessage = { id: `user_${Date.now()}`, sender: 'user', text: userAnswer, timestamp: ts };
      const summaryMsg: ChatMessage = {
        id: `multi_${Date.now()}`,
        sender: 'bot',
        text: localizeMultiHabitsSummary(detectedMulti.length, curLang),
        isMultiHabitSummary: true,
        multiHabitsList: detectedMulti.map(d => ({ name: d.name, value: d.valueStr })),
        timestamp: ts
      };

      const updatedMsgs = [...currentMsgs, userMsg, summaryMsg];
      const loggedSet = new Set(detectedMulti.map(d => d.stepId));

      // Find first step that wasn't in the multi-habit detection and wasn't already logged
      const nextUnloggedIndex = currentWf.steps.findIndex((s, idx) => 
        idx > currentIndex && !loggedSet.has(s.stepId)
      );

      if (nextUnloggedIndex !== -1) {
        const nextStep = currentWf.steps[nextUnloggedIndex];
        setActiveStepIndex(nextUnloggedIndex);
        let promptWithAQI = formatQuestionPromptWithAQI(nextStep.stepId, localizeStepQuestion(nextStep.stepId, nextStep.questionPrompt));
        let optionsList = nextStep.options;
        if (nextStep.stepId === 'report_upload' && todayReports.length > 0) {
          const existingRep = todayReports[0];
          const fileName = existingRep.originalName || existingRep.title || 'Uploaded Report';
          promptWithAQI = localizeReportUploadedQuestion(fileName, curLang);
          optionsList = ['Keep Current Report', 'Re-upload / Update File'];
        }
        updatedMsgs.push({
          id: `bot_${Date.now()}`,
          sender: 'bot',
          text: promptWithAQI,
          timestamp: ts,
          inputType: nextStep.inputType,
          options: optionsList,
          stepId: nextStep.stepId
        });
        setMessages(updatedMsgs);
        speakQuestion(promptWithAQI);
      } else {
        const multiMap: Record<string, string> = {};
        detectedMulti.forEach(d => {
          multiMap[d.stepId] = d.valueStr;
          saveHabitToBackend(d.stepId, d.valueStr);
        });
        sessionAnswersRef.current = { ...sessionAnswersRef.current, ...multiMap };
        setSessionAnswers(prev => ({ ...prev, ...multiMap }));

        const finalAnswers = { ...sessionAnswersRef.current, ...multiMap };
        const summary = computeSessionScoreSummary(finalAnswers);
        setSessionSummary(summary);
        setIsCompleted(true);

        const todayStr = new Date().toDateString();
        localStorage.setItem('mito_last_habit_log_date', todayStr);
        if (finalAnswers['fasting']) localStorage.setItem('mito_fasting_logged_today', todayStr);
        if (finalAnswers['stillness']) localStorage.setItem('mito_stillness_logged_today', todayStr);

        const finishContent = getLocalizedFinishContent(summary, curLang);

        updatedMsgs.push({
          id: 'bot_finish',
          sender: 'bot',
          text: finishContent.card,
          timestamp: ts
        });
        setMessages(updatedMsgs);
        speakQuestion(finishContent.voice);
        if (onRefreshDashboard) onRefreshDashboard();
      }
      return;
    }

    const currentStep = currentWf.steps[currentIndex];

    // Validate single-question input against valid options / types
    const validation = validateAndMapAnswer(userAnswer, currentStep);

    if (!validation.valid) {
      const defaultClarify = localizeClarification('unrecognized', curLang, currentStep?.options);
      const clarifyText = validation.clarificationMsg || defaultClarify;
      const userMsg: ChatMessage = { id: `user_${Date.now()}`, sender: 'user', text: userAnswer, timestamp: ts, stepId: currentStep?.stepId };
      const clarifyMsg: ChatMessage = {
        id: `bot_clarify_${Date.now()}`,
        sender: 'bot',
        text: clarifyText,
        timestamp: ts,
        inputType: currentStep?.inputType,
        options: currentStep?.options,
        stepId: currentStep?.stepId
      };
      setMessages([...currentMsgs, userMsg, clarifyMsg]);
      speakQuestion(clarifyText);
      return; // Block advancement and do NOT save incorrect answer!
    }

    const validatedAnswer = validation.mappedValue;
    const displayUserText = localizeOptionText(validatedAnswer);
    const userMsg: ChatMessage = { id: `user_${Date.now()}`, sender: 'user', text: displayUserText, timestamp: ts, stepId: currentStep?.stepId };
    if (currentStep) {
      sessionAnswersRef.current = { ...sessionAnswersRef.current, [currentStep.stepId]: validatedAnswer };
      setSessionAnswers(prev => ({ ...prev, [currentStep.stepId]: validatedAnswer }));
      saveHabitToBackend(currentStep.stepId, validatedAnswer);
    }
    setEditingStepId(null);
    const nextIndex = currentIndex + 1;
    const updatedMsgs = [...currentMsgs, userMsg];

    if (nextIndex < currentWf.steps.length) {
      const nextStep = currentWf.steps[nextIndex];
      setActiveStepIndex(nextIndex);
      let promptWithAQI = formatQuestionPromptWithAQI(nextStep.stepId, localizeStepQuestion(nextStep.stepId, nextStep.questionPrompt));
      let optionsList = nextStep.options;
      if (nextStep.stepId === 'report_upload' && todayReports.length > 0) {
        const existingRep = todayReports[0];
        const fileName = existingRep.originalName || existingRep.title || 'Uploaded Report';
        promptWithAQI = localizeReportUploadedQuestion(fileName, curLang);
        optionsList = ['Keep Current Report', 'Re-upload / Update File'];
      }
      updatedMsgs.push({ id: `bot_${Date.now()}`, sender: 'bot', text: promptWithAQI, timestamp: ts, inputType: nextStep.inputType, options: optionsList, stepId: nextStep.stepId });
      setMessages(updatedMsgs);
      speakQuestion(promptWithAQI);
    } else {
      const finalAnswers = { ...sessionAnswersRef.current, ...(currentStep ? { [currentStep.stepId]: validatedAnswer } : {}) };
      const summary = computeSessionScoreSummary(finalAnswers);
      setSessionSummary(summary);
      setIsCompleted(true);

      const todayStr = new Date().toDateString();
      localStorage.setItem('mito_last_habit_log_date', todayStr);
      if (finalAnswers['fasting']) localStorage.setItem('mito_fasting_logged_today', todayStr);
      if (finalAnswers['stillness']) localStorage.setItem('mito_stillness_logged_today', todayStr);

      const finishContent = getLocalizedFinishContent(summary, curLang);

      updatedMsgs.push({ id: 'bot_finish', sender: 'bot', text: finishContent.card, timestamp: ts });
      setMessages(updatedMsgs);
      speakQuestion(finishContent.voice);
      if (onRefreshDashboard) onRefreshDashboard();
    }
  };

  const handleSaveEdit = async (msg: ChatMessage) => {
    if (!editInputText.trim() || !msg.stepId) return;
    const targetStep = workflow?.steps.find(s => s.stepId === msg.stepId);
    const validation = validateAndMapAnswer(editInputText, targetStep);
    const canonicalValue = validation.valid ? validation.mappedValue : editInputText.trim();
    await saveHabitToBackend(msg.stepId, canonicalValue);
    const displayVal = localizeOptionText(canonicalValue);

    // Update in-memory session answers and recalculate score summary
    sessionAnswersRef.current = { ...sessionAnswersRef.current, [msg.stepId]: canonicalValue };
    setSessionAnswers(prev => ({ ...prev, [msg.stepId!]: canonicalValue }));
    const updatedSummary = computeSessionScoreSummary(sessionAnswersRef.current);
    setSessionSummary(updatedSummary);

    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, text: displayVal } : m));
    setEditingMessageId(null);
    if (onRefreshDashboard) onRefreshDashboard();
  };

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText;
    setInputText('');
    advanceToNextStep(text, true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length || !token) return;
    const file = e.target.files[0];
    setIsUploading(true);
    const formData = new FormData();
    formData.append('report', file);
    try {
      const res = await apiFetch(`${apiUrl}/reports/upload`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}` }, body: formData });
      await saveHabitToBackend('report_upload', `Uploaded: ${file.name}`);
      advanceToNextStep(res.ok ? `Uploaded: ${file.name}` : `Attempted: ${file.name}`);
    } catch {
      await saveHabitToBackend('report_upload', `Uploaded: ${file.name}`);
      advanceToNextStep(`Uploaded: ${file.name}`);
    }
    finally { setIsUploading(false); }
  };

  // While the check-in is open, freeze the page behind it so scrolling the chat never drags the dashboard
  // (and its header / bottom tabs) into view.
  useEffect(() => {
    if (!isOpen) return;
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const prev = { bodyOverflow: body.style.overflow, htmlOverflow: html.style.overflow, position: body.style.position, top: body.style.top, width: body.style.width };
    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    return () => {
      body.style.overflow = prev.bodyOverflow;
      html.style.overflow = prev.htmlOverflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      window.scrollTo(0, scrollY);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const currentStep = workflow?.steps[activeStepIndex];
  const progress = workflow ? ((activeStepIndex + 1) / workflow.steps.length) * 100 : 0;

  // Rendered into <body> so no transformed / animated dashboard ancestor can turn "fixed" into "scrolls with the page"
  return createPortal(
    <AnimatePresence>
      {/* Full-screen overlay */}
      <div className="fixed inset-0 z-[100] flex flex-col bg-slate-950/80 backdrop-blur-xl overscroll-none">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col w-full h-full max-w-lg mx-auto bg-gradient-to-b from-blue-600 via-slate-50 to-slate-50 dark:via-slate-950 dark:to-slate-950 shadow-2xl overflow-hidden"
          style={{ maxHeight: '100dvh' }}
        >
          {/* ── HEADER ── */}
          <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 px-3.5 sm:px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3 text-white flex-shrink-0">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-inner overflow-hidden p-0.5">
                    <RoboAvatar isSpeaking={isSpeaking} size={32} />
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                    <span className={`relative inline-flex rounded-full h-2.5 w-2.5 border-2 border-indigo-600 ${isSpeaking ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-black text-xs sm:text-sm text-white tracking-tight truncate">
                    {t('chatbot.aiAssistant', 'AI Assistant')}
                  </h3>
                  <p className="text-[9.5px] sm:text-[10px] font-medium text-blue-100/80 truncate mt-0.5">
                    {userMode === 'TREATMENT' ? t('chatbot.cancerTreatmentCheckin', 'Cancer Treatment Daily Check-in') : userMode === 'SECONDARY_PREVENTION' ? t('chatbot.cancerPreventionCheckin', 'Survivor Recovery Daily Check-in') : t('chatbot.cancerPreventionCheckin', 'Cancer Prevention Daily Check-in')}
                  </p>
                </div>
              </div>

              {/* Header Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowReminderSettings(prev => !prev)}
                  className={`h-8 w-8 sm:w-auto px-0 sm:px-2.5 rounded-full border flex items-center justify-center sm:justify-start gap-1 transition-all cursor-pointer ${
                    showReminderSettings
                      ? 'bg-white text-blue-600 border-white shadow-xs font-black'
                      : reminderEnabled && reminderTime
                        ? 'bg-white/20 hover:bg-white/30 border-white/30 text-white font-bold'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-white/70'
                  }`}
                  title={t('checkinReminderTime')}
                >
                  <Bell className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  {reminderEnabled && reminderTime && (
                    <span className="text-[8.5px] sm:text-[9px] uppercase tracking-wider font-black whitespace-nowrap hidden sm:inline">
                      {formatDisplayTime(reminderTime)}
                    </span>
                  )}
                </button>

                {/* Combined Media Voice & Speed Pill */}
                <div className="flex items-center h-8 rounded-full border border-white/25 bg-white/15 overflow-hidden shrink-0 shadow-2xs">
                  <button
                    type="button"
                    onClick={toggleVoiceMute}
                    className={`h-full px-2 sm:px-2.5 flex items-center gap-1 transition-all cursor-pointer ${
                      isSpeaking
                        ? 'bg-amber-400 text-slate-900 font-bold animate-pulse'
                        : isVoiceMuted
                          ? 'text-rose-300 hover:bg-white/10'
                          : 'text-white hover:bg-white/10'
                    }`}
                    title={isSpeaking ? t('common.stopSpeaking', 'Stop Speaking') : isVoiceMuted ? t('common.tapToListen', 'Muted (Tap to Listen)') : t('common.tapToMute', 'AI Voice Active (Tap to Mute)')}
                  >
                    {isSpeaking ? (
                      <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    ) : isVoiceMuted ? (
                      <VolumeX className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider hidden sm:inline">
                      {isSpeaking ? t('common.stop', 'Stop') : isVoiceMuted ? t('chatbot.muted', 'Muted') : t('chatbot.unmuted', 'Voice')}
                    </span>
                  </button>

                  <div className="w-[1px] h-3.5 bg-white/25 shrink-0" />

                  <button
                    type="button"
                    onClick={handleCycleSpeed}
                    className="h-full px-2 text-[9.5px] sm:text-[10px] font-black text-white hover:bg-white/20 transition-all cursor-pointer flex items-center justify-center shrink-0 active:scale-95"
                    title={t('common.playbackSpeed', 'Hearing Speed (Tap to cycle)')}
                  >
                    {ttsSpeed}x
                  </button>
                </div>

                <button onClick={handleModalClose} className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-all cursor-pointer shrink-0" aria-label={t('common.close')}>
                  <X className="h-4 w-4 text-white" />
                </button>
              </div>
            </div>

            {/* Reminder Setting Overlay Dropdown inside Modal */}
            {showReminderSettings && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-white/15 backdrop-blur-md rounded-2xl p-3.5 border border-white/25 mb-3 text-white"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-white flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-blue-200" />
                    {t('chatModal.dailyAiReminderTitle', 'Daily AI Check-in Reminder')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowReminderSettings(false)}
                    className="text-white/70 hover:text-white text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-[10.5px] text-blue-100/90 mb-2.5 font-medium">
                  {t('chatModal.selectReminderTimeDesc', 'Select a reminder time or turn off alerts completely:')}
                </p>

                {/* Quick Presets */}
                <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                  {['20:00', '20:30', '21:00', '21:30'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleSaveReminder(t)}
                      className={`py-1.5 rounded-xl text-[10px] font-bold border transition-all cursor-pointer ${
                        reminderEnabled && reminderTime === t
                          ? 'bg-white text-blue-700 border-white shadow-xs font-black'
                          : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                      }`}
                    >
                      {formatDisplayTime(t)}
                    </button>
                  ))}
                </div>

                {/* Custom Time Picker */}
                <div className="flex items-center gap-2 bg-white/20 p-2 rounded-xl border border-white/25 mb-2.5">
                  <span className="text-[10px] font-black text-white/80 uppercase tracking-wider shrink-0">{t('chatModal.customTime', 'Custom Time:')}</span>
                  <input
                    type="time"
                    value={customTimeInput}
                    onChange={(e) => setCustomTimeInput(e.target.value)}
                    className="flex-1 text-xs font-black text-white bg-transparent border-none focus:outline-none cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveReminder(customTimeInput)}
                    className="px-3 py-1 bg-white hover:bg-blue-50 text-blue-700 text-[10.5px] font-black rounded-lg shadow-xs transition-all cursor-pointer shrink-0"
                  >
                    {t('chatModal.setTime', 'Set Time')}
                  </button>
                </div>

                {/* Turn Off / Disable Option */}
                {reminderEnabled && (
                  <button
                    type="button"
                    onClick={handleCancelReminder}
                    className="w-full py-1.5 bg-rose-500/30 hover:bg-rose-500/40 border border-rose-400/40 text-rose-100 rounded-xl text-[10.5px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer mb-2"
                  >
                    <BellOff className="h-3.5 w-3.5" />
                    Turn Off Daily Reminder
                  </button>
                )}

                {reminderStatusMsg && (
                  <p className="text-[11px] font-bold text-emerald-300 mb-2 flex items-center gap-1">
                    <Check className="h-3.5 w-3.5" /> {reminderStatusMsg}
                  </p>
                )}

                {/* Test Alert Button */}
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="text-[9.5px] text-blue-100/70 font-medium">
                    {typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'denied' ? (
                      <span className="text-rose-300 font-bold">{t('chatModal.blockedInBrowser', 'Blocked in browser settings')}</span>
                    ) : (
                      <span className="flex items-center gap-1"><Bell className="h-3 w-3 inline text-blue-200" /> {reminderEnabled ? 'Active Alert Channel' : 'Alerts Disabled'}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerTestNotification()}
                    className="text-[10px] font-bold text-white bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer"
                  >
                    <Bell className="h-3 w-3" /> Test Alert Now
                  </button>
                </div>
              </motion.div>
            )}

            {/* Progress bar */}
            {workflow && !isCompleted && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold text-blue-100/80">
                  <span>{localizeStepTitle(currentStep?.stepId, currentStep?.title)}</span>
                  <span>{Math.min(activeStepIndex + 1, workflow.steps.length)} / {workflow.steps.length}</span>
                </div>
                <div className="w-full bg-white/20 rounded-full h-1.5 overflow-hidden">
                  <motion.div
                    className="h-full bg-white rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* ── CHAT MESSAGES ── */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50 dark:bg-slate-950 overscroll-contain">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400">
                <RefreshCw className="h-6 w-6 animate-spin" />
                <span className="text-xs font-bold">{t('chatModal.loadingCheckIn', 'Loading your check-in...')}</span>
              </div>
            ) : (
              <>
                {messages.map((msg, msgIdx) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: msgIdx * 0.03 }}
                    className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {/* ── Already-logged badge with value & Edit button ── */}
                    {msg.isLoggedBadge ? (
                      <div className="w-full p-3 my-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl flex items-center justify-between shadow-2xs">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-xl bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30 shrink-0">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{localizeStepTitle(msg.stepId, msg.title)}</p>
                            <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {msg.loggedValue || (curLang === 'ta' ? 'பதிவு செய்யப்பட்டது · கையேடு பதிவு' : curLang === 'hi' ? 'दर्ज किया गया · मैन्युअल प्रविष्टि' : curLang === 'kn' ? 'ದಾಖಲಿಸಲಾಗಿದೆ · ಕೈಪಿಡಿ ನಮೂದು' : curLang === 'te' ? 'లాగ్ చేయబడింది · మాన్యువల్ ఎంట్రీ' : 'Logged · Manual Entry')}
                            </p>
                          </div>
                        </div>
                        {msg.stepId && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {editingStepId === msg.stepId ? (
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold rounded-xl border border-rose-300 shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                                <span>{t('common.cancel', 'Cancel')}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleStartEditLoggedStep(msg.stepId!)}
                                disabled={editingStepId !== null}
                                className="px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-xl border border-emerald-300 dark:border-emerald-700 shadow-2xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>{t('chatbot.edit', 'Edit')}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        {/* ── Bot bubble ── */}
                        {msg.sender === 'bot' && (
                          <div className="flex items-start gap-2 max-w-[90%]">
                            <div className="shrink-0 mt-0.5">
                              <RoboAvatar isSpeaking={isSpeaking && msgIdx === messages.length - 1} size={28} />
                            </div>
                            <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl rounded-tl-sm px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed shadow-sm">
                              {msg.text}
                            </div>
                          </div>
                        )}

                        {/* ── Multi-Habit NLP Summary Card ── */}
                        {msg.isMultiHabitSummary && msg.multiHabitsList && (
                          <div className="bg-gradient-to-br from-indigo-50/90 to-blue-50/90 dark:from-indigo-950/40 dark:to-blue-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-2xl p-3.5 shadow-sm my-2 max-w-[95%]">
                            <div className="flex items-center gap-1.5 text-xs font-black text-indigo-700 dark:text-indigo-300 mb-2">
                              <ListChecks className="h-4 w-4 text-indigo-600" />
                              <span>
                                {curLang === 'ta' ? `${msg.multiHabitsList.length} பழக்கங்கள் தானாகக் கண்டறியப்பட்டன:` :
                                 curLang === 'kn' ? `${msg.multiHabitsList.length} ಅಭ್ಯಾಸಗಳನ್ನು ಸ್ವಯಂ ಪತ್ತೆಹಚ್ಚಲಾಗಿದೆ:` :
                                 curLang === 'hi' ? `${msg.multiHabitsList.length} आदतें स्वतः पहचानी गईं:` :
                                 curLang === 'te' ? `${msg.multiHabitsList.length} అలవాట్లు స్వయంచాలకంగా గుర్తించబడ్డాయి:` :
                                 `Auto-Detected ${msg.multiHabitsList.length} Habits:`}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {msg.multiHabitsList.map((h, i) => (
                                <div key={i} className="flex items-center gap-2 bg-white dark:bg-slate-900/80 px-2.5 py-1.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40 text-[11px] font-bold text-slate-800 dark:text-slate-200">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                  <span className="truncate">{h.name}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* ── User bubble ── */}
                        {msg.sender === 'user' && (
                          <div className="flex flex-col items-end gap-1.5 max-w-[90%]">
                            {editingMessageId === msg.id ? (
                              /* ── Inline edit mode ── */
                              <div className="flex items-center gap-2 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-600 rounded-2xl px-3 py-2 shadow-md w-72">
                                <input
                                  ref={editInputRef}
                                  type="text"
                                  value={editInputText}
                                  onChange={e => setEditInputText(e.target.value)}
                                  onKeyDown={e => { if (e.key === 'Enter') handleSaveEdit(msg); if (e.key === 'Escape') setEditingMessageId(null); }}
                                  className="flex-1 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-none placeholder-slate-400"
                                  placeholder={t('chatbot.inputPlaceholder', 'Edit your answer...')}
                                />
                                <button onClick={() => handleSaveEdit(msg)} className="h-6 w-6 rounded-lg bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center transition-all cursor-pointer shrink-0">
                                  <Check className="h-3 w-3 text-white" />
                                </button>
                                <button onClick={() => setEditingMessageId(null)} className="h-6 w-6 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 flex items-center justify-center transition-all cursor-pointer shrink-0">
                                  <X className="h-3 w-3 text-slate-600 dark:text-slate-300" />
                                </button>
                              </div>
                            ) : (
                              /* ── User answer bubble + visible edit button ── */
                              <div className="flex items-center gap-2">
                                {msg.stepId && (
                                  <button
                                    onClick={() => { setEditingMessageId(msg.id); setEditInputText(msg.text); }}
                                    className="h-7 w-7 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center transition-all cursor-pointer shadow-xs group"
                                    title="Edit answer"
                                  >
                                    <Pencil className="h-3 w-3 text-slate-400 group-hover:text-blue-500 transition-colors" />
                                  </button>
                                )}
                                <div className="bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 text-xs font-semibold leading-relaxed shadow-md shadow-blue-500/15">
                                  {localizeOptionText(msg.text)}
                                </div>
                              </div>
                            )}
                            <span className="text-[9px] font-bold text-slate-400 mr-1">{msg.timestamp}</span>
                          </div>
                        )}

                        {/* ── Option pills (only for current active step) ── */}
                        {msg.sender === 'bot' && msg.options && msg.options.length > 0 && !isCompleted && msg.stepId === currentStep?.stepId && (
                          <div className="flex flex-wrap gap-2 mt-2.5 pl-8">
                            {msg.options.map((opt, i) => {
                              const displayOpt = localizeOptionText(opt);
                              return (
                                <motion.button
                                  key={i}
                                  whileTap={{ scale: 0.95 }}
                                  onClick={() => advanceToNextStep(opt)}
                                  className="bg-white dark:bg-slate-800 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 hover:border-blue-600 rounded-2xl px-4 py-2.5 text-xs font-bold shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer flex items-center gap-1.5"
                                >
                                  {displayOpt}
                                  <ArrowRight className="h-3 w-3 opacity-50" />
                                </motion.button>
                              );
                            })}
                          </div>
                        )}

                        {/* ── File upload (only for current step) ── */}
                        {msg.sender === 'bot' && msg.inputType === 'FILE' && !isCompleted && msg.stepId === currentStep?.stepId && (
                          <div className="mt-2.5 pl-8">
                            <input ref={fileInputRef} type="file" accept=".pdf,.csv,.png,.jpg" onChange={handleFileUpload} className="hidden" />
                            <button
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isUploading}
                              className="flex items-center gap-2 bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-bold px-4 py-2.5 rounded-2xl text-xs shadow-md hover:opacity-90 transition-all cursor-pointer"
                            >
                              <Upload className="h-4 w-4" />
                              {isUploading
                                ? (curLang === 'ta' ? 'பதிவேற்றுகிறது...' : curLang === 'kn' ? 'ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : curLang === 'hi' ? 'अपलोड हो रहा है...' : curLang === 'te' ? 'అప్‌లోడ్ అవుతోంది...' : 'Uploading...')
                                : (curLang === 'ta' ? 'அறிக்கையைப் பதிவேற்றவும் (PDF / CSV)' : curLang === 'kn' ? 'ವರದಿಯನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (PDF / CSV)' : curLang === 'hi' ? 'रिपोर्ट अपलोड करें (PDF / CSV)' : curLang === 'te' ? 'నివేదికను అప్‌లోడ్ చేయండి (PDF / CSV)' : 'Upload Report (PDF / CSV)')
                              }
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                ))}

                {/* ── Celebratory Post-Check-in Health Impact Card ── */}
                {isCompleted && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-lg my-4 text-center"
                  >
                    <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/40 mx-auto mb-3">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black uppercase tracking-wider mb-1.5">
                      {t('chatModal.dailyHealthSummary', 'Daily Health Summary')}
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                      {t('chatModal.checkInLoggedSuccessfully', 'Check-in Logged Successfully')}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                      {t('chatModal.logsUpdatedDesc', 'Your circadian fasting, cellular repair, and risk prevention logs are updated on your dashboard.')}
                    </p>

                    {/* All Logged In Status Banner */}
                    <div className="my-4 p-3.5 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl text-left flex items-start gap-3">
                      <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-500/20">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-emerald-950 dark:text-emerald-100">
                            {t('chatModal.allCheckinsLogged', 'All Daily Check-ins Logged')}
                          </span>
                          <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-200/70 dark:bg-emerald-800/70 text-emerald-800 dark:text-emerald-200 uppercase tracking-wider">
                            {t('chatModal.syncedStatus', 'Synced')}
                          </span>
                        </div>
                        <p className="text-[11px] text-emerald-700/90 dark:text-emerald-300/80 mt-0.5 leading-snug">
                          {t('chatModal.allCheckinsSyncedDesc', 'All responses are logged and calculated in your Cellular Dashboard.')}
                        </p>
                      </div>
                    </div>

                    {/* Tips to Reduce Damage Section */}
                    <div className="bg-slate-50/90 dark:bg-slate-950/60 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 text-left mb-4">
                      <div className="flex items-center gap-1.5 mb-3">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                          {t('chatModal.tipsToReduceDamage', 'Tips to Reduce Damage Based on Your Logs')}
                        </span>
                      </div>
                      <div className="space-y-2.5 text-xs">
                        {sessionSummary.tipsToReduceDamage && sessionSummary.tipsToReduceDamage.length > 0 ? (
                          sessionSummary.tipsToReduceDamage.map((item, idx) => (
                            <div key={idx} className="flex items-start gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                              <span className={`h-5 w-5 rounded-md ${item.category === 'damage' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'} font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5`}>
                                {idx + 1}
                              </span>
                              <div>
                                <strong className="block text-[11.5px] font-bold text-slate-900 dark:text-slate-100">{item.title}</strong>
                                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">{item.desc}</p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <>
                            <div className="flex items-start gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                              <span className="h-5 w-5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">1</span>
                              <div>
                                <strong className="block text-[11.5px] font-bold text-slate-900 dark:text-slate-100">{t('chatModal.reduceDamage', 'Reduce Damage')}</strong>
                                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">{sessionSummary.priorityActionHints[0] || t('chatModal.fallbackDamageHint', 'Avoid environmental toxins, eliminate plastic food storage, and ensure restful sleep.')}</p>
                              </div>
                            </div>
                            <div className="flex items-start gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                              <span className="h-5 w-5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">2</span>
                              <div>
                                <strong className="block text-[11.5px] font-bold text-slate-900 dark:text-slate-100">{t('chatModal.boostRepair', 'Boost Repair')}</strong>
                                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">{sessionSummary.priorityActionHints[1] || t('chatModal.fallbackRepairHint', 'Maintain 14-hour intermittent fasting and 20 minutes of daily aerobic movement.')}</p>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={handleModalClose}
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-2xl shadow-md transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <span>{t('viewCellularDashboardTitle')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </motion.div>
                )}

                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* ── INPUT BAR / DONE BAR ── */}
          {!isCompleted ? (
            <div className="flex-shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800">
              {/* Quick Shortcuts Bar (toggled or shown on tap) */}
              <AnimatePresence>
                {showQuickShortcuts && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="px-3 pt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs border-b border-slate-100 dark:border-slate-800/60 pb-2"
                  >
                    <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
                      <Zap className="h-3 w-3 text-amber-500" /> {t('chatModal.fastAnswer', 'Fast Answer:')}
                    </span>
                    {currentStep?.inputType === 'YES_NO' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => { advanceToNextStep('Yes'); setShowQuickShortcuts(false); }}
                          className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
                        >
                          👍 {localizeOptionText('Yes')}
                        </button>
                        <button
                          type="button"
                          onClick={() => { advanceToNextStep('No'); setShowQuickShortcuts(false); }}
                          className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 border border-rose-200 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
                        >
                          👎 {localizeOptionText('No')}
                        </button>
                        <button
                          type="button"
                          onClick={() => { advanceToNextStep('Skipped'); setShowQuickShortcuts(false); }}
                          className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
                        >
                          ⏭️ {localizeOptionText('Skip')}
                        </button>
                      </>
                    ) : (currentStep?.options || []).length > 0 ? (
                      (currentStep?.options || []).map((opt, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => { advanceToNextStep(opt); setShowQuickShortcuts(false); }}
                          className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 border border-blue-200 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
                        >
                          {localizeOptionText(opt)}
                        </button>
                      ))
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => { advanceToNextStep('7 hours'); setShowQuickShortcuts(false); }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                        >
                          {localizeOptionText('7 hrs')}
                        </button>
                        <button
                          type="button"
                          onClick={() => { advanceToNextStep('8 hours'); setShowQuickShortcuts(false); }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                        >
                          {localizeOptionText('8 hrs')}
                        </button>
                        <button
                          type="button"
                          onClick={() => { advanceToNextStep('Skipped'); setShowQuickShortcuts(false); }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                        >
                          {localizeOptionText('Skip')}
                        </button>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <form
                onSubmit={handleSendSubmit}
                className="px-3 py-3 flex items-center gap-2"
                style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}
              >
                {/* Left Shortcuts Button */}
                <button
                  type="button"
                  onClick={() => setShowQuickShortcuts(prev => !prev)}
                  className={`h-11 px-3 rounded-2xl flex items-center gap-1.5 shrink-0 transition-all duration-200 cursor-pointer border ${
                    showQuickShortcuts
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/25 font-black'
                      : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-bold'
                  }`}
                  title={t('quickAnswerShortcuts')}
                >
                  <Zap className={`h-4 w-4 ${showQuickShortcuts ? 'fill-current text-amber-300 animate-pulse' : 'text-blue-600 dark:text-blue-400'}`} />
                  <span className="text-[11px]">{t('chatbot.shortcuts', 'Shortcuts')}</span>
                </button>

                {/* Text input with left chat icon */}
                <div className="relative flex-1 flex items-center bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus-within:border-blue-500 dark:focus-within:border-blue-500 rounded-2xl transition-colors min-w-0">
                  <MessageCircle className="h-4 w-4 text-blue-500/80 dark:text-blue-400/80 ml-3 shrink-0" />
                  <input
                    type={currentStep?.inputType === 'NUMBER' ? 'number' : 'text'}
                    value={inputText}
                    onChange={e => setInputText(e.target.value)}
                    placeholder={t('chatbot.inputPlaceholder', 'Type your answer or select an option...')}
                    className="flex-1 min-w-0 bg-transparent border-none px-2.5 py-3 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
                  />
                </div>

                {/* Send button */}
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="h-11 w-11 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20 disabled:opacity-40 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>

            </div>
          ) : (
            <div
              className="flex-shrink-0 px-4 py-4 bg-emerald-50 dark:bg-emerald-950/30 border-t border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between"
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-black text-emerald-700 dark:text-emerald-400">{t('nudge.checkinDone', 'All Done!')}</p>
                  <p className="text-[10px] font-bold text-emerald-600/70 dark:text-emerald-500">{t('habits.habitLogged', { habit: '' }, 'Dashboard updated')}</p>
                </div>
              </div>
              <button
                onClick={handleModalClose}
                className="bg-gradient-to-br from-emerald-600 to-teal-600 hover:opacity-90 text-white font-extrabold text-xs px-6 py-3 rounded-2xl shadow-md transition-all cursor-pointer active:scale-95"
              >
                {t('common.done', 'Done')}
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
