import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildAll, loadTemplate, readGitInfo } from '../scripts/build.mjs';

// Build im Speicher (dist/ muss dafür nicht existieren); Git-Stand fest vorgegeben
const GIT = { commit: 'abcdef0123456789abcdef0123456789abcdef01', date: '2026-12-08T13:11:57+01:00', pr: '45' };
let html, sw, versionJson;
beforeAll(async () => ({ html, sw, versionJson } = await buildAll(GIT)), 60_000);
const publicFile = (f) => new URL(`../public/${f}`, import.meta.url);

describe('Schiesstagebuch.html (Build-Ergebnis)', () => {
  it('lädt nichts aus dem Internet (offline nutzbar)', () => {
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href=["']https?:/i);
    expect(html).not.toMatch(/url\(\s*["']?https?:/i);
    expect(html).not.toMatch(/@import/i);
  });

  it('enthält eingebettete Schriften, CSS und JavaScript', () => {
    expect(html).toContain("font-family:'Inter'");
    expect(html).toContain("font-family:'Barlow Condensed'");
    expect(html).toContain('.bg-tactical-950');
    expect(html).not.toContain('@inline-css');
    expect(html).not.toContain('@inline-js');
  });
});

describe('Offline-Cache für die GitHub-Seite', () => {
  const manifest = JSON.parse(fs.readFileSync(publicFile('manifest.webmanifest'), 'utf8'));

  it('enthält eine Version und alle App-Dateien', () => {
    expect(sw).toMatch(/const VERSION = '[0-9a-f]{12}';/);
    for (const f of ['./Schiesstagebuch.html', './index.html', './manifest.webmanifest']) expect(sw).toContain(`'${f}'`);
  });

  it('cacht nur Dateien, die es auf der Seite gibt (public/ oder gebaut)', () => {
    const assets = [...sw.match(/const ASSETS = \[([^\]]*)\]/)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]);
    for (const f of assets.filter(f => f && !['Schiesstagebuch.html', 'sw.js'].includes(f))) {
      expect(fs.existsSync(publicFile(f)), f).toBe(true);
    }
  });

  it('zeigt in der App dieselbe Version wie der Offline-Cache', () => {
    const version = sw.match(/const VERSION = '([0-9a-f]{12})';/)[1];
    expect(html).toContain(`data-version="${version}"`);
    expect(html).not.toMatch(/__BUILD_[A-Z]+__/);
  });

  it('holt version.json immer vom Server (Update-Prüfung)', () => {
    expect(sw).toMatch(/version\.json'\)\) return;/);
  });

  it('lädt die App-Seite zuerst aus dem Netz (Updates sofort sichtbar)', () => {
    expect(sw).toContain("fetch(req, { cache: 'no-store' })");
  });

  it('verweist auf existierende Icons', () => {
    expect(manifest.start_url).toBe('./Schiesstagebuch.html');
    for (const icon of manifest.icons) expect(fs.existsSync(publicFile(icon.src))).toBe(true);
  });

  it('cacht nur existierende Icons (Offline-Cache)', () => {
    const icons = [...sw.matchAll(/'\.\/(icons\/[^']+)'/g)].map(m => m[1]);
    expect(icons).toContain('icons/icon.svg');
    for (const icon of icons) expect(fs.existsSync(publicFile(icon))).toBe(true);
  });
});

describe('Version und Stand (Über die App)', () => {
  it('setzt Commit, Datum und PR in die App ein', () => {
    expect(html).toContain(`data-commit="${GIT.commit}"`);
    expect(html).toContain(`data-date="${GIT.date}"`);
    expect(html).toContain('data-pr="45"');
  });

  it('schreibt version.json mit denselben Angaben', () => {
    const version = sw.match(/const VERSION = '([0-9a-f]{12})';/)[1];
    expect(JSON.parse(versionJson)).toEqual({ version, ...GIT });
  });

  it('Version hängt nur vom Inhalt ab, nicht vom Commit', async () => {
    const other = await buildAll({ commit: '', date: '', pr: '' });
    expect(other.version).toBe(JSON.parse(versionJson).version);
    expect(other.html).toContain('data-commit=""');
  }, 60_000);

  it('liest den Git-Stand (Kennung, Datum)', () => {
    const info = readGitInfo();
    expect(info.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(Number.isFinite(Date.parse(info.date))).toBe(true);
    expect(info.pr).toMatch(/^\d*$/);
  });
});

describe('HTML-Gerüst aus src/views/', () => {
  it('bindet jede Ansicht genau einmal ein', () => {
    const index = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
    const views = fs.readdirSync(new URL('../src/views/', import.meta.url)).filter(f => f.endsWith('.html'));
    expect(views.length).toBeGreaterThan(0);
    // Auch verschachtelt: help.html steht in backup.html
    const all = index + views.map(f => fs.readFileSync(new URL(`../src/views/${f}`, import.meta.url), 'utf8')).join('\n');
    for (const view of views) expect(all.split(`<!-- @include views/${view} -->`), view).toHaveLength(2);
    const template = loadTemplate();
    expect(template).not.toContain('@include');
    for (const id of ['viewHome', 'viewEditor', 'viewMaster', 'pngModal']) expect(template).toContain(`id="${id}"`);
  });

  it('bindet jedes Formular aus views/forms/ genau einmal in die Datensatz-Seite ein', () => {
    const item = fs.readFileSync(new URL('../src/views/item.html', import.meta.url), 'utf8');
    const forms = fs.readdirSync(new URL('../src/views/forms/', import.meta.url)).filter(f => f.endsWith('.html'));
    expect(forms.length).toBeGreaterThan(0);
    const template = loadTemplate();
    for (const form of forms) {
      expect(item.split(`<!-- @include views/forms/${form} -->`)).toHaveLength(2);
      const id = `${form.replace('.html', '')}Form`;
      expect(template.split(`id="${id}"`)).toHaveLength(2);
    }
  });
});
