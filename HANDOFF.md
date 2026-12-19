# HANDOFF
- **Datum:** 2026-12-19 | **Branch/Tag:** `claude/youthful-edison-dmuepj` (PR „Code-Analyse aktualisiert“, Basis main nach #197) | **Status:** `stabil`

## Aktueller Stand
- **Neu: `docs/Code-Analyse.md` auf Stand nach #197:** PR-Nummern #193/#195/#196/#197 eingetragen; einziger offener Punkt 3.5 Formulare (❓) mit nachgeprüften Fakten: 9 Formulare mit nachgebautem Ablauf öffnen/speichern, Feldtabelle vs. Feld für Feld, Bearbeitungs-ID 8× `store`/1× Modul (`proof.js`), Enter speichert nicht bei Scheiben/Wertungsmodi, ins Bild scrollen nur bei 4 Formularen. Nur Doku.
- **#197 Kleinkram (D):** Abgleich-Dialog nennt bei der Vorlage „Stand der Vorlage“ (`sharedImportHint(source)` in `ui/sharedImport.js`, Aufruf in `ui/backup.js`; `e2e/share.spec.js` prüft Datei- und Vorlage-Text). Kommentare/Testnamen „Aktivität“ → „Eintrag“ (109 Stellen in 45 Dateien; nur ein historischer Button-Name in `docs/Speicherkonzept.md` bleibt). Verifiziert: Lint, 806 Unit-Tests, E2E 239 + 1 übersprungen, Screenshot vorher/nachher.
- **#196 Zurück-Taste auf der Startseite (Nutzer C1 A / C2 A, 2026-12-19):** solange dort ein Fenster offen ist, liegt ein vorübergehender Verlaufseintrag dahinter (`guardModal` in `showModal`, `releaseModalGuard` beim Schließen des letzten Fensters, `guardBack` in `bindNavHistory` → `dismissTopModal`). Ohne Fenster verlässt Zurück die App wie bisher. `recordView` trägt während eines eigenen Verlaufssprungs erst danach ein (`whenHistorySettled`); ein Ansichtswechsel bei offenem Schutz übernimmt dessen Eintrag (`replaceState`). Verifiziert: Lint, 806 Unit-Tests, E2E 239 + 1 übersprungen (neu in `e2e/navigation.spec.js`, schlägt ohne Änderung fehl), `npm run test:firebase` 14 + 15. Keine sichtbare Änderung → kein Screenshot.
- **#195 Cloud-Abgleich ohne automatische Entscheidung bei Strittigem (Nutzer 1A–6A, D1–D4 je A, 2026-12-19):**
  - Journal-Eintrag `{u,h,r,d?,y?,c?}`: `c` = `updatedAt` des Cloud-Dokuments beim letzten Abgleich (Basis). `sanitizeJournal` leitet für alte Journale ab (`y = r` → `c = u`); `markSynced` mit `cloudAt` (c rückt auch nach, wenn r inzwischen anders); `applyRemoteEntry` setzt `c = u`; `keepLocalEntries` („Stand dieses Geräts gilt“: neue Nummer, `u` = max(jetzt, cloudAt + 1 ms), Grabstein bleibt).
  - `compareSyncState(journal, remote, { partial, waiting })`: hier geändert (`y ≠ r`) × Cloud geändert (`updatedAt ≠ c`; ohne c: nie abgeglichen → ja, sonst Cloud neuer als u) → `upload` / `download` (mit `expectRev`) / `conflicts` (beide) / `cloudDeleted` (nie automatisch löschen) / `markOnly` (mit `cloudAt`); MantisX-Liste immer herunterladen. `waitingKeys(cmp)`.
  - `core/cloudPlan.js` (neu): `settleEqualConflicts` (gleicher Fingerabdruck → nur markieren), `planCloudDialog` (Reiter je Art + „Hochladen“: Neu = Info immer übernommen; „Cloud neuer“ angehakt; „Beide geändert · Cloud/Gerät neuer“ (nur Cloud neuer angehakt); „In der Cloud gelöscht“ nie angehakt; „Hier gelöscht · Cloud geändert“; Name vergeben/Unbekannt nicht wählbar), `describeCloudCounts`, `resolveCloudSelection` → `{apply, keep}`, `CLOUD_HINT`.
  - „Jetzt abgleichen“ (`startCloudSync`): liest alles → Dialog `#sharedImportModal` (Titel „Cloud abgleichen“); nur Hochladen → ohne Dialog (E3); ersetzt die Rückfrage „Erster Abgleich“ (D3); Kontowechsel „Ja, abgleichen“ → Dialog. Ohne Häkchen → `dbKeepLocal` + Hochladen (D1).
  - Automatisch: nur Eindeutiges; Wartendes in `sync.last.waiting` (Sitzung), ⚠N im App-Kopf, Zeile in der Cloud-Karte, Toast einmal je Sitzung mit „Ansehen“ (D2). Während der Dialog offen ist, wird der Auto-Abgleich vorgemerkt.
  - Hochladen mit Prüfung (D4): `putRecord(…, base)` per `runTransaction`; Cloud ≠ Basis (bzw. `base null` und Dokument existiert) → `sync-conflict`, Zähler `conflicted`, danach voller Abgleich → wartet. `base undefined` (altes Journal) → `setDoc` ohne Prüfung.
  - `planRemoteApply`: `expectRev` → nur einspielen, wenn `r` noch gleich (0 = fehlt), auch bei älterem Cloud-Stand.
  - Verifiziert: Lint, 806 Unit-Tests (neu `tests/cloudPlan.test.js`, Basis/keepLocal in `tests/journal.test.js`, expectRev/Badge/Ergebnis in `tests/cloudSync.test.js`), E2E 237 + 1 übersprungen, `npm run test:firebase` 14 Regeln + 15 Oberfläche (neu: „Beide geändert / in der Cloud gelöscht …“), Screenshots vorher/nachher.
- **#194** Abgleich-Dialog Stammdaten-Datei/Vorlage (`core/importPlan.js`, „Nur hier“, `describePlanCounts`). **#193** 3.4 Dialoge (`ui/modal.js`). **#192** Abgleich-Dialog JSON-Backup (`core/backupPlan.js`, Format 2 mit `changedAt`).
- **#191** Scheiben-Kaliber. **#190** Exporte. **#189 3.7** PNG-Speichern. **#188 3.6** `bind…Events`. **#187 D**, **#186 E**, **#185 C**, **#184 B**, **#183/#182** Löschen, **#179** Schnappschuss vor Import, Ballistik Phase 0–3.

## Relevante Dateien
- `src/js/ui/sharedImport.js` (`sharedImportHint`), `ui/backup.js`, `e2e/share.spec.js`.
- `src/js/ui/navHistory.js` (`guardModal`, `releaseModalGuard`, `guardBack`), `ui/modal.js`, `ui/backButton.js`, `e2e/navigation.spec.js`.
- `src/js/core/cloudPlan.js` (neu), `core/cloudSync.js` (Vergleich, `waitingKeys`, `planPendingUpload(journal, waiting)`, `uploadItem` mit `base`, Badge ⚠N, Ergebnis `waiting`/`conflicted`), `core/journal.js` (`c`, `keepLocalEntries`), `core/db.js` (`dbKeepLocal`, `dbMarkSynced` mit `cloudAt`), `cloud/firebase.js` (`putRecord` mit Transaktion).
- `src/js/ui/cloudSync.js` (`prepareSync`, `executeSync` mit `choices`, `startCloudSync`, `hintWaitingOnce`, `waitingNow`), `ui/sharedImport.js` (Status `info`, Töne `both/device/deleted`, `opts.onClose`), `core/backupPlan.js` (`settingChanges` exportiert).
- Tests: `tests/cloudPlan.test.js`, `tests/journal.test.js`, `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js` (`syncWithDialog`, `dialogRow`, `renameProfile`, `waitUploaded`).
- Doku: `docs/Firebase-Sync-Konzept.md` (1, 3, 7, 8.2–8.5, neu 8.8, 9–12, 15, 16), `docs/Firebase-Einrichtung.md`, README, `docs/Speicherkonzept.md`, `docs/Code-Analyse.md` (3.1 ✅).

## Entscheidungen & verworfene Ansätze
- **Abgleich (Nutzer 2026-12-19):** keine automatische Entscheidung bei Backup/Datei/Vorlage/Cloud; MantisX/Laser-Import außen vor. Häkchen je Datensatz + „Alle/Keine“; Löschungen nie vorausgewählt; technische Listen vereinigt. E1–E4 je A.
- **Cloud D1–D4 je A:** kein Häkchen = Gerätestand gilt überall (Cloud-Löschung kommt in der Cloud wieder); ⚠N + Zeile + Hinweis, kein Fenster von selbst; Dialog ersetzt Rückfrage „Erster Abgleich“; Hochladen vorher prüfen (1 Lesevorgang je Datensatz).
- „Neu“ aus der Cloud ist Info und wird immer übernommen (sonst wäre „ohne Häkchen“ undefiniert; der Auto-Abgleich holt es ohnehin, 1A).
- Keine Regeländerung, kein neuer Meta-Schlüssel, kein neues Cloud-/Backup-Format, kein `DB_VERSION` (Journal-Zeilen schemafrei, `c` optional). `waiting` nur im Sitzungsspeicher (wird aus Journal + Cloud neu erkannt).
- Verworfen: „neuester gewinnt“ automatisch (überschrieb still, löschte ohne Nachfrage); Fenster öffnet sich von selbst; eigener V4-Dialog; Backdrop-Klick schließt.
- Konzept-Entwürfe (privat): https://claude.ai/artifact/MZps3gCsUCeLKZLUcU1f2F, Cloud: https://claude.ai/artifact/Ds4aGrpyJUK39RVXnFnD31
- Bisherige gelten: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Escape = Zurück-Taste; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Cloud: ältere App-Versionen gleichen weiter nach „neuester gewinnt“ ab; kein Rückgängig/Schnappschuss für übernommene Cloud-Stände (Einträge → Papierkorb bleibt); Kombinationen im Cloud-Dialog ganz ersetzt (Messpunkte nicht vereinigt, anders als beim Backup); „Abbrechen“ lässt Wartendes liegen; Hinweistext je Zeile wiederholt den Fußtext.
- Code-Analyse 3.5 Formulare: Entscheidung des Nutzers offen (nächster Punkt).
- Abgleich-Dialoge (Backup/Datei/Cloud), ⚠N, Zurück-Taste auf der Startseite, PNG-Teilen-Menü, Toast-Rückgängig, Messpunkte, Tafel teilen/drucken, „Wetter holen“, Kontowechsel nicht am echten Handy geprüft; Cloud nur gegen Emulator getestet.
- Ballistik: Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4). VPA-2/VEP-CDR/Constantine-Maße genähert.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung, in der CI grün. MantisX-Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Code-Analyse 3.5 Formulare: Punkte aus `docs/Code-Analyse.md` vorstellen, Entscheidungen (A/B/C mit Empfehlung) einholen, dann Konzept-Karte.
