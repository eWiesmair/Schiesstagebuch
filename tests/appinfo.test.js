import { describe, expect, it } from 'vitest';
import {
  buildAppInfoText, compareBuilds, DATA_FORMAT_LABEL, DATA_FORMAT_PARTS, describeBuild, describeEnvironment, environmentParts, formatBuildDate,
  getDemoUrl, getMasterTemplateUrl, getUpdateUrl, normalizeBuildInfo, PAGES_URL, REPO_URL
} from '../src/js/core/appinfo.js';

const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01';
const build = (version, date, extra = {}) => ({ version, commit: COMMIT, date, pr: '', ...extra });

describe('normalizeBuildInfo', () => {
  it('übernimmt gültige Angaben', () => {
    expect(normalizeBuildInfo({ version: 'a3f9c01b7e22', commit: COMMIT, date: '2026-12-08T13:11:57+01:00', pr: 45 }))
      .toEqual({ version: 'a3f9c01b7e22', commit: COMMIT, date: '2026-12-08T13:11:57+01:00', pr: '45' });
  });

  it('verwirft Platzhalter und Unsinn', () => {
    expect(normalizeBuildInfo({ version: '__BUILD_VERSION__', commit: '__BUILD_COMMIT__', date: '__BUILD_DATE__', pr: '__BUILD_PR__' }))
      .toEqual({ version: '', commit: '', date: '', pr: '' });
    expect(normalizeBuildInfo(null)).toEqual({ version: '', commit: '', date: '', pr: '' });
  });
});

describe('describeBuild', () => {
  it('zeigt Datum, kurze Commit-Kennung und verlinkt den PR', () => {
    expect(describeBuild(build('a3f9c01b7e22', '2026-12-08T13:11:57+01:00', { pr: '45' }))).toEqual({
      version: 'a3f9c01b7e22', date: '08.12.2026', change: 'abcdef0 (PR #45)', changeUrl: `${REPO_URL}/pull/45`
    });
  });

  it('ohne PR: Link auf den Commit; ohne Git: unbekannt', () => {
    expect(describeBuild(build('a3f9c01b7e22', '2026-12-08T00:00:00Z')).changeUrl).toBe(`${REPO_URL}/commit/${COMMIT}`);
    expect(describeBuild({})).toEqual({ version: 'unbekannt', date: 'unbekannt', change: 'unbekannt', changeUrl: '' });
  });

  it('Datum ist das Kalenderdatum des Commits', () => {
    expect(formatBuildDate('2026-12-08T23:59:00+01:00')).toBe('08.12.2026');
    expect(formatBuildDate('')).toBe('');
  });
});

describe('Update-Prüfung', () => {
  it('Webseite: version.json daneben; lokale Datei: GitHub-Seite', () => {
    expect(getUpdateUrl({ protocol: 'https:', href: 'https://ewiesmair.github.io/Schiesstagebuch/Schiesstagebuch.html' }))
      .toBe('https://ewiesmair.github.io/Schiesstagebuch/version.json');
    expect(getUpdateUrl({ protocol: 'http:', href: 'http://localhost:8080/' })).toBe('http://localhost:8080/version.json');
    expect(getUpdateUrl({ protocol: 'file:', href: 'file:///C:/App/Schiesstagebuch.html' })).toBe(`${PAGES_URL}version.json`);
  });

  it('vergleicht über die Version, Richtung über das Datum', () => {
    const local = build('aaaaaaaaaaaa', '2026-12-08T10:00:00Z');
    expect(compareBuilds(local, build('aaaaaaaaaaaa', '2026-12-09T10:00:00Z'))).toBe('current');
    expect(compareBuilds(local, build('bbbbbbbbbbbb', '2026-12-09T10:00:00Z'))).toBe('update');
    expect(compareBuilds(local, build('bbbbbbbbbbbb', '2026-12-01T10:00:00Z'))).toBe('ahead');
    expect(compareBuilds(local, build('bbbbbbbbbbbb', ''))).toBe('update');
    expect(compareBuilds(local, {})).toBe('unknown');
    expect(compareBuilds({}, local)).toBe('unknown');
  });
});

describe('Umgebung und kopierbare Infos', () => {
  const chrome = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

  it('beschreibt Browser, Installation und Offline-Cache', () => {
    expect(describeEnvironment({ userAgent: chrome, protocol: 'https:', standalone: true, offlineReady: true }))
      .toBe('Chrome · als App installiert · offline bereit');
    expect(describeEnvironment({ userAgent: chrome, protocol: 'https:' })).toBe('Chrome · im Browser · Offline-Cache noch nicht aktiv');
    expect(describeEnvironment({ userAgent: chrome, protocol: 'file:' })).toBe('Chrome · lokale Datei');
  });

  it('liefert Umgebung und Datenformat als Einzelangaben', () => {
    expect(environmentParts({ userAgent: chrome, protocol: 'https:', standalone: true, offlineReady: true }))
      .toEqual({ browser: 'Chrome', mode: 'als App installiert', offline: 'bereit' });
    expect(environmentParts({ userAgent: chrome, protocol: 'https:' })).toEqual({ browser: 'Chrome', mode: 'im Browser', offline: 'noch nicht aktiv' });
    expect(environmentParts({ userAgent: chrome, protocol: 'file:' })).toEqual({ browser: 'Chrome', mode: 'lokale Datei', offline: null });
    expect(DATA_FORMAT_PARTS.map(([name]) => name)).toEqual(['Einträge', 'Backup', 'Datenbank']);
    expect(DATA_FORMAT_LABEL).toMatch(/^Einträge v\d+ · Backup v\d+ · Datenbank v\d+$/);
  });

  it('fasst alles in einem Text zusammen', () => {
    const text = buildAppInfoText({
      build: build('a3f9c01b7e22', '2026-12-08T13:11:57+01:00', { pr: '45' }),
      environment: 'Chrome · lokale Datei', entries: 12, updateLabel: 'Aktuell', userAgent: chrome, location: 'lokale Datei'
    });
    expect(text).toContain('Version: a3f9c01b7e22');
    expect(text).toContain('Stand: 08.12.2026');
    expect(text).toContain('Änderung: abcdef0 (PR #45)');
    expect(text).toContain('Update: Aktuell');
    expect(text).toContain(`Datenformat: ${DATA_FORMAT_LABEL}`);
    expect(text).toContain('Einträge: 12');
    expect(buildAppInfoText({ build: {}, environment: '', entries: 0 })).toContain('Update: nicht geprüft');
  });
});

describe('getMasterTemplateUrl', () => {
  it('liegt neben der Webseite, bei lokaler Datei auf der GitHub-Seite', () => {
    expect(getMasterTemplateUrl({ protocol: 'https:', href: 'https://ewiesmair.github.io/Schiesstagebuch/Schiesstagebuch.html' }))
      .toBe('https://ewiesmair.github.io/Schiesstagebuch/vorlagen/stammdaten.json');
    expect(getDemoUrl({ protocol: 'https:', href: 'https://ewiesmair.github.io/Schiesstagebuch/' })).toBe(`${PAGES_URL}vorlagen/demo.json`);
    expect(getMasterTemplateUrl({ protocol: 'file:', href: 'file:///C:/Schiesstagebuch.html' })).toBe(`${PAGES_URL}vorlagen/stammdaten.json`);
  });
});
