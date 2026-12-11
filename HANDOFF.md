# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/gracious-knuth-7cnqt2` (PR „Einstellungen: Übersicht mit Unterseiten“, Basis main nach #130) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Einstellungen als Übersicht (Hub) + Unterseiten** statt sechs Aufklapp-Karten. Nur Oberfläche, keine Datenstruktur geändert (DB/Backup/Sync/Doku-Konsistenz unberührt).
  - Übersicht `#settingsHub`: Zeilen `#settingsRow-<seite>` mit Kurztext und Status-Pille; Gruppen **App** (Funktionen) · **Daten & Sicherung** (Sicherung, Cloud & Datenbank, Bereinigung) · **Über** (Über die App).
  - Pille = Spiegel von `setSectionSummary` (`[data-hub-summary="<Abschnitt>"]`, `ui/collapsible.js`), z. B. „Backup fällig“, „Verbunden“, „Nur über die Webseite“, „Papierkorb: N“.
  - Unterseite: Kopf `#settingsPageHeader` (Zurück `#btnSettingsBack`, Titel `#settingsPageTitle`); Seiten (`ui/settingsNav.js`, `SETTINGS_PAGES`): `features`, `data` (Sicherung: JSON-Backup, Import, Stammdaten teilen), `cloud` (= Abschnitte `backupCloud` + `backupDb`: Cloud-Abgleich und Datenbanken Lokal/Cloud), `cleanup`, `about`, Info-Seiten `info-mantis`, `info-ki`.
  - Verlauf: Unterseite = eigener Eintrag `backup:<seite>` (`switchView('backup:cloud')`, `parseViewName`); Android-/Browser-Zurück: Unterseite → Übersicht → Start. Info-Seiten: Zurück → `backup:features`.
  - Erklärtexte (MantisX, MantisX-Import, KI-Auswertung) hinter ⓘ (`data-settings-page="info-…"`) auf eigenen Info-Seiten; Funktionen-Seite nur Schalter/Werkzeuge.
  - **Bereinigung** enthält jetzt auch „Cloud-Daten löschen und neu hochladen“ (`#cleanupCloud`, nur bei Cloud-Schritt `ready`; Wartet/Fehler gespiegelt in `#cleanupCloudBusy/#cleanupCloudError`, `ui/cloud.js`).
  - Einzelseiten blenden den Aufklapp-Kopf aus; Seiten mit mehreren Abschnitten (`cloud`) zeigen Karten mit Kopf/Kurzinfo; Unterbereiche sind beim Öffnen aufgeklappt.
  - Gemini-Texte: „Gem“ → „Skill“ (Info-Seite, Toast, README, docs/Scheibenfoto-KI.md; alter Menüpfad „Gems → Neuer Gem“ entfernt).
- Statussymbol-Klick (`#syncBadge`) und Geräte-Link öffnen `backup:cloud`.
- **Aus #131:** Konsistenz-Test erweitert (`tests/dataConsistency.test.js`, +6: IndexedDB-Stores, `localStorage`-Schlüssel, Teilen, Papierkorb, Feld-Rundreise, Kennzahlen; nur Test/Doku).
- **Aus #129/#130 (main):** Status-Symbol im App-Kopf für den Cloud-Abgleich; Backup-Erinnerung getrennt vom Cloud-Abgleich (alle Daten zählen, mit Cloud nur monatlich, abschaltbar `#toggleBackupReminder`).
- **Aus #128:** Weiteres Gerät per Link/QR verbinden. **Aus #127:** Sync-Passwort ändern, Cloud-Daten löschen und neu hochladen. Frühere: Durchgang verschieben, MantisX-Import/Löschliste, Einstellungen im Sync/Backup, Konsistenz-Test `tests/dataConsistency.test.js`.
- Verifiziert lokal: Lint, Build, 523 Unit-Tests, 154 E2E (desktop + pixel7), `npm run test:firebase` (14 Regel-Tests + 11 Firebase-E2E). Hub/Unterseiten per Screenshot (390 px) geprüft; Desktop-Breite nicht visuell geprüft.

## Relevante Dateien
- `src/js/ui/settingsNav.js` (neu): `SETTINGS_PAGES`, `parseViewName`, `settingsBackTarget`, `applySettingsPage`.
- `src/views/backup.html`: Hub, Seitenkopf, Info-Abschnitte `#settingsInfoMantis/#settingsInfoKi`, `#cleanupCloud`; Abschnitt-IDs unverändert (`backupFeatures`, `backupData`, `backupCloud`, `backupDb`, `backupCleanup`, `aboutCard`).
- `src/js/ui/editor.js` (`switchView` mit `backup:<seite>`), `ui/events.js` (Klicks `[data-settings-page]`, Zurück), `ui/collapsible.js` (Pille spiegeln), `ui/cloud.js`, `ui/cloudSync.js`, `ui/deviceLink.js`, `store.js` (`settingsPage`).
- Tests: `e2e/helpers.js` (`openSettingsPage(page, key)`), `e2e/backup.spec.js` (Hub/Unterseiten/Info/Browser-Zurück), übrige E2E-Specs und `e2e-firebase/cloud.spec.js` (`gotoSettingsPage`, `clickSync`) auf Unterseiten umgestellt.
- Doku: README (Aufbau, „Sicherung“, „Cloud & Datenbank“), docs/Firebase-Einrichtung, docs/Speicherkonzept, docs/Scheibenfoto-KI.

## Entscheidungen & verworfene Ansätze
- Variante A (Hub + Unterseiten) statt Tabs (B) oder einer langen Seite (C): ruhig, bereichsweise umstellbar. Konzept-Mockups: Artefakt „Einstellungen – Konzept & Varianten“.
- Daten-Gruppe nach Aufgabe (D1): Sicherung · Cloud & Datenbank (eine Seite) · Bereinigung. Stammdaten teilen bleibt unter Sicherung. Keine Backup-Karte „Jetzt sichern“ oben (bewusst nicht). Ohne Cloud: Pille „Nicht eingerichtet“/„Nur über die Webseite“, Seite zeigt die Einrichtungsschritte.
- Verworfen: D2 (Status-Dashboard, eine Ebene mehr), D3 (nach Ort, trennt Datenbank und Cloud).
- Abschnitts-/Element-IDs und Aufklapp-Logik blieben (Tests/Logik weiterverwendet); Seite blendet nur Kopf aus und öffnet Körper. Zurück-Verlauf als Pseudo-Ansicht `backup:<seite>` im bestehenden Stapel statt eigenem Mechanismus.
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Desktop: gleiche Hub-/Unterseiten-Navigation wie am Handy (keine Liste-links/Detail-rechts-Ansicht); Breite 1280 nur per Test, nicht visuell geprüft.
- Cloud-Seite zeigt Cloud-Abschnitt vor Datenbanken (kein Statuskopf mit Gerät/Cloud-Kacheln wie im Mockup).
- Gemini: neuer Menüpfad für „Skill“ nicht verifiziert (Doku nennt ihn bewusst nicht).
- Verschieben: kein „Rückgängig“; Backup-Import ändert gesetzte Einstellung nicht (bewusst).
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- Unverändert offen: Geräte-Link/QR auf echtem Handy ungeprüft; Cloud neu aufbauen nur im Emulator geprüft; zu große Datensätze (≥ 700.000 Zeichen) nur lokal; Papierkorb ohne „Rückgängig“; 320-px-Displays; Konsistenz-Test prüft nicht: Export (PNG/Trainingsnachweis), MantisX-Import-Felder.

## Nächster Schritt
- Nutzer: App aktualisieren, Einstellungen am Handy durchklicken (Übersicht, Funktionen mit ⓘ, Cloud & Datenbank, Bereinigung inkl. „Cloud-Daten löschen“), Rückmeldung zu Texten/Reihenfolge.
- Danach optional: Cloud-Seite mit Statuskopf (Gerät/Cloud) und Desktop-Ansicht (Liste links, Seite rechts); Gemini-Menüpfad in Doku nachtragen.
