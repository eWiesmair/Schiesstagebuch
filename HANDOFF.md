# HANDOFF
- **Datum:** 2026-12-17 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 1 · Stammdaten“, Basis main nach #160) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Ballistik Phase 1, PR 1 – Stammdaten.** Funktion „Ballistik“ (Einstellungen → Funktionen, Standard aus, Setting `ballisticsEnabled`, abgeglichen). Aus = Felder nur ausgeblendet, Daten bleiben.
  - **Optiken** (neue Stammdaten, Meta-Schlüssel `customOptics`, Sync-Art `optic`): Katalog zuerst, eigene Eingabe als zweite Variante. Felder: Name, catalogId, Bildebene ffp/sfp, Kalibrier-Vergr. (nur SFP), Vergr. von/bis, Einheit mrad/moa, Klickwert, Verstellweg Höhe/Seite, Zero-Stop + Weg über Null, Turmkappen, Absehen (Katalog-ID oder Freitext-Name), Bemerkung. Winkel-Eingabe auch „1 cm/100 m“, „170 cm“, „>35 mil“ (`parseAngleText`).
  - **Optik-Katalog** (`OPTIC_CATALOG`): Vector Optics Paragon 3-15×50 SFP Gen II, Modell SCOM-25 (SFP, kal. 10×, 26/26 mrad, offene Türme, VPA-2 MIL), Constantine 1-8×24 SCFF-60 (FFP, 35/35 mrad, Kappen, VCO-1 MIL), Steiner Ranger 6 3-18×56 2024 (SFP, 17/11 mrad, Zero-Stop 7,4 mrad über Null, Kappen, 4A-I).
  - **Absehen-Katalog** (`core/reticles.js`): VPA-2 MIL (Skala oben 5/unten 10 mrad, Wind-Punktreihen bei 1/3/5/7/9 mrad mit ±1…±5), VCO-1 MIL (BDC 4–8), 4A-I (Maße in cm/100 m je Vergr., keine Haltemarken) – nur Zahlen, Grafik folgt.
  - **Waffe:** `barrels: [{ caliber, lengthMm, twistIn, twistDir }]` je Kaliber (nur wenn befüllt). Eingabe mm/cm/Zoll, Drall „1:16“/„1:254 mm“.
  - **Munition:** `ballistics: { dragModel g1|g7|kk, bc, bulletLengthMm, bulletDiameterMm, testBarrelMm, tempCoef }`.
  - `SESSION_SCHEMA_VERSION`/Sync-Schema 5 → 6.
  - Verifiziert lokal: Lint, 623 Unit-Tests, E2E 184/184 (inkl. `e2e/ballistics.spec.js`; wartet vor dem Neuladen auf den gespeicherten DB-Wert, sonst Wettlauf in der CI); Screenshots vorher/nachher (Pixel 7). `e2e-firebase` nur in der CI.
- **#160:** Ballistik Phase 0 – Visierkorrektur und Streuung als Winkel im Trefferbild (`core/shotPlot.js`, PNG-Kachel).
- **#159/#158:** neue App ohne Standard-Wertungsmodi/Scheiben; Vorlage `public/vorlagen/stammdaten.json`.

## Relevante Dateien
- `src/js/core/optics.js` (neu): Optik-Modell, `parseAngleText`, `sanitizeOptic(List)`, `describeOptic`, `OPTIC_CATALOG`.
- `src/js/core/reticles.js` (neu): `RETICLES`, `findReticle`, `reticleLabel`.
- `src/js/core/masterdata.js`: `sanitizeBarrels`, `parseBarrelLength`, `parseTwist`, `describeBarrel`, `getBarrel`.
- `src/js/core/ammo.js`: `DRAG_MODELS`, `sanitizeAmmoBallistics`, `describeAmmoBallistics`.
- `src/js/ui/master/optics.js` (neu): `renderBallisticsUI`, Optik-Formular/-Liste. `ui/master/weapons.js`: Laufdaten-Zeilen. `ui/ammo.js`: Ballistik-Block.
- `src/views/master.html` (`#masterOptics`, `#weaponFormBarrels`, `#ammoFormBallistics`), `src/views/backup.html` (`#featureBallistics`).
- Datenkonsistenz: `core/journal.js`, `core/cloudSync.js`, `core/backup.js`, `ui/backup.js`, `ui/cloudSync.js`, `ui/storage.js`, `main.js`, `store.js`.
- Tests: `tests/optics.test.js` (neu), `backup`/`cloudSync`/`journal`/`dataConsistency.test.js`, `e2e/ballistics.spec.js` (neu), `e2e/record.spec.js` (Reihenfolge Stammdaten).
- Konzept Phase 1 (klickbar, privat): https://claude.ai/artifact/F6nB871W1Ra6bkGVG3Jwe8

## Entscheidungen & verworfene Ansätze
- **Phase 1 (Nutzer):** 1A Rechner als eigene Kachel „Ballistik“ (nur mit Funktion an); 2A Ausgabe folgt der Optik: Kappen + Absehen mit Haltemarken → zuerst Haltepunkt, sonst Turm-Klicks; 3A Schema 5→6; 4 Optik-Katalog passend zu den eigenen Optiken, freie Eingabe als zweite Variante; 5A Wind in m/s, Richtung als Uhrzeit.
- **Aufteilung Phase 1:** PR 1 Stammdaten (dieser), PR 2 Kombination + Rechenkern `core/ballistics/`, PR 3 Rechner + Schusstafel.
- **Datenmodell (Nutzer):** Laufdaten an der Waffe je Kaliber (neben `calibers`, alte Versionen lesen weiter); zwei Lauflängen im selben Kaliber = zwei Waffen; Geschossdaten an der Munition; Optik eigene Stammdaten; Kombination (Waffe+Kaliber+Optik+Munition: Visierhöhe, Fleck, gemessene V0) folgt in PR 2.
- Optiken nicht in „Teilen“ (persönliche Ausrüstung, `NOT_SHARED_META_KEYS`); Munition teilt Ballistik-Daten mit. Löschen von Optiken wie andere Stammdaten ohne Papierkorb.
- SFP-Umrechnung: echter Winkel = Absehenwert × Kalibrier-Vergr. ÷ Vergr.; 1 cm/100 m = 0,1 mrad.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon 3-15×50 (Modell SCOM-25, Absehen VPA-2 MIL – „SCOM-25“ ist die Modellnummer, nicht das Absehen); AR15 + Constantine 1-8×24; Steiner Ranger 6 auf dem geplanten Jagdgewehr (Nutzer bestätigt).
- Aus Nutzer-Tool (Paragon-/SCOM-25-Absehenrechner) übernehmen: Haltepunkt im Absehen, Modi Turm/Absehen/kombiniert, Warnung außerhalb der Skala. Nicht: erfundene Baum-Ebenen, Logo, dessen Rechenkern.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Paragon: Zero-Stop laut Anleitung „falls vorhanden“ – im Katalog aus, vom Nutzer zu bestätigen; Kalibrier-Vergr. 10× stammt aus dem Nutzer-Tool, nicht aus dem Datenblatt.
- Absehen-Grafik (Phase 2): VPA-2 Maße der Teilstriche/Punkte nur grob aus der Zeichnung; VCO-1-Wind-Punkte ohne Maße.
- Distanz-Freitext mit Zusatz („25m Halle“) → keine Winkel (bewusst streng).
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; ältere Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- Laser: 24 Scheiben nur aus Bildern vermessen; „daneben“ bei mehreren Scheiben nicht gezeichnet.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Ballistik Phase 1, **PR 2:** Kombination (neue Sync-Art, Waffe+Kaliber+Optik+Munition, Visierhöhe, Fleckschuss-Distanz, gemessene V0) + Rechenkern `core/ballistics/` (G1/G7 + KK-Modell, Punktmasse, Wind, Drall, Energie) mit Referenzwert-Tests → vorher Konzept-Karte zeigen.
- Danach PR 3: Kachel „Ballistik“ mit Rechner (Ausgabe nach 2A) + Schusstafel.
