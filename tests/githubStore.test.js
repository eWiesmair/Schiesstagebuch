import { beforeEach, describe, expect, it } from 'vitest';
import {
  CALENDAR_FILE, CALENDAR_LINK_FILE, CLOUD_FILE, connectRepo, createGithubClient, describeGithubProblem, EMPTY_GITHUB_STORE, hasSchedule, isGithubToken,
  NEW_REPO_URL, NEW_TOKEN_URL, newScheduleUrl, parseRepo, readCloudConfig, requestCalendarRun, sanitizeGithubStore, SCHEDULE_FILE, SCHEDULE_TEXT, sendCalendarUrl,
  sendCloudConfig
} from '../src/js/core/githubStore.js';
import { createGithubFake } from './githubFake.js';

const URL_A = 'https://outlook.live.com/a/calendar.ics';
let fake;
let client;
beforeEach(() => {
  fake = createGithubFake();
  client = createGithubClient(fake, fake.fetch);
});

describe('Einstellungen', () => {
  it('Repo als name/repo oder Adresse', () => {
    expect(parseRepo(' max/ablage ')).toBe('max/ablage');
    expect(parseRepo('https://github.com/Max-M/mein.repo_1.git')).toBe('Max-M/mein.repo_1');
    expect(parseRepo('github.com/max/ablage/tree/main?x=1')).toBe('max/ablage');
    for (const bad of ['', 'ablage', 'max/', '/ablage', 'max/..', 'max/a b', 'ma_x/ablage', 'https://example.com/max/ablage', null]) expect(parseRepo(bad), String(bad)).toBe('');
  });
  it('Schlüssel: nur Zeichen eines Schlüssels', () => {
    expect(isGithubToken(` ${fake.token}\n`)).toBe(true);
    expect(isGithubToken('kurz')).toBe(false);
    expect(isGithubToken(`${fake.token} zwei Wörter`)).toBe(false);
  });
  it('unvollständige Verbindung gilt als keine', () => {
    const full = { repo: 'max/ablage', token: fake.token, calendar: true, sentUrl: URL_A, scheduled: true, problem: 'key', backup: false, backupKey: null, backupAt: '2026-12-25T08:00:00.000Z', backupEntries: 3, backupFailedAt: '', sentCloud: 'demo-projekt' };
    expect(sanitizeGithubStore(full)).toEqual(full);
    expect(sanitizeGithubStore({ ...full, backup: undefined, backupKey: { key: {} }, backupAt: 'x' })).toMatchObject({ backup: true, backupKey: null, backupAt: '' });
    expect(sanitizeGithubStore({ ...full, problem: 'toString', calendar: 'ja' })).toMatchObject({ problem: '', calendar: false });
    expect(sanitizeGithubStore({ ...full, token: '' })).toEqual(EMPTY_GITHUB_STORE);
    expect(sanitizeGithubStore(null)).toEqual(EMPTY_GITHUB_STORE);
  });
});

describe('Zugriff', () => {
  it('schreiben, lesen, überschreiben, löschen (mit Umlauten)', async () => {
    expect(await client.readFile('Übung/a.txt')).toBe(null);
    await client.writeFile('Übung/a.txt', 'Schießstand ß', 'neu');
    await client.writeFile('Übung/a.txt', 'zwei', 'neu');
    expect(await client.readFile('Übung/a.txt')).toBe('zwei');
    await client.removeFile('Übung/a.txt', 'weg');
    await client.removeFile('Übung/a.txt', 'schon weg');
    expect(fake.files).toEqual({});
  });
  it('dazwischen geändert: einmal wiederholen, dann melden', async () => {
    fake.conflicts = 1;
    await client.writeFile('a', '1', 'x');
    expect(fake.files.a).toBe('1');
    fake.conflicts = 2;
    await expect(client.writeFile('a', '2', 'x')).rejects.toMatchObject({ code: 'busy' });
  });
  it('Fehler mit Ursache', async () => {
    const code = (c) => ({ code: c });
    await expect(createGithubClient({ ...fake, token: 'x' }, fake.fetch).check()).rejects.toMatchObject(code('key'));
    await expect(createGithubClient({ ...fake, repo: 'max/anderes' }, fake.fetch).readFile('a')).rejects.toMatchObject(code('missing'));
    await expect(createGithubClient(fake, () => Promise.reject(new TypeError('x'))).check()).rejects.toMatchObject(code('offline'));
    await expect(createGithubClient(fake, async () => new Response('API rate limit exceeded', { status: 403 })).check()).rejects.toMatchObject(code('limit'));
    await expect(createGithubClient(fake, async () => new Response('', { status: 502 })).check()).rejects.toMatchObject(code('busy'));
    fake.readOnly = true;
    await expect(client.writeFile('a', '1', 'x')).rejects.toMatchObject(code('denied'));
    expect(describeGithubProblem('denied')).toContain('Read and write');
    expect(describeGithubProblem('offline')).toBe('');
  });
});

describe('Verlauf', () => {
  it('Stände einer Datei, neuester zuerst, und Lesen eines älteren', async () => {
    await client.writeFile('a', 'eins', 'Backup: 1 Eintrag');
    await client.writeFile('b', 'anderes', 'x');
    await client.writeFile('a', 'zwei', 'Backup: 2 Einträge');
    const commits = await client.history('a');
    expect(commits.map(c => c.commit.message)).toEqual(['Backup: 2 Einträge', 'Backup: 1 Eintrag']);
    expect(await client.readFile('a', commits[1].sha)).toBe('eins');
  });
});

describe('Verbinden und Kalender', () => {
  it('öffentliches Repo: abgelehnt, nichts geschrieben', async () => {
    fake.isPrivate = false;
    await expect(connectRepo(client)).rejects.toMatchObject({ code: 'public' });
    expect(fake.files).toEqual({});
  });
  it('legt die Beschreibung einmal ab', async () => {
    await connectRepo(client);
    await connectRepo(client);
    expect(fake.log.filter(l => l.startsWith('PUT'))).toEqual(['PUT /contents/LIESMICH.md']);
  });
  it('neuer Link: alte Kopie weg, gleicher Link: nichts zu tun', async () => {
    fake.put(CALENDAR_FILE, 'alt');
    await sendCalendarUrl(client, URL_A);
    expect(JSON.parse(fake.files[CALENDAR_LINK_FILE])).toEqual({ url: URL_A });
    expect(fake.files[CALENDAR_FILE]).toBeUndefined();
    fake.put(CALENDAR_FILE, 'neu');
    await sendCalendarUrl(client, URL_A);
    expect(fake.files[CALENDAR_FILE]).toBe('neu');
  });
  it('jetzt holen: Zeitstempel startet den Zeitplan, die bisherige Kopie bleibt und kommt mit Kennung zurück', async () => {
    await sendCalendarUrl(client, URL_A);
    expect(await requestCalendarRun(client, URL_A, new Date('2026-12-26T10:00:00Z'))).toEqual({ sha: null, text: null }); // noch nie geholt
    fake.put(CALENDAR_FILE, 'alt');
    const before = await requestCalendarRun(client, URL_A, new Date('2026-12-26T11:00:00Z'));
    expect(JSON.parse(fake.files[CALENDAR_LINK_FILE])).toEqual({ url: URL_A, requestedAt: '2026-12-26T11:00:00.000Z' });
    expect(before).toEqual({ sha: await client.readSha(CALENDAR_FILE), text: 'alt' });
    fake.put(CALENDAR_FILE, 'neu');
    expect(await client.readSha(CALENDAR_FILE)).not.toBe(before.sha);
    await sendCalendarUrl(client, URL_A); // Zeitstempel zählt nicht als neuer Link
    expect(fake.files[CALENDAR_FILE]).toBe('neu');
  });
  it('jetzt holen mit anderem Link: legt ihn ab, die alte Kopie verschwindet', async () => {
    await sendCalendarUrl(client, URL_A);
    fake.put(CALENDAR_FILE, 'alt');
    const urlB = URL_A.replace('/a/', '/b/');
    expect(await requestCalendarRun(client, urlB)).toEqual({ sha: null, text: null });
    expect(JSON.parse(fake.files[CALENDAR_LINK_FILE])).toEqual({ url: urlB });
    expect(fake.files[CALENDAR_FILE]).toBeUndefined();
  });
  it('Link entfernt: GitHub holt nichts mehr, eine von Hand abgelegte termine.ics bleibt', async () => {
    await sendCalendarUrl(client, URL_A);
    fake.put(CALENDAR_FILE, 'von Hand');
    await sendCalendarUrl(client, '');
    expect(fake.files[CALENDAR_LINK_FILE]).toBeUndefined();
    expect(fake.files[CALENDAR_FILE]).toBe('von Hand');
  });
  it('Firebase-Konfiguration: nur bekannte Felder, einmal geschrieben; Fehlendes und Kaputtes: null', async () => {
    const config = { apiKey: 'demo-api-key-schiesstagebuch-0000', authDomain: 'demo-projekt.firebaseapp.com', projectId: 'demo-projekt', appId: '1:123456789:web:abcdef0123' };
    expect(await readCloudConfig(client)).toBe(null);
    await sendCloudConfig(client, config);
    await sendCloudConfig(client, config);
    expect(fake.log.filter(l => l.startsWith('PUT'))).toHaveLength(1);
    expect(await readCloudConfig(client)).toEqual(config);
    fake.put(CLOUD_FILE, JSON.stringify({ config: { ...config, password: 'x' } }));
    expect(await readCloudConfig(client)).toEqual(config);
    for (const bad of ['kaputt', 'null', '{"config":{"projectId":"demo-projekt"}}']) {
      fake.put(CLOUD_FILE, bad);
      expect(await readCloudConfig(client)).toBe(null);
    }
  });
  it('Zeitplan erkennen', async () => {
    expect(await hasSchedule(client)).toBe(false);
    fake.put(SCHEDULE_FILE, SCHEDULE_TEXT);
    expect(await hasSchedule(client)).toBe(true);
  });
});

describe('Vorausgefüllte Seiten und Zeitplan', () => {
  it('Adressen', () => {
    expect(new URL(NEW_REPO_URL).searchParams.get('visibility')).toBe('private');
    const token = new URL(NEW_TOKEN_URL).searchParams;
    expect([token.get('contents'), token.get('expires_in'), token.get('workflows')]).toEqual(['write', '366', null]);
    const schedule = new URL(newScheduleUrl('max/ablage'));
    expect(schedule.pathname).toBe('/max/ablage/new/HEAD');
    expect(schedule.searchParams.get('value')).toBe(SCHEDULE_TEXT);
    expect(schedule.href.length).toBeLessThan(7000); // GitHub nimmt nur Adressen bis rund 8 KB an
  });
  it('Zeitplan: täglich und bei neuem Link; der Link landet nur als Wert in der Befehlszeile', () => {
    expect(SCHEDULE_TEXT).toContain("- cron: '17 3 * * *'");
    expect(SCHEDULE_TEXT).toContain(`paths: ['${CALENDAR_LINK_FILE}'`);
    expect(SCHEDULE_TEXT).toContain('-- "$url"');
    expect(SCHEDULE_TEXT).toContain("--proto '=https'");
    expect(SCHEDULE_TEXT).not.toMatch(/\$\{\{|\t/);
  });
});
