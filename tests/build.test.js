import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = fs.readFileSync(new URL('../Schiesstagebuch.html', import.meta.url), 'utf8');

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
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));

  it('enthält eine Version und alle App-Dateien', () => {
    expect(sw).toMatch(/const VERSION = '[0-9a-f]{12}';/);
    for (const f of ['./Schiesstagebuch.html', './index.html', './manifest.webmanifest']) expect(sw).toContain(`'${f}'`);
  });

  it('zeigt in der App dieselbe Version wie der Offline-Cache', () => {
    const version = sw.match(/const VERSION = '([0-9a-f]{12})';/)[1];
    expect(html).toContain(`App-Version ${version}`);
    expect(html).not.toContain('__BUILD_VERSION__');
  });

  it('lädt die App-Seite zuerst aus dem Netz (Updates sofort sichtbar)', () => {
    expect(sw).toContain("fetch(req, { cache: 'no-store' })");
  });

  it('verweist auf existierende Icons', () => {
    expect(manifest.start_url).toBe('./Schiesstagebuch.html');
    for (const icon of manifest.icons) expect(fs.existsSync(new URL(`../${icon.src}`, import.meta.url))).toBe(true);
  });
});

describe('HTML-Gerüst aus src/views/', () => {
  it('bindet jede Ansicht genau einmal ein', async () => {
    const { loadTemplate } = await import('../scripts/build.mjs');
    const index = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
    const views = fs.readdirSync(new URL('../src/views/', import.meta.url)).filter(f => f.endsWith('.html'));
    expect(views.length).toBeGreaterThan(0);
    for (const view of views) expect(index.split(`<!-- @include views/${view} -->`)).toHaveLength(2);
    const template = loadTemplate();
    expect(template).not.toContain('@include');
    for (const id of ['viewHome', 'viewEditor', 'viewMaster', 'pngModal']) expect(template).toContain(`id="${id}"`);
  });
});
