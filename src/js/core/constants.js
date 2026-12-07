// Konstanten, Waffen-Presets, Farbskalen und Wertungstabellen.
export const DB_NAME = 'SchiessTagebuchDB';
export const DB_VERSION = 1;
export const STORE_SESSIONS = 'sessions';
export const STORE_META = 'meta';

export const LEGACY_STORAGE_KEY = 'shooting_gen_v2';

export const DRAFT_STORAGE_KEY = 'shooting_logbook_draft_v1';

// Version des Datensatz-Formats eines Trainings (für spätere Migrationen)
export const SESSION_SCHEMA_VERSION = 2;

// Ablauf eines Trainings: Anzahl Runden (Serien) × Schuss je Runde, frei wählbar.
export const DEFAULT_ROUNDS_COUNT = 10;
export const DEFAULT_SHOTS_PER_ROUND = 5;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 20;
export const MIN_SHOTS_PER_ROUND = 1;
export const MAX_SHOTS_PER_ROUND = 20;

// Ringwertung: Werte 0 (Fehlschuss) bis Höchstwert, X zählt wie der Höchstwert.
export const DEFAULT_RING_MAX = 10;
export const MIN_RING_MAX = 1;
export const MAX_RING_MAX = 20;

// Schnellauswahl im Setup (Runden × Schuss)
export const FORMAT_PRESETS = [
  { rounds: 10, shots: 5 },
  { rounds: 6, shots: 10 },
  { rounds: 4, shots: 10 },
  { rounds: 6, shots: 5 },
  { rounds: 4, shots: 5 },
  { rounds: 4, shots: 3 },
  { rounds: 3, shots: 10 },
  { rounds: 1, shots: 10 }
];
export const RING_MAX_PRESETS = [10, 11, 5];

export const SESSION_TYPES = {
  training: { label: 'Training', canvasLabel: 'TRAINING' },
  competition: { label: 'Bewerb', canvasLabel: 'BEWERB' }
};

export const GERMAN_MONTHS = [
  'JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN',
  'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'
];

export const STANDARD_WEAPON_CATEGORIES = [
  {
    id: 'pistol',
    label: 'Pistole',
    icon: 'pistol',
    weapons: [
      'CZ SHADOW 2 - 9×19',
      'CZ SHADOW 2 OR - 9×19',
      'CZ SHADOW 2 - .22lr',
      'Glock 17 Gen 5 - 9×19',
      'CZ Shadow - 9×19',
      'CZ Shadow - .22lr'
    ]
  },
  {
    id: 'ar',
    label: 'AR-Gewehr',
    icon: 'ar',
    weapons: [
      'Schmeisser AR15 - .223',
      'Schmeisser AR15 - .22lr'
    ]
  },
  {
    id: 'precision',
    label: 'Präzisionsgewehr',
    icon: 'precision',
    weapons: [
      'Ruger Precision - .22lr',
      'Steyr Arms RMS - .308'
    ]
  }
];

export const ALL_STANDARD_PRESETS = STANDARD_WEAPON_CATEGORIES.flatMap(cat =>
  cat.weapons.map(name => ({ name, icon: cat.icon, category: cat.label }))
);

// Vorschläge für das Munitions-Formular (nur Eingabehilfe, keine Datensätze)
export const COMMON_CALIBERS = [
  '9×19', '.22lr', '.223 Rem', '5,56×45', '.308 Win', '7,62×51', '.45 ACP',
  '.38 Special', '.357 Magnum', '9×21', '6,5 Creedmoor', '.300 Win Mag', '7,62×39'
];

export const COMMON_BULLET_TYPES = [
  'FMJ', 'TMJ', 'JHP', 'HP', 'HPBT', 'RN', 'LRN', 'FP', 'SP', 'Wadcutter',
  'Sierra MatchKing', 'Match', 'Rifle Match', 'Standard'
];

export const RING_TILE_STYLES = {
  'X':  { top: '#F0CA52', bottom: '#BD8C1A', border: '#FFE58A', text: '#111111' },
  '10': { top: '#CFA02D', bottom: '#966D14', border: '#E4BA4E', text: '#111111' },
  '9':  { top: '#D97C29', bottom: '#9E4D10', border: '#EE9B48', text: '#111111' },
  '8':  { top: '#6A737D', bottom: '#4B525A', border: '#8A939E', text: '#F2F4F7' },
  '7':  { top: '#545C65', bottom: '#3B4148', border: '#6E7782', text: '#E3E7EC' },
  '6':  { top: '#464D55', bottom: '#32373E', border: '#5C646E', text: '#D4D9DF' },
  '5':  { top: '#3C4249', bottom: '#2A2F35', border: '#505760', text: '#C6CBD2' },
  '4':  { top: '#33383F', bottom: '#23272C', border: '#464C55', text: '#B7BDC5' },
  '3':  { top: '#2B3036', bottom: '#1D2126', border: '#3C424B', text: '#A7AEB7' },
  '2':  { top: '#24282E', bottom: '#181B1F', border: '#333941', text: '#979EA8' },
  '1':  { top: '#1E2126', bottom: '#13161A', border: '#2C3138', text: '#868D97' },
  '0':  { top: '#181B1F', bottom: '#0F1114', border: '#262B31', text: '#727983' }
};

export const IPSC_TILE_STYLES = {
  'A': { top: '#CFA02D', bottom: '#966D14', border: '#E4BA4E', text: '#111111' },
  'C': { top: '#D97C29', bottom: '#9E4D10', border: '#EE9B48', text: '#111111' },
  'D': { top: '#6A737D', bottom: '#4B525A', border: '#8A939E', text: '#F2F4F7' },
  'M': { top: '#181B1F', bottom: '#0F1114', border: '#282D34', text: '#7C838D' }
};

export const IPSC_POINTS = {
  minor: { A: 5, C: 3, D: 1, M: 0 },
  major: { A: 5, C: 4, D: 2, M: 0 }
};


export const IPSC_SORT_WEIGHT = {
  'A': 4, 'C': 3, 'D': 2, 'M': 1, '': 0
};
