// Konstanten, Waffen-Presets, Farbskalen und Wertungstabellen.
export const DB_NAME = 'SchiessTagebuchDB';
// Version 2: Änderungsprotokoll und Papierkorb in eigenen Stores (eine Zeile je Datensatz), vorher je ein Meta-Wert
export const DB_VERSION = 3; // 2: Änderungsprotokoll und Papierkorb als eigene Speicher · 3: Scheibe nur Maße (core/scoringSplit.js) – ältere App-Versionen läsen sie falsch und dürfen nicht mehr schreiben
export const STORE_SESSIONS = 'sessions';
export const STORE_META = 'meta';
export const STORE_JOURNAL = 'journal'; // { k: "kind:id", u, h, r, d?, y? } – Kopf (version, deviceId, seq) in meta
export const STORE_TRASH = 'trash';     // { id, deletedAt, session }

// Schnappschuss vor dem letzten Import (core/importUndo.js): gerätebezogen, nicht abgeglichen, nicht im Backup
export const IMPORT_UNDO_META_KEY = 'importUndo';
// Was die Umstellung „Scheibe und Wertung trennen“ geändert hat (core/scoringSplit.js), bis die Übersicht bestätigt ist – gerätebezogen
export const SCORING_REPORT_META_KEY = 'scoringReport';
// Demo-Daten geladen (core/demo.js): { loadedAt } – gerätebezogen, sperrt den Cloud-Abgleich
export const DEMO_META_KEY = 'demoData';
export const DRAFT_STORAGE_KEY = 'schiesstagebuch_draft_v3';

// Version des Datensatz-Formats eines Trainings (für spätere Migrationen)
export const SESSION_SCHEMA_VERSION = 24; // 5: Trefferbild (shotPlots, plotCaliberMm) · 6: Ballistik-Stammdaten (Optiken, Laufdaten, Munition-Ballistik) · 7: Messpunkte und Abgleich an der Kombination · 8: Wartung an der Waffe · 9: Kürzel, fünfteilige Scheibenkarten (ältere Versionen kürzen sie auf 12 Zeichen) · 10: Scheibe nur Maße, Punkte im Wertungsmodus (core/scoringSplit.js) · 11: Scheibenkarten für IPSC ohne Distanz (ältere Versionen verwerfen sie) · 12: Gefühl (feeling, core/feeling.js) · 13: bis 30 Schuss je Runde (ältere Versionen schneiden ab dem 21. ab) · 14: IPSC mit Stages (stages, core/stages.js) und Match-Prozent (ältere Versionen zeigten nur einen leeren Ablauf) · 15: Dauer des IPSC-Eintrags (duration, core/stages.js) · 16: Anschlag bei Langwaffen (position, core/position.js) · 17: Verknüpfung mit dem Termin (appointment, core/appointmentLink.js) · 18: Auflage vorne/hinten und bewegtes Ziel bei Langwaffen, zwei weitere Körperhaltungen (core/position.js) · 19: Schießhand je IPSC-Stage (hand, core/stages.js) · 20: Absehen als Stammdaten (customReticles, core/ownReticles.js; ältere Versionen verwerfen den Verweis der Optik) · 21: GEE an der Kombination (zeroGee, geeCheckM) und GEE laut Hersteller an der Munition (ballistics.geeM; ältere Versionen verwerfen beides) · 22: Anschlag an der Scheibenkarte (position, supportFront, supportRear, movingTarget) und Zusätze im Kürzel (/KH=LI, core/keyExtras.js; ältere Versionen verwerfen den Anschlag und entfernen / und = aus dem Kürzel) · 23: Rasterscheibe (kind „grid“, core/targets.js; ältere Versionen übernehmen sie aus der Cloud nicht, aus Backup oder Datei als Ringscheibe mit Standardmaßen) · 24: Wertungsart „Streuung“ (group) mit Rasterscheibe (core/spread.js; ältere Versionen übernehmen solche Einträge und Wertungsmodi aus der Cloud nicht, aus Backup oder Datei als Ringwertung)

// Ablauf eines Trainings: Anzahl Runden (Serien) × Schuss je Runde, frei wählbar.
export const DEFAULT_ROUNDS_COUNT = 10;
export const DEFAULT_SHOTS_PER_ROUND = 5;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 20;
export const MIN_SHOTS_PER_ROUND = 1;
export const MAX_SHOTS_PER_ROUND = 30;
// Höchstens so viele Schüsse je Zeile, in der Eingabe und im Ergebnisbild
export const MAX_SHOTS_PER_LINE = 10;

// IPSC: Papierziele (je 1–3 Treffer, A/C/D/M) und Stahlziele (je 1 Treffer: S = fällt, M = Fehler).
export const DEFAULT_IPSC_PAPER_TARGETS = 10; // nur sehr alte Einträge ohne Angabe; neue Stages starten ohne Ziele
export const DEFAULT_IPSC_HITS_PER_PAPER = 2;
export const MAX_IPSC_PAPER_TARGETS = 30;
export const MAX_IPSC_STEEL_TARGETS = 20;
export const MAX_IPSC_HITS_PER_PAPER = 3;
// IPSC-Strafen: je Fehler (M), No-Shoot-Treffer und Verfahrensfehler 10 Punkte Abzug
export const IPSC_PENALTY_POINTS = 10;
// Papierziel-Treffer, der nicht gewertet wird (z. B. nur 1 Treffer gefordert): kein Schuss, kein Fehler
export const IPSC_NOT_SCORED = 'N/A';
export const MAX_IPSC_TIME = 999.99;
export const MAX_IPSC_PENALTY_COUNT = 99;
// IPSC: Stages (Bewerb) bzw. Durchgänge (Training) je Eintrag
export const MAX_STAGES = 30;
export const STAGE_NAME_MAX = 40;
export const MAX_DURATION = 1440; // Dauer eines IPSC-Eintrags in Minuten (ein Tag)

// Wertungsarten: Ringe/Punkte, IPSC (Papier + Stahl), Fallscheiben (Treffer / Fehler), Streuung (Streukreis auf der Rasterscheibe, keine Punkte)
export const SCORING_MODES = ['rings', 'ipsc', 'plates', 'group'];

// Ringwertung: Werte 0 (Fehlschuss) bis Höchstwert, X zählt wie der Höchstwert.
export const DEFAULT_RING_MAX = 10;
export const MIN_RING_MAX = 1;
export const MAX_RING_MAX = 20;

/**
 * Arten eines Eintrags (Reihenfolge = Filter/Listen; im Setup siehe SESSION_TYPE_PICKER_ORDER):
 * - shooting: mit Treffern, Ablauf und Munition (sonst nur Eckdaten)
 * - live: mit Munition und Distanz – auch wenn kein Ablauf festgelegt ist (Training/Bewerb ohne Ablauf:
 *   keine Treffer, Schusszahl von Hand; siehe getSessionTypeConfig)
 * - counted: zählt als Termin (Nachweis, Startseite); die Siegerehrung nicht – sie gehört zu
 *   einem Cup, dessen Runden schon als Bewerbe erfasst sind
 * - weapon: Waffe wählbar; named: Name/Titel und Notiz (notesTitle); placement: Platz/Teilnehmer; result: Gesamtergebnis von Hand
 * - shotCount: Schusszahl von Hand (ohne Treffererfassung)
 * - sensor: Sensor-Daten eines Trainingsgeräts (MantisX: Durchgänge von Hand) – bei DryFire die Wertung,
 *   beim Training (scharf) zusätzlich zu den Treffern; im Setup nur, wenn MantisX in den Einstellungen
 *   freigeschaltet ist (oder der Eintrag schon Daten hat)
 * - feeling: Gefühl beim Schießen (1–5, core/feeling.js)
 * - position: Körperhaltung, Auflage und bewegtes Ziel bei Langwaffen (core/position.js)
 */
// distance: Feld „Distanz“ (Training, Bewerb, Siegerehrung; nicht bei IPSC)
export const SESSION_TYPES = {
  training: {
    label: 'Training', canvasLabel: 'TRAINING',
    shooting: true, live: true, distance: true, counted: true, weapon: true, named: false, placement: false, result: false, sensor: true, feeling: true, position: true
  },
  competition: {
    label: 'Bewerb', canvasLabel: 'BEWERB',
    shooting: true, live: true, distance: true, counted: true, weapon: true, named: true, placement: true, result: false, feeling: true, position: true,
    nameLabel: 'Name des Bewerbs', namePlaceholder: 'z. B. Vereinsmeisterschaft KK liegend',
    notesTitle: 'Bewerbsbericht', notesPlaceholder: 'Ablauf, Wetter, Nervosität, Probleme, Erkenntnisse …'
  },
  dryfire: {
    label: 'DryFire', canvasLabel: 'DRYFIRE',
    shooting: false, live: false, counted: true, weapon: true, named: true, placement: false, result: false, sensor: true, feeling: true, position: true,
    nameLabel: 'Übung / Programm', namePlaceholder: 'z. B. Ziehen & erster Schuss, Magazinwechsel',
    notesTitle: 'Notiz', notesPlaceholder: 'Übungen, Dauer, Beobachtungen …'
  },
  course: {
    label: 'Weiterbildung', canvasLabel: 'WEITERBILDUNG',
    shooting: false, live: false, counted: true, weapon: true, named: true, placement: false, result: false, shotCount: true,
    nameLabel: 'Titel der Weiterbildung', namePlaceholder: 'z. B. Kampfrichterkurs, Erste Hilfe',
    notesTitle: 'Notiz', notesPlaceholder: 'Veranstalter, Vortragende, Inhalte, Dauer …'
  },
  ceremony: {
    label: 'Siegerehrung', canvasLabel: 'SIEGEREHRUNG',
    shooting: false, live: false, distance: true, counted: false, weapon: true, named: true, placement: true, result: true, shotCount: true,
    nameLabel: 'Name des Cups / der Wertung', namePlaceholder: 'z. B. Landescup KK 2026 – Gesamtwertung',
    notesTitle: 'Notiz', notesPlaceholder: 'Runden, Wertungsmodus, Preise …'
  }
};
export const SESSION_TYPE_IDS = Object.keys(SESSION_TYPES);
// Reihenfolge der Auswahl im Setup (3 Spalten, spaltenweise: Training/DryFire, Bewerb/Siegerehrung, Weiterbildung)
export const SESSION_TYPE_PICKER_ORDER = ['training', 'dryfire', 'competition', 'ceremony', 'course'];

// Gesamtergebnis der Siegerehrung (Punkte bzw. Hit Factor), von Hand eingetragen
export const MAX_AWARD_RESULT = 99999;
// Schusszahl von Hand (Weiterbildung)
export const MAX_SHOT_COUNT = 99999;

// Sensor-Daten (Ø Score 0–100 und Zeit je Durchgang, von Hand aus der App übernommen)
export const SENSORS = { mantisx: 'MantisX' };
// Bedeutung der Zeit eines Durchgangs (je nach Übung der App)
export const SENSOR_TIME_KINDS = { duration: 'Dauer', draw: 'Ziehzeit', split: 'Split' };
export const MAX_SENSOR_RUNS = 30;
// Gemerkte IDs entfernter MantisX-Durchgänge je Eintrag (werden nicht erneut importiert)
export const MAX_MANTIS_SKIPPED = 300;
// … und aus gelöschten Einträgen (Meta mantisDeletedIds, synchronisiert als Datensatz „mantis:deleted“)
export const MAX_MANTIS_DELETED = 5000;
export const MAX_SENSOR_RUN_SHOTS = 9999;
export const MAX_SENSOR_TIME = 99999;
// Fehlerbilder der MantisX-App (Spalte „Problem“ im Schuss-Export) mit deutscher Bezeichnung;
// unbekannte Codes erscheinen wie geliefert
export const SENSOR_PROBLEM_LABELS = {
  'GREAT SHOT': 'Guter Schuss',
  'BREAKING WRIST UP': 'Handgelenk kippt hoch',
  'BREAKING WRIST DOWN': 'Handgelenk kippt ab',
  'PUSHING FORWARD': 'Nach vorn drücken',
  PUSHING: 'Drücken',
  HEELING: 'Handballen drückt',
  'TOO LITTLE TRIGGER FINGER': 'Zu wenig Abzugsfinger',
  'TOO MUCH TRIGGER FINGER': 'Zu viel Abzugsfinger',
  'SLAPPING TRIGGER': 'Abzug geschlagen',
  'TIGHTENING GRIP': 'Griff verkrampft',
  'TIGHTENING FINGERS': 'Finger verkrampft'
};
export const SENSOR_GOOD_PROBLEM = 'GREAT SHOT';
export const MAX_SENSOR_PROBLEMS = 20;
// Vorschläge für den Namen eines Durchgangs (dazu alle bisher eingetragenen)
export const SENSOR_DRILL_SUGGESTIONS = [
  'Open Training', 'Holster-Ziehen-Analyse', 'Nur Schießhand', 'Nur schwache Hand', 'Magazinwechsel', 'Zielwechsel'
];

export const GERMAN_MONTHS = [
  'JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN',
  'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'
];

// Vorschläge für das Munitions-Formular (nur Eingabehilfe, keine Datensätze)
export const COMMON_CALIBERS = [
  '9×19', '.22lr', '.223 Rem', '5,56×45', '.308 Win', '7,62×51', '.45 ACP',
  '.38 Special', '.357 Magnum', '9×21', '6,5 Creedmoor', '.300 Win Mag', '7,62×39'
];

export const COMMON_BULLET_TYPES = [
  'FMJ', 'FMJ-BT', 'TMJ', 'JHP', 'HP', 'HPBT', 'RN', 'LRN', 'CPRN', 'Solid', 'Solid Point', 'FP', 'SP',
  'Wadcutter', 'Sierra MatchKing'
];

export const COMMON_AMMO_MANUFACTURERS = [
  'S&B', 'Geco', 'RWS', 'SK', 'Lapua', 'Eley', 'CCI', 'Federal', 'PMC', 'Aguila', 'Fiocchi',
  'Magtech', 'Hornady', 'Norma', 'Winchester', 'Remington', 'Sellier & Bellot', 'Prvi Partizan'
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
  'S': { top: '#D7DCE3', bottom: '#8E96A2', border: '#F1F3F6', text: '#111111' }, // Stahl gefallen
  'N/A': { top: '#262B33', bottom: '#1C2026', border: '#4A515C', text: '#9AA1AB' }, // nicht gewertet
  'C': { top: '#D97C29', bottom: '#9E4D10', border: '#EE9B48', text: '#111111' },
  'D': { top: '#6A737D', bottom: '#4B525A', border: '#8A939E', text: '#F2F4F7' },
  'M': { top: '#181B1F', bottom: '#0F1114', border: '#282D34', text: '#7C838D' }
};

// Fallscheiben: je Scheibe ein Feld – S = getroffen (fällt, 1 Treffer), M = Fehler (0), wie IPSC-Stahlziele ohne Strafe
export const PLATE_HIT = 'S';
export const PLATE_MISS = 'M';
export const PLATE_POINTS = { [PLATE_HIT]: 1, [PLATE_MISS]: 0 };

// Streuung: je Schuss ein Feld – T = Treffer (immer mit Lage auf der Scheibe), 0 = Fehlschuss (kein Loch auf der Scheibe)
export const GROUP_HIT = 'T';
export const GROUP_MISS = '0';
export const GROUP_TILE_STYLES = {
  [GROUP_HIT]: { top: '#38BDF8', bottom: '#0E7FB3', border: '#7DD3FC', text: '#06202E' },
  [GROUP_MISS]: { top: '#7F1D1D', bottom: '#571313', border: '#B45353', text: '#FECACA' }
};

export const IPSC_POINTS = {
  minor: { A: 5, C: 3, D: 1, M: 0, S: 5 },
  major: { A: 5, C: 4, D: 2, M: 0, S: 5 }
};


export const IPSC_SORT_WEIGHT = {
  'A': 4, 'S': 4, 'C': 3, 'D': 2, 'M': 1, 'N/A': 0.5, '': 0
};
