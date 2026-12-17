// Static marketing copy for the home page. Layout lives in App.tsx and components/.

export interface Doctor {
  name: string;
  fullName: string;
  photo: string;
  photoClass?: string; // per-photo crop: hides white bars or frames baked into the file
  badge: string;
  speciality: string;
  credentials: string;
  bio: string;
  fee: string;
}

export const DOCTORS: Doctor[] = [
  {
    name: 'Dr. Krithikaa Sekar',
    fullName: 'Dr. Krithikaa Sekar',
    photo: '/assets/dr_krithikaa_sekar.jpg',
    photoClass: 'mix-blend-multiply object-top',
    badge: 'Founder & Chairman',
    speciality: 'Radiation Oncology & Metabolic Modulation',
    credentials: 'Radiation Oncology MD • 12+ Yrs Exp',
    bio: 'Founder & Chairman Mitoreboot. Specialized in metabolic lifestyle modulation for cancer prevention, treatment tolerance, and long-term recurrence defense.',
    fee: '₹1,000'
  },
  {
    name: 'Dr. Ritesh Santosham',
    fullName: 'Dr. Ritesh Santosham',
    photo: '/assets/dr_ritesh_santosham.jpg',
    badge: 'Verified',
    speciality: 'Clinical Oncologist & Palliative Care',
    credentials: 'M.D., F.R.C.R(UK)., Fellowship (TMC) • 9 Yrs Exp',
    bio: 'Comprehensive cancer management through precision radiotherapy, chemotherapy, immunotherapy, pain relief, and integrated palliative care.',
    fee: '₹750'
  },
  {
    name: 'Dr. Muthiah Kasi',
    fullName: 'Dr. Muthiah Kasi',
    photo: '/assets/dr_muthiah_kasi.jpg',
    photoClass: 'mix-blend-multiply object-[50%_14%]',
    badge: 'Verified',
    speciality: 'Radiation Oncology & Lifestyle Medicine',
    credentials: 'MD Radiation Oncology (ISLM) • 7 Yrs Exp',
    bio: 'Member of Indian Society Of Lifestyle Medicine (ISLM). Specialized in targeted oncology care, radiotherapy support, metabolic therapy, and circadian fasting.',
    fee: '₹700'
  },
  {
    name: 'Dr Krishnaveni R.',
    fullName: 'Dr Krishnaveni Renganathan',
    photo: '/assets/dr_krishnaveni_renganathan.jpg',
    photoClass: 'scale-[1.36] origin-top object-top',
    badge: 'Verified',
    speciality: 'Pulmonologist, Allergy & Sleep',
    credentials: 'MBBS, MD, DNB, DAA (CMC) • 13 Yrs Exp',
    bio: "Consultant pulmonologist, allergy, and sleep specialist. Fellow in Sleep Medicine (St. John's) helping detect treatable sleep disorders to optimize recovery and immunity.",
    fee: '₹750'
  },
  {
    name: 'Dr. Pavithra Dilip',
    fullName: 'Dr. Pavithra Dilip',
    photo: '/assets/dr_pavithra_dilip.jpg',
    badge: 'Verified',
    speciality: 'Preventive Dentistry & Oral Health',
    credentials: 'BDS, MDS (Preventive Dentistry) • 22 Yrs Exp',
    bio: '22 years of clinical expertise. Oral health & preventive dentistry for systemic wellness, early screening, oral microbiome balance, and toxic burden reduction.',
    fee: '₹750'
  },
  {
    name: 'Ms. Sailee D. Rao',
    fullName: 'Ms. Sailee Dayanand Rao',
    photo: '/assets/ms_sailee_dayanand_rao.jpg',
    photoClass: 'scale-[1.06] mix-blend-multiply object-top',
    badge: 'Counselor',
    speciality: 'Psycho-Oncology & De-Addiction',
    credentials: 'M.Sc Psycho-oncology • 5 Yrs Exp',
    bio: 'Specialist in psycho-oncology and certified addiction counselling for restorative emotional resilience, coping strategies, and mental well-being for patients and caregivers.',
    fee: '₹500'
  }
];

export type ModuleId = 'cancer' | 'parkinson' | 'diabetes' | 'cardiac' | 'hypertension' | 'pcod' | 'longevity';

export interface CareModule {
  id: ModuleId;
  label: string;
  tag: string;
  title: string;
  description: string;
  points: string[];
  cardLabel: string;
  cardBadge: string;
  notes?: { title: string; text: string }[];
  readings?: { label: string; value: string }[];
}

export const CARE_MODULES: CareModule[] = [
  {
    id: 'cancer',
    label: 'Active Cancer Care',
    tag: 'Oncology Support',
    title: 'Active Cancer Treatment & Tolerance Protocol',
    description: 'Designed alongside oncologists to support patients through chemotherapy, radiation, and recovery. Safeguards non-cancerous cells, mitigates debilitating fatigue, and defends against secondary recurrence.',
    points: [
      'Experimental fasting protocols coordinated around infusion days',
      'Direct access to oncologists, scalp cooling caps, and chemical-free wigs',
      'Strict microplastic and carcinogen exposure filters'
    ],
    cardLabel: 'Focus Mode Active',
    cardBadge: 'Cancer Care',
    notes: [
      { title: 'Organ & Gut Shield', text: 'Mitigate GI mucositis and protect liver/kidney filtration capacity.' },
      { title: 'Recurrence Defense', text: 'Continuous glycemic stabilization to eliminate metabolic fuels for aberrant cells.' }
    ]
  },
  {
    id: 'parkinson',
    label: "Parkinson's Support",
    tag: 'Neuro-Protection • Localized UI',
    title: "Parkinson's Disease Management & UPDRS Tracking",
    description: 'Track motor symptoms (tremors, bradykinesia, rigidity) alongside non-motor markers (sleep quality, autonomic bowel motility, mood).',
    points: [
      'Dopamine-supportive nutrition & amino acid timing',
      'Mitochondrial biogenesis stimulation for substantia nigra neurons',
      'Fully localized in English, தமிழ், తెలుగు, ಕನ್ನಡ, and हिन्दी'
    ],
    cardLabel: 'UPDRS Daily Log',
    cardBadge: 'Motor Stability: 92%',
    notes: [
      { title: 'Mitochondrial CoQ10 & Polyphenol Protocol', text: 'Tracked alongside levodopa timing to optimize cross-blood-brain-barrier absorption.' }
    ]
  },
  {
    id: 'diabetes',
    label: 'Diabetes & Abbott CGM',
    tag: 'Metabolic Health • Abbott CGM Sync',
    title: 'Type 2 Diabetes Lifestyle Support & Abbott FreeStyle Libre Sync',
    description: 'Continuous glucose monitoring is the cornerstone of metabolic repair. Upload your Abbott CSV or PDF sensor records directly into {app} to classify meal spikes into Safe, Moderate, or Avoid.',
    points: [
      'Time In Range (TIR 70-140 mg/dL) optimization',
      'Automated food matching to eliminate silent insulin-triggering meals',
      'Circadian eating windows that lower HbA1c sustainably'
    ],
    cardLabel: 'Abbott Sensor Telemetry',
    cardBadge: 'TIR: 94%',
    readings: [
      { label: 'Morning Fasting Average', value: '92 mg/dL' },
      { label: 'Postprandial Peak', value: '128 mg/dL (Safe)' },
      { label: 'Insulin Sensitivity Score', value: 'A+ High' }
    ]
  },
  {
    id: 'cardiac',
    label: 'Cardiac & Lipids',
    tag: 'Cardiovascular Longevity',
    title: 'ApoB, Lipid Panels & Arterial Flexibility',
    description: 'Go beyond standard cholesterol. Track ApoB particle counts, triglycerides-to-HDL ratios, resting heart rate, and heart rate variability (HRV) to protect endothelial integrity.',
    points: [
      'Atherosclerotic cardiovascular plaque risk reduction',
      'Zone 2 aerobic interval prescription for mitochondrial density'
    ],
    cardLabel: 'Cardiovascular Health',
    cardBadge: 'HRV: 68 ms',
    notes: [
      { title: 'Endothelial Nitric Oxide Protocol', text: 'Targeted nitrate-rich dietary plans to naturally dilate blood vessels.' }
    ]
  },
  {
    id: 'hypertension',
    label: 'Hypertension & BP',
    tag: 'Vascular Tone & Blood Pressure',
    title: 'Hypertension Control & Endothelial Restoration',
    description: 'Reduce arterial stiffness through vagus nerve stimulation, DASH sodium-potassium balance, and continuous stress management.',
    points: [
      'Daily Morning & Evening Blood Pressure logs with AI trend prediction',
      'Instant autonomic nervous system reset via coherent breathing'
    ],
    cardLabel: 'Target Range',
    cardBadge: '118/76 mmHg',
    notes: [
      { title: 'Potassium-to-Sodium Mineral Sync', text: 'Real-time feedback on mineral intake to prevent microvascular strain.' }
    ]
  },
  {
    id: 'pcod',
    label: 'PCOD / PCOS Balance',
    tag: 'Hormonal Metabolic Balance',
    title: 'PCOD / PCOS & Androgen Regulation',
    description: 'PCOD is rooted in underlying insulin resistance and chronic low-grade inflammation. Synchronize your ovarian cycle phases with circadian intermittent fasting.',
    points: [
      'Luteal vs Follicular phase nutrition planning',
      'Endocrine disruptor avoidance (BPA, phthalates, parabens)'
    ],
    cardLabel: 'Cycle Phase',
    cardBadge: 'Follicular (Day 9)',
    notes: [
      { title: 'Insulin-Sensitizing Inositol Protocol', text: 'Balances LH/FSH ratios and encourages spontaneous ovulation.' }
    ]
  },
  {
    id: 'longevity',
    label: 'Longevity & Autophagy',
    tag: 'Cellular Rejuvenation & Anti-Ageing',
    title: 'Mitochondrial Biogenesis & Autophagy Activation',
    description: 'Clean up senescent, malfunctioning cells through intermittent fasting-induced autophagy. Boost cellular NAD+ pools, protect telomeres, and optimize biological age markers.',
    points: [
      'Autophagy timer tracking cellular recycling thresholds',
      'Targeted sirtuin activators and heat shock protein logs'
    ],
    cardLabel: 'Autophagy Hours',
    cardBadge: '16h 45m Active',
    notes: [
      { title: 'Mitochondrial Turn-over Status', text: 'Deep cellular cleanout active; senescent cellular debris degraded into amino acids.' }
    ]
  }
];

export type LanguageCode = 'en' | 'ta' | 'te' | 'kn' | 'hi';

export const LANGUAGES: { code: LanguageCode; label: string; native: string; sample: string }[] = [
  { code: 'en', label: 'English', native: 'English', sample: '“Master your cellular health, track continuous glucose spikes, and balance damage vs repair every single day.”' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', sample: '“உங்கள் செல்லுலார் ஆரோக்கியத்தை மேம்படுத்தி, ரத்த சர்க்கரை அளவை துல்லியமாக கண்காணிக்கவும்.”' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', sample: '“మీ సెల్యులార్ ఆరోగ్యాన్ని బలోపేతం చేయండి, నిరంతర గ్లూకోజ్ స్థాయిలను ట్రాక్ చేయండి.”' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', sample: '“ನಿಮ್ಮ ಸೆಲ್ಯುಲಾರ್ ಆರೋಗ್ಯವನ್ನು ಸುಧಾರಿಸಿ ಮತ್ತು ನಿರಂತರ ಗ್ಲೂಕೋಸ್ ಮಟ್ಟವನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.”' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', sample: '“अपने सेलुलर स्वास्थ्य को बेहतर बनाएं, ग्लूकोज स्पाइक्स को ट्रैक करें और बीमारी को मात दें।”' }
];

export const PRODUCTS = [
  {
    category: 'Metabolic Hardware',
    name: 'Abbott FreeStyle Libre Sensors',
    text: '14-day continuous glucose monitoring patches with protective waterproof shields and sensor applicators.',
    note: '₹ Fast Dispatch',
    title: 'Opens shop catalog in the Mito Reboot mobile app'
  },
  {
    category: 'Cancer Care Specialty',
    name: 'Scalp Cooling Caps & Natural Wigs',
    text: 'Medical-grade scalp hypothermia caps to preserve follicles during chemotherapy, plus hypoallergenic natural wigs.',
    note: 'Oncology Approved',
    title: 'Opens scalp caps in the Mito Reboot mobile app'
  },
  {
    category: 'Kitchen Safety',
    name: 'Zero-PFAS Cast Iron Cookware',
    text: '100% heavy-metal-free, pre-seasoned natural cookware crafted for high-heat cooking without synthetic non-stick fumes.',
    note: 'Non-Toxic Living',
    title: 'Opens non-toxic cookware in the Mito Reboot mobile app'
  }
];

/** Captures of the current app UI with demo data (public/app/, 560x1229). */
export const SCREENS = [
  { title: 'Cellular Balance', file: '/app/cellular-balance.jpg', desc: 'Damage vs Repair Gauge' },
  { title: 'Cancer Care Mode', file: '/app/cancer-care.jpg', desc: 'Defense Shield & CGM' },
  { title: 'AI Food Scanner', file: '/app/food-scanner.jpg', desc: 'Instant Meal & Macro Scan' },
  { title: 'Book Appointment', file: '/app/book-appointment.jpg', desc: 'In-App Video Consultation' },
  { title: 'Health Store', file: '/app/health-store.jpg', desc: 'Curated Wellness Store' },
  { title: 'Secure Access', file: '/app/secure-access.jpg', desc: 'OTP & 5-Language Sign-In' }
];

/** The app's headline features, shown as close-ups of the real UI. */
export const TOP_FEATURES = [
  {
    title: 'Cellular Balance score',
    text: 'See how today’s damage and repair habits compare, and which way your body is leaning.',
    image: '/app/feature-cellular-balance.jpg',
    alt: 'Cellular Balance card comparing one damage habit with four repair habits'
  },
  {
    title: 'Know what each meal does',
    text: 'Compare your glucose before and after every logged meal, and spot the foods that cause a spike.',
    image: '/app/feature-meal-spikes.jpg',
    alt: 'Meal Spike Analyzer showing glucose before and after two meals'
  },
  {
    title: 'Ask a doctor for ₹100',
    text: 'Send one question with your reports and CGM data. A specialist reviews it and replies within 48 hours.',
    image: '/app/feature-ask-doctor.jpg',
    alt: 'Ask an expert screen with a question under review'
  }
];

export const GUIDE_TOPICS = [
  { title: 'FreeStyle Libre Sensor Setup', desc: 'Step-by-step sensor placement & LibreLinkUp sync' },
  { title: 'AI Food Scan & Spike Guides', desc: 'Meal portioning & post-meal glucose interpretation' },
  { title: 'Doctor & Stress Discussions', desc: 'Expert clinical talks on cortisol, sleep & cellular repair' },
  { title: '5 Regional Languages', desc: 'Watch seamlessly inside the mobile app' }
];

export const GUIDE_VIDEOS = [
  { title: 'CGM Sensor Application & Pairing', tag: 'Sensor Setup' },
  { title: 'Reading Meal & Cortisol Spikes', tag: 'Analytics' },
  { title: 'Clinical Stress & Cellular Repair', tag: 'Expert Talk' }
];
