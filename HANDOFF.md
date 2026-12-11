# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/nice-einstein-upskkd` (PR „Bereinigung: einheitliche Karten“, Basis main nach #132) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Einstellungen → Bereinigung neu gestaltet**, einheitlich mit Funktionen/Sicherung. Nur Oberfläche, keine Datenstruktur geändert (DB/Backup/Sync/Doku-Konsistenz unberührt).
  - Drei gleich aufgebaute Karten (`rounded-xl bg-tactical-950 border p-3`): Titel + Kurzbeschreibung + breiter Knopf mit Symbol (Handy volle Breite, ab `sm` automatische Breite).
  - Einheitlicher Gefahren-Knopfstil (rot umrandet, `bg-red-500/10`) für `#btnEmptyTrash`, `#btnWipeDatabase`, `#btnCloudReupload` (vorher: zwei kleine rechtsbündige + ein voller roter Knopf).
  - Papierkorb: Anzahl-Pille `#trashCount` im Kartenkopf (`ui/trash.js: renderTrashSection`, mit `aria-label`); Leer-Zustand als gestrichelter Kasten mit Symbol; Einträge `bg-tactical-900` (Kontrast in der Karte).
  - „Cloud-Daten löschen und neu hochladen“: kein `<details>`-Aufklapper mehr (Rückfrage-Dialog `startCloudReupload` schützt weiterhin); Wartet/Fehler (`#cleanupCloudBusy/#cleanupCloudError`) in der Karte.
- **Aus #132:** Einstellungen als Übersicht (Hub `#settingsHub`) + Unterseiten (`ui/settingsNav.js`, `SETTINGS_PAGES`: `features`, `data`, `cloud`, `cleanup`, `about`, `info-mantis`, `info-ki`); Verlauf `backup:<seite>`; Pillen spiegeln `setSectionSummary`; Statussymbol/Geräte-Link öffnen `backup:cloud`.
- **Aus #131:** Konsistenz-Test erweitert (`tests/dataConsistency.test.js`). **Aus #129/#130:** Cloud-Statussymbol im Kopf; Backup-Erinnerung getrennt vom Cloud-Abgleich. **Aus #127/#128:** Sync-Passwort ändern, Cloud neu aufbauen, Gerät per Link/QR verbinden.
- Verifiziert lokal: Lint, Build, 523 Unit-Tests, 154 E2E (desktop + pixel7), `npm run test:firebase` (14 Regel-Tests + 11 Firebase-E2E). Bereinigung per Screenshot geprüft (Pixel 7 und 1280 px, leer und mit Einträgen).

## Relevante Dateien
- `src/views/backup.html`: Abschnitt `#backupCleanup` (Karten `#backupTrash`, `#backupReset`, `#cleanupCloud`); IDs der Knöpfe/Listen unverändert.
- `src/js/ui/trash.js`: `renderTrashSection` setzt `#trashCount`; Zeilen-Hintergrund `bg-tactical-900`.
- `e2e-firebase/cloud.spec.js`: Neuaufbau-Test klickt kein `summary` mehr, prüft nur den Kartentitel.
- Übrige Einstellungen: `src/js/ui/settingsNav.js`, `ui/editor.js` (`switchView`), `ui/events.js`, `ui/collapsible.js`, `ui/cloud.js`, `ui/cloudSync.js`.

## Entscheidungen & verworfene Ansätze
- Kartenstil der Bereinigung = Funktionen/Sicherung (Titel `text-sm font-semibold`, Text `text-[11px] text-slate-400`, breite Knöpfe mit Symbol) statt Überschriften mit Trennlinien.
- Alle drei Aktionen gleich gewichteter roter Umriss-Knopf (kein voller roter Knopf), Schutz über Bestätigungsdialoge statt Aufklapper.
- Kartentitel „Cloud-Daten löschen und neu hochladen“ bleibt (so in README/docs benannt); „Cloud-Daten neu aufbauen“ verworfen, um Doku nicht zu ändern.
- Aus #132: Variante A (Hub + Unterseiten); Daten-Gruppe D1 (Sicherung · Cloud & Datenbank · Bereinigung); verworfen D2/D3, Tabs, lange Seite. Abschnitts-IDs und Aufklapp-Logik bleiben.
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Papierkorb-Zeile am Handy: „Wiederherstellen“/× rutschen bei langen Titeln in eine zweite Zeile (unverändert, funktional ok).
- Desktop: gleiche Hub-/Unterseiten-Navigation wie am Handy (keine Liste-links/Detail-rechts-Ansicht).
- Cloud-Seite zeigt Cloud-Abschnitt vor Datenbanken (kein Statuskopf mit Gerät/Cloud-Kacheln wie im Mockup).
- Gemini: neuer Menüpfad für „Skill“ nicht verifiziert (Doku nennt ihn bewusst nicht).
- Verschieben: kein „Rückgängig“; Backup-Import ändert gesetzte Einstellung nicht (bewusst).
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- Unverändert offen: Geräte-Link/QR auf echtem Handy ungeprüft; Cloud neu aufbauen nur im Emulator geprüft; zu große Datensätze (≥ 700.000 Zeichen) nur lokal; Papierkorb ohne „Rückgängig“; 320-px-Displays; Konsistenz-Test prüft nicht: Export (PNG/Trainingsnachweis), MantisX-Import-Felder.

## Nächster Schritt
- Nutzer: App aktualisieren, Einstellungen → Bereinigung am Handy ansehen (leer, mit Einträgen, mit eingerichteter Cloud), Rückmeldung zu Optik/Texten.
- Danach optional: übrige Unterseiten (Cloud & Datenbank, Über die App) auf denselben Kartenstil prüfen; Cloud-Seite mit Statuskopf; Desktop-Ansicht (Liste links, Seite rechts).
