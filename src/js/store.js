import { DEFAULT_ANALYSIS_OPTIONS } from './core/analysisOptions.js';
import { DEFAULT_HOME_OPTIONS } from './core/homeOptions.js';
import { DEFAULT_SHORT_CODES } from './core/shortCodes.js';
import { DEFAULT_CALENDAR_SOURCE } from './core/appointments.js';
import { EMPTY_GITHUB_STORE } from './core/githubStore.js';
import { createNewEditorState } from './core/model.js';

// Gemeinsamer, veränderlicher Anwendungszustand aller UI-Module.
// Die Kernmodule unter core/ greifen bewusst NICHT darauf zu.
export const store = {
  state: createNewEditorState(), // Aktuell im Editor bearbeitetes Training
  sessions: [],             // Alle aus IndexedDB geladenen Einträge
  customWeapons: [],        // In IndexedDB Meta gespeichert
  customOptics: [],         // Optiken (Ballistik), in IndexedDB Meta gespeichert
  customReticles: [],       // Eigene Absehen (Ballistik, core/ownReticles.js), in IndexedDB Meta gespeichert
  customCombos: [],         // Kombinationen (Ballistik: Waffe + Optik + Munition), in IndexedDB Meta gespeichert
  customAmmo: [],           // Munitions-Datensätze, in IndexedDB Meta gespeichert
  scoringProfiles: [],      // Wertungsmodi (Stammdaten)
  targets: [],              // Scheiben: Maße und Punktewertung (Stammdaten)
  targetCards: [],          // Scheibenkarten: Stand + Waffe + Kaliber + Distanz + Scheibe je Kürzel (Stammdaten)
  customRanges: [],         // Schießstände (Stammdaten)
  shooter: null,            // Schütze (Stammdaten, für den Trainingsnachweis)
  clubs: [],                // Vereine (Stammdaten)
  recordOptions: null,      // Trainingsnachweis: zuletzt gewählte Optionen
  homeOptions: DEFAULT_HOME_OPTIONS, // Einstellungen → Startseite: Zeilen je Block (nie verändern, immer ersetzen)
  analysisOptions: DEFAULT_ANALYSIS_OPTIONS, // Einstellungen → Analyse: Wertung der Innenzone (core/analysisOptions.js; nie verändern, immer ersetzen)
  shortCodes: DEFAULT_SHORT_CODES, // Stammdaten → Kürzel (core/shortCodes.js; nie verändern, immer ersetzen)
  appointmentsEnabled: false, // Einstellungen → Funktionen → Termine
  calendarSource: DEFAULT_CALENDAR_SOURCE, // Kalender-Link { url } (core/appointments.js)
  appointments: { url: '', events: [], fetchedAt: '', blocked: false, run: null, note: '' }, // geholte Termine, Zwischenspeicher dieses Geräts (Meta appointmentsCache)
  authorityLog: [],         // Nachweis: Behördenkontakte & Kontrollen (neueste zuerst)
  trash: [],                // Papierkorb: gelöschte Einträge [{ id, deletedAt, session }] (30 Tage)
  lastBackupAt: null,
  importUndo: null,         // Schnappschuss vor dem letzten Import (core/importUndo.js), gerätebezogen
  demoActive: false,        // Demo-Daten geladen (Meta demoData, gerätebezogen): Hinweis, Cloud-Abgleich gesperrt
  backupReminderEnabled: true, // Einstellungen: Backup-Erinnerung anzeigen (je Gerät, Meta backupReminderEnabled)
  changedSinceBackup: null, // Datensätze seit dem letzten Backup laut Änderungsprotokoll (null = noch nicht gezählt)
  githubStore: EMPTY_GITHUB_STORE, // GitHub-Ablage dieses Geräts (Meta githubStore, core/githubStore.js)
  cloudStep: 'config',      // Schritt der Cloud-Einrichtung (core/cloudSetup.js getCloudStep), für die Zeile „Verbindungen“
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
  masterPage: null,         // Stammdaten: geöffnete Liste (Schlüssel aus ui/masterNav.js) oder null = Übersicht
  activeView: 'home',       // 'home' | 'editor' | 'logbook' | 'entry' | 'master' | 'stats' | 'proof' | 'backup' | 'ballistics'
  entryBackView: 'logbook', // Ansicht: Ziel von „Zurück“ (Tagebuch, Startseite bzw. Analyse)
  viewEntryId: null,        // Ansicht: angezeigter Eintrag (schreibgeschützt)
  viewState: null,          // Ansicht: Eintrag im Editor-Format (unabhängig vom Entwurf)
  editReturnEntryId: null,  // Editor: aus der Ansicht dieses Eintrags geöffnet → Zurück & Speichern führen dorthin
  logbookFiltersOpen: false, // Tagebuch: Filter ausgeklappt?
  logbookLimit: 50,         // Tagebuch: Anzahl angezeigter Karten (seitenweise, siehe ui/logbook.js)
  activeTab: 'hits',        // 'hits' | 'setup'
  activeStage: null,        // IPSC: geöffnete Stage (Index) oder null = Liste
  activeRound: 0,
  activeShot: 0,
  statsWeapon: '',          // Analyse: gewählte Waffe + Kaliber (weaponKey aus core/disciplines.js, leer = alle); bis zum Neustart
  statsDetail: { key: null, span: 'recent', type: '' }, // Analyse: geöffnete Disziplin, Auswahl 'recent' | 'previous' | 'all', Art

  confirmCallback: null,
  confirmAltCallback: null,
  confirmCancelCallback: null,
  toastTimer: null,
};
