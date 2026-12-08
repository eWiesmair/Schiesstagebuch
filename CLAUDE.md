## Handoff-Protokoll (HANDOFF.md)

`HANDOFF.md` im Root-Verzeichnis wird automatisch aktualisiert (vollständig überschreiben):
- in jedem PR als letzter Commit vor dem Merge, nachdem `main` in den Branch gemergt wurde (Stand inkl. dieses PRs),
- zusätzlich auf den Befehl `Update HANDOFF.md`.
Ohne Schreibzugriff: kompletten Inhalt als kopierbaren Markdown-Codeblock ausgeben.
Reine Fragen/Analysen ohne Code-Änderung lösen kein Update aus.

**Stil:** Rein faktisch, Stichpunkte, maximale Informationsdichte, kein Fülltext, max. ~80 Zeilen.

**Pflichtstruktur:**
```markdown
# HANDOFF
- **Datum:** YYYY-MM-DD | **Branch/Tag:** `<name>` | **Status:** `<stabil | in Arbeit | defekt>`

## Aktueller Stand
- Lauffähige und verifizierte Funktionen.

## Relevante Dateien
- `pfad/datei`: Rolle / letzte Änderung.

## Entscheidungen & verworfene Ansätze
- Feste Architektur-/Logikentscheidungen (inkl. Grund).
- Verworfene Ansätze (zur Vermeidung von Wiederholungen).

## Offene Punkte & bekannte Bugs
- Konkrete Fehler, Einschränkungen, fehlende Tests.

## Nächster Schritt
- Exakter Einstiegspunkt für die nächste Sitzung.
```

**Regeln:**
- Nur verifizierte Fakten aus Codebase und Chat übernehmen.
- Erledigte oder veraltete Punkte aus dem Vorzustand konsequent entfernen.
- Das HANDOFF-Update wird mit dem jeweiligen PR committet; sonst keine Commits/Pushes ohne explizite Anweisung.

## Git & Pull Requests

- Je Thema ein PR gegen `main`; Merge per Merge-Commit.
- Claude darf eigene PRs selbst mergen (Merge-Commit, kein Auto-Merge): erst wenn die CI auf dem aktuellen Stand des PRs grün ist und keine Konflikte bestehen.
- Merge in `main` veröffentlicht die Seite automatisch (GitHub Actions → GitHub Pages); nur nach bestandenen Tests.
- `dist/` ist Build-Ergebnis und wird nicht committet.
