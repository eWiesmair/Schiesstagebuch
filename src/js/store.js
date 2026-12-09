import { createNewEditorState } from './core/model.js';

// Gemeinsamer, veränderlicher Anwendungszustand aller UI-Module.
// Die Kernmodule unter core/ greifen bewusst NICHT darauf zu.
export const store = {
  state: createNewEditorState(), // Aktuell im Editor bearbeitetes Training
  sessions: [],             // Alle aus IndexedDB geladenen Einträge
  customWeapons: [],        // In IndexedDB Meta gespeichert
  customAmmo: [],           // Munitions-Datensätze, in IndexedDB Meta gespeichert
  scoringProfiles: [],      // Wertungsmodi (Stammdaten)
  customRanges: [],         // Schießstände (Stammdaten)
  shooter: null,            // Schütze (Stammdaten, für den Trainingsnachweis)
  clubs: [],                // Vereine (Stammdaten)
  recordOptions: null,      // Trainingsnachweis: zuletzt gewählte Optionen
  authorityLog: [],         // Nachweis: Behördenkontakte & Kontrollen (neueste zuerst)
  trash: [],                // Papierkorb: gelöschte Einträge [{ id, deletedAt, session }] (30 Tage)
  weaponEditId: null,       // Stammdaten: bearbeitete Waffe (null = neu)
  profileEditId: null,      // Stammdaten: bearbeiteter Wertungsmodus (null = neu)
  rangeEditId: null,        // Stammdaten: bearbeiteter Schießstand (null = neu)
  clubEditId: null,         // Stammdaten: bearbeiteter Verein (null = neu)
  ammoEditId: null,         // null = Formular für neuen Datensatz, sonst ID des bearbeiteten
  lastBackupAt: null,
  isDirty: false,           // Ungespeicherte Änderungen im Editor?
  backupFileHandle: null,   // Verknüpfte Datei für Direkt-Synchronisierung (in IndexedDB gemerkt)
  backupFilePermission: null, // 'granted' | 'prompt' | 'denied' – Schreibzugriff auf die Datei
  backupFileSync: null,     // { at, error } letzter Schreibversuch in die Datei
  storagePersisted: null,   // true = Browser löscht die Daten nicht von selbst
  afterSaveOffer: true,     // Nach dem Speichern Backup & Grafik anbieten
  reminderDismissed: false, // Backup-Erinnerung bis zum nächsten Start ausgeblendet
  buildInfo: { version: '', commit: '', date: '', pr: '' }, // Version und Stand dieser App (aus <meta name="app-build">)
  update: { status: 'idle', remote: null, checkedAt: 0 },   // Update-Prüfung: idle | checking | current | update | ahead | error
  updateDismissedVersion: null, // Update-Hinweis für diese Version mit „Später“ ausgeblendet (bis zum nächsten Start)

  activeView: 'home',       // 'home' | 'editor' | 'logbook' | 'entry' | 'master' | 'stats' | 'proof' | 'backup'
  viewEntryId: null,        // Ansicht: angezeigter Eintrag (schreibgeschützt)
  viewState: null,          // Ansicht: Eintrag im Editor-Format (unabhängig vom Entwurf)
  editReturnEntryId: null,  // Editor: aus der Ansicht dieses Eintrags geöffnet → Zurück & Speichern führen dorthin
  logbookFiltersOpen: false, // Tagebuch: Filter ausgeklappt?
  activeTab: 'hits',        // 'hits' | 'setup'
  activeRound: 0,
  activeShot: 0,
  chartMetric: 'percent',   // 'percent' | 'total' | 'avgShot'

  confirmCallback: null,
  confirmCancelCallback: null,
  toastTimer: null,
};
