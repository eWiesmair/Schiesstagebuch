import { createNewEditorState } from './core/model.js';

// Gemeinsamer, veränderlicher Anwendungszustand aller UI-Module.
// Die Kernmodule unter core/ greifen bewusst NICHT darauf zu.
export const store = {
  state: createNewEditorState(), // Aktuell im Editor bearbeitetes Training
  sessions: [],             // Alle aus IndexedDB geladenen Einträge
  customWeapons: [],        // In IndexedDB Meta gespeichert
  customOptics: [],         // Optiken (Ballistik), in IndexedDB Meta gespeichert
  customCombos: [],         // Kombinationen (Ballistik: Waffe + Optik + Munition), in IndexedDB Meta gespeichert
  customAmmo: [],           // Munitions-Datensätze, in IndexedDB Meta gespeichert
  scoringProfiles: [],      // Wertungsmodi (Stammdaten)
  targets: [],              // Scheiben: Maße und Punktewertung (Stammdaten)
  customRanges: [],         // Schießstände (Stammdaten)
  shooter: null,            // Schütze (Stammdaten, für den Trainingsnachweis)
  clubs: [],                // Vereine (Stammdaten)
  recordOptions: null,      // Trainingsnachweis: zuletzt gewählte Optionen
  authorityLog: [],         // Nachweis: Behördenkontakte & Kontrollen (neueste zuerst)
  trash: [],                // Papierkorb: gelöschte Einträge [{ id, deletedAt, session }] (30 Tage)
  weaponEditId: null,       // Stammdaten: bearbeitete Waffe (null = neu)
  opticEditId: null,        // Stammdaten: bearbeitete Optik (null = neu)
  comboEditId: null,        // Stammdaten: bearbeitete Kombination (null = neu)
  profileEditId: null,      // Stammdaten: bearbeiteter Wertungsmodus (null = neu)
  targetEditId: null,       // Stammdaten: bearbeitete Scheibe (null = neu)
  rangeEditId: null,        // Stammdaten: bearbeiteter Schießstand (null = neu)
  clubEditId: null,         // Stammdaten: bearbeiteter Verein (null = neu)
  ammoEditId: null,         // null = Formular für neuen Datensatz, sonst ID des bearbeiteten
  lastBackupAt: null,
  importUndo: null,         // Schnappschuss vor dem letzten Import (core/importUndo.js), gerätebezogen
  backupReminderEnabled: true, // Einstellungen: Backup-Erinnerung anzeigen (je Gerät, Meta backupReminderEnabled)
  changedSinceBackup: null, // Datensätze seit dem letzten Backup laut Änderungsprotokoll (null = noch nicht gezählt)
  cloudActive: false,       // Cloud-Abgleich auf diesem Gerät eingerichtet (Konfiguration + Schlüssel)? Bestimmt die Backup-Erinnerung
  isDirty: false,           // Ungespeicherte Änderungen im Editor?
  storagePersisted: null,   // true = Browser löscht die Daten nicht von selbst
  mantisEnabled: false,     // Einstellungen → Funktionen: MantisX-Daten bei Training/DryFire erfassbar
  ballisticsEnabled: false, // Einstellungen → Funktionen: Ballistik (Optiken, Lauf- und Geschossdaten)
  laserEnabled: false,      // Einstellungen → Funktionen: Laser Academy (CSV-Import der Laser-Sessions)
  mantisDeletedIds: [],     // MantisX-IDs gelöschter Einträge (Meta mantisDeletedIds; Cloud-Abgleich + JSON-Backup)
  buildInfo: { version: '', commit: '', date: '', pr: '' }, // Version und Stand dieser App (aus <meta name="app-build">)
  update: { status: 'idle', remote: null, checkedAt: 0 },   // Update-Prüfung: idle | checking | current | update | ahead | error
  updateDismissedVersion: null, // Update-Hinweis für diese Version mit „Später“ ausgeblendet (bis zum nächsten Start)

  settingsPage: null,       // Einstellungen: geöffnete Unterseite (Schlüssel aus ui/settingsNav.js) oder null = Übersicht
  activeView: 'home',       // 'home' | 'editor' | 'logbook' | 'entry' | 'master' | 'stats' | 'proof' | 'backup' | 'ballistics'
  entryBackView: 'logbook', // Ansicht: Ziel von „Zurück“ (Tagebuch bzw. Startseite)
  viewEntryId: null,        // Ansicht: angezeigter Eintrag (schreibgeschützt)
  viewState: null,          // Ansicht: Eintrag im Editor-Format (unabhängig vom Entwurf)
  editReturnEntryId: null,  // Editor: aus der Ansicht dieses Eintrags geöffnet → Zurück & Speichern führen dorthin
  logbookFiltersOpen: false, // Tagebuch: Filter ausgeklappt?
  logbookLimit: 50,         // Tagebuch: Anzahl angezeigter Karten (seitenweise, siehe ui/logbook.js)
  activeTab: 'hits',        // 'hits' | 'setup'
  activeRound: 0,
  activeShot: 0,
  chartMetric: 'percent',   // 'percent' | 'total' | 'avgShot'

  confirmCallback: null,
  confirmCancelCallback: null,
  toastTimer: null,
};
