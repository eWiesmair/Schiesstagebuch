# HANDOFF
- **Datum:** 2026-12-19 | **Branch/Tag:** `claude/youthful-edison-dmuepj` (PR „Dialoge einheitlich“ 3.4, Basis main nach #192) | **Status:** `stabil`

## Aktueller Stand
- **Neu: 3.4 Dialoge einheitlich (Nutzerentscheide 1C, 2A, 3A, E1 A, E2 A, 2026-12-19):** `ui/modal.js` (`showModal(id, { dismiss })`, `hideModal`, `dismissTopModal`, `hasOpenModal`) für alle 13 Fenster.
  - Tippen auf den Hintergrund schließt kein Fenster mehr (9 Backdrop-Handler entfernt); ✕ oben rechts in jedem Fenster (`.modal-close` in `src/styles.css`, neu bei Wetter, Messpunkt, Abgleich, Rückfrage; Vollbild/Absehen „Schließen ✕“ → ✕).
  - Rückfrage: ✕, Escape, Zurück-Taste = „Abbrechen“ inkl. `onCancel` (`cancelConfirm` in `ui/dialogs.js`).
  - Zurück-Taste: `undo()` des Verlaufs, dann `whenHistorySettled(dismissTopModal)` (`ui/navHistory.js`), damit ein `onCancel` mit Ansichtswechsel den Verlauf nicht verdreht. Feste Liste `OVERLAYS` in `backButton.js` entfernt (Stapel offener Fenster).
  - Fokus zurück auf den öffnenden Knopf (allgemein; Einzel-Code in 4 Ballistik-Fenstern entfernt).
  - Verifiziert: Lint, 783 Unit-Tests, E2E 237 + 1 übersprungen (neu in `e2e/navigation.spec.js`: Tippen daneben, ✕ + Fokus, Rückfrage Escape/✕/Zurück), `npm run test:firebase` lokal 14+14, Screenshot vorher/nachher.
- **#192 Abgleich-Dialog beim JSON-Backup (PR 1 von 3, Nutzerentscheide 1A–6A, E1–E4 = A, 2026-12-19):** kein automatisches Entscheiden mehr beim Backup-Import.
  - `core/backupPlan.js` (neu): `planBackupRestore(current, parsed, { localTimes })` → Plan je Bereich (Einträge, Waffen, Munition, Optiken, Kombinationen, Schießstände, Scheiben, Wertungsmodi, Vereine, Behördenkontakte, Schütze, Einstellungen, Info); `applyRestoreSelection` übernimmt nur Angehaktes; `describeRestorePlan`, `journalTimes`, `backupTimes`, `RESTORE_HINT`.
  - Status: neu (angehakt) · geändert „Backup neuer“ (angehakt) / „Gerät neuer“ / „Unterschied“ (ohne Zeiten; nicht angehakt) · gleich · „Nur hier“ (bleibt) · Name vergeben (nicht wählbar) · Ergänzt. Nichts wird gelöscht.
  - Immer ergänzt (nur Info): neue Messpunkte von Kombinationen (`mergeComboDope`, auch ohne Häkchen; zählt als `merges`/`adds`), MantisX-Löschliste. Ohne Häkchen und mit Ergänzungen: Knopf „Nur Ergänzungen übernehmen“.
  - Zeiten: Einträge/Behördenkontakte `updatedAt`; übrige Stammdaten, Schütze, Einstellungen über `changedAt` im Backup (neu, `BACKUP_SCHEMA_VERSION` 2, `backupChangedAt(journal)`) gegen das Journal des Geräts.
  - `ui/backup.js` `importJsonBackup` → `openSharedImportModal` (Titel „Backup einspielen“, `opts.counts/okLabel/allowEmpty`); Rückgängig wie bisher (`runImportWithUndo`). Toast „Backup: n neu, n aktualisiert“.
  - `ui/sharedImport.js` allgemein: Status `merge`/`onlyLocal`, Unterzeile `sub`, Hinweis `note`, Reiter „Bereich n/m“.
  - Entfernt: `planImport`, `describeImportPlan`, `mergeMasterList`, `planBackupSettings`, `mergeBackupMantisIds` (`backup.js`), `mergeBackupMasterList` (`masterLists.js`), `planComboTruing`/`truingSide` (`combos.js`), `mergeAuthorityLog` (`authority.js`), Rückfrage „Backup importieren?“ und eigener V4-Dialog.
  - Verifiziert: Lint, 783 Unit-Tests (neu `tests/backupPlan.test.js`), E2E 231 + 1 übersprungen, Screenshot vorher/nachher.
- **#191** Scheiben-Kaliber: fehlend = 9 mm, gültig 4–13 mm. **#190** Exporte nur noch, wo eine andere Datei sie braucht.
- **#189 3.7** PNG-„Speichern“ wie Backup (Handy Teilen-Menü, PC Download). **#188 3.6** `bind<Bereich>Events()` je Modul, Liste `BIND_EVENTS` in `main.js`.
- **#187 D** Grafik-Bausteine `core/canvas/style.js` (`FONT`, `COLOR`, `drawPanel`). **#186 E** Begriff „Eintrag“, Stilbausteine `.field-label`/`.field-input`/`collapse-*`.
- **#185 C** `core/masterLists.js` `MASTER_LISTS` (Meta-Schlüssel → `sanitize`), `readMasterData`. **#184 B** `core/util.js`, `ui/persist.js`, `ui/dom.js`-Helfer.
- **#183/#182** Löschen überall gleich (`deleteWithUndo`, `core/masterRemoval.js`). **#181** Escape = `closeTopOverlay()` (`ui/backButton.js` `OVERLAYS`).
- **#179 E4** Schnappschuss vor jedem Import (`core/importUndo.js`, 30 Tage). **Ballistik Phase 0–3** (#160–#175).

## Relevante Dateien
- `src/js/ui/modal.js` (neu), `src/js/ui/dialogs.js` (`openConfirm`, `cancelConfirm`, `showZoomModal`), `src/js/ui/backButton.js`, `src/js/ui/navHistory.js` (`whenHistorySettled`), `src/js/ui/events.js` (Escape), `src/views/dialogs.html` (✕), `e2e/navigation.spec.js`.
- `src/js/core/backupPlan.js`, `tests/backupPlan.test.js`: Abgleich-Plan Backup (neu).
- `src/js/core/backup.js`: `BACKUP_SCHEMA_VERSION` 2, `changedAt`, `BACKUP_SETTING_DEFAULTS` exportiert.
- `src/js/ui/backup.js` (`importJsonBackup`, `applyImport`, `readRestoreState`), `src/js/ui/sharedImport.js`, `src/views/dialogs.html` (`#sharedImportModal`).
- `src/js/core/share.js` (`SHARE_FIELD_LABELS` exportiert), `src/js/core/combos.js` (`mergeComboDope`).
- `tests/dataConsistency.test.js`, `docs/Speicherkonzept.md` (Tabelle „Felder der Backup-Datei“ inkl. `changedAt`, Ebene 4), README (Backup einspielen), `docs/Code-Analyse.md` (3.1 ✅).
- E2E angepasst: `e2e/importUndo.spec.js`, `backupReminder.spec.js`, `mantisImport.spec.js`, `share.spec.js`.

## Entscheidungen & verworfene Ansätze
- **Fenster (3.4):** neues Fenster immer über `showModal(id, { dismiss })`/`hideModal(id)` öffnen/schließen, ✕ mit `class="modal-close"` oben rechts; kein Backdrop-Klick-Handler. Callbacks bleiben (kein Fenster nutzt Promise; Analyse-Text war ungenau). Verworfen: Schließen per Hintergrund (Nutzer 1C: Fehltipps verwerfen Eingaben), Rückmeldung beim Tippen daneben (E2 A).
- **Abgleich (Nutzer 2026-12-19):** grundsätzlich keine automatische Entscheidung bei Backup/Stammdaten-Datei/Vorlage/Cloud; MantisX/Laser-Import außen vor. Häkchen je Datensatz + „Alle/Keine“; Löschungen nie vorausgewählt; technische Listen immer vereinigt.
- E1: Stammdaten-Datei/Vorlage – geänderte bleiben vorausgewählt (Datei maßgeblich). E2: Messpunkte immer zusammenführen. E3: „Jetzt abgleichen“ nur mit Hochladen → kein Dialog, nur Hinweis. E4: Änderungszeiten ins Backup (Format 2); ältere Backups → „Unterschied“, nichts vorausgewählt.
- Geänderte Datensätze heißen im Dialog wie auf dem Gerät (nicht wie im Backup). Kombinationen: Vergleich ohne `dope`, aber mit „Im Abgleich verwendet“ gemeinsamer Punkte.
- Verworfen: „neuester gewinnt“ beim Backup-Import, eigener V4-Dialog vor der Rückfrage, Rückfrage „Backup importieren?“ nach dem Dialog (doppelt).
- Konzept-Entwurf (privat): https://claude.ai/artifact/MZps3gCsUCeLKZLUcU1f2F
- Bisherige gelten: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; `export` nur bei Bedarf in anderer Datei; Escape = Zurück-Taste; Löschen über `deleteWithUndo`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.
- Kaliber ohne Migration gespeicherter 4 mm. Canvas-Farben in `COLOR`; Schusstafel eigene Gestaltung. Phase 3: nur ein Wert wird abgeglichen.

## Offene Punkte & bekannte Bugs
- **PR 2 (offen):** Stammdaten-Datei und Vorlage auf denselben Plan/Dialog (`planSharedImport` → Status wie Backup, E1).
- **PR 3 (offen):** Cloud – Journal merkt Cloud-Stand beim letzten Abgleich; „beide geändert“/Cloud-Löschung erkennen; Dialog bei „Jetzt abgleichen“ (außer nur Hochladen); automatischer Abgleich lässt nur strittige Datensätze warten; `e2e-firebase/`. Bis dahin Cloud unverändert „neuester gewinnt“.
- **Code-Analyse:** 3.5 Formulare (besprechen); Kommentare/Testnamen teils noch „Aktivität“.
- **Startseite + Zurück-Taste:** dort liegt kein Verlaufseintrag dahinter → Zurück verlässt die App, auch bei offenem Fenster (schon vor 3.4 so; Escape/✕ gehen). Möglich: Verlaufseintrag beim Öffnen eines Fensters – nicht entschieden.
- Abgleich-Dialog, PNG-Teilen-Menü, Toast-Rückgängig, Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, Kontowechsel-Dialog nicht am echten Handy geprüft.
- Kein Schnappschuss vor Cloud-Einspielen. Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4).
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR genähert, Sehfeld Constantine geschätzt. „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung, in der CI grün. MantisX-Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Mit Nutzer: offene Punkte aus `docs/Code-Analyse.md` (3.5 Formulare, Startseite + Zurück-Taste) und PR 2 (Stammdaten-Datei/Vorlage) bzw. PR 3 (Cloud) des Abgleich-Dialogs.
