// Arbeitsstand des Trefferbild-Dialogs: Kopie der Runden und Lagen eines Eintrags. Treffer setzen, verschieben,
// werten und aus einem Treffer-Link einsetzen; erst plotEditResult liefert die Werte für den Eintrag.
import { GROUP_HIT, MAX_ROUNDS, MAX_SHOTS_PER_ROUND } from './constants.js';
import { createEmptyRounds, getTargetPlan } from './model.js';
import { formatMm1 } from './format.js';
import { getRowLabel } from './scoring.js';
import { formatSpreadMoa } from './spread.js';
import {
  computeGroupStats, describeOffset, getPlotCaliberMm, getPlotFace, isSamePlotValue, MAX_PLOT_MM, MISS_TOKEN, missText, normalizeCaliberMm,
  normalizeShotPlots, scoreShot
} from './shotPlot.js';
import { getShotValueForMode } from './stats.js';

/*
 * edit = {
 *   face, ringMax,       Maße der Scheibe, Höchstwert; Rasterscheibe (face.kind 'grid', Wertungsart Streuung): keine Ringe, keine Grenzfälle
 *   distance             Distanz des Eintrags (Streukreis als Winkel)
 *   rounds, labels,      Werte je Runde und ihre Bezeichnungen („Runde 01“)
 *   shots,               Map 'r:s' → { r, s, x, y, manual, ok } – manual: Wert weicht von der Lage ab (von Hand gewählt),
 *                        ok: Grenzfall bestätigt (wird gespeichert); beide werden nicht neu gewertet
 *   round, selected,     gewählte Runde, gewählter Schuss (oder null)
 *   caliber, note        Kaliber (mm), Hinweis nach dem Import
 *   added                Runde angehängt (Scheibenkarte, alle Runden voll) – der Eintrag bekommt sie erst mit „Übernehmen“
 *   format               neuer Ablauf { roundsCount, shotsPerRound } aus dem Treffer-Link (Eintrag ohne Treffer)
 *   link                 nach dem Einsetzen aus einem Link: { rounds: Runden mit Treffern des Links, canGrow: Eintrag war leer,
 *                        shots, count: Ablauf davor, format, note, moved: Hinweis zur letzten Runde } – für fehlende Treffer
 * }
 */
const key = (r, s) => `${r}:${s}`;
const clampIndex = (i, list) => Math.max(0, Math.min(list.length - 1, i));
const roundLabel = (i) => getRowLabel({ kind: 'round', index: i + 1 }).long;

const isGrid = (edit) => edit.face.kind === 'grid';

// Wert an einer Stelle: auf der Rasterscheibe immer „T“, sonst Ringe und Grenzfall
const scoreAt = (edit, { x, y }) => (isGrid(edit) ? { token: GROUP_HIT, borderline: null, distance: Math.hypot(x, y) } : scoreShot(edit.face, x, y, edit.caliber));

/** Arbeitsstand aus einem Eintrag; null ohne Scheibe mit Maßen. */
export function createPlotEdit(state, round = 0) {
  const face = getPlotFace(state);
  if (!face) return null;
  const rounds = state.rounds.map(row => [...row]);
  const plan = getTargetPlan(state);
  const caliber = getPlotCaliberMm(state);
  // Treffer, deren Wert nicht zur Lage passt (Grenzfall von Hand entschieden), bleiben unverändert
  const shots = new Map(normalizeShotPlots(state.shotPlots, rounds).map(p => [
    key(p.r, p.s), { ...p, manual: face.kind !== 'grid' && !isSamePlotValue(face, scoreShot(face, p.x, p.y, caliber).token, rounds[p.r][p.s]), ok: p.ok === true }
  ]));
  return {
    face, ringMax: face.ringMax, distance: state.distance, rounds, shots, caliber, note: '', selected: null, round: clampIndex(round, rounds),
    labels: rounds.map((_, i) => getRowLabel(plan[i] || { kind: 'round', index: i + 1 }).long)
  };
}

export const getEditShot = (edit, s) => edit.shots.get(key(edit.round, s)) || null;

// Fehlschuss: 0 ohne Lage (kein Loch auf der Scheibe)
const isMiss = (edit, s) => edit.rounds[edit.round][s] === MISS_TOKEN && !getEditShot(edit, s);

const rescore = (edit, shot) => {
  if (!shot.manual && !shot.ok) edit.rounds[shot.r][shot.s] = scoreAt(edit, shot).token;
};

/** Grenzfall-Stand eines Treffers: 'open' (gelb, offen), 'ok' (grün, bestätigt oder von Hand gewählt), null = kein Grenzfall. */
export function getBorderStatus(edit, shot) {
  if (!shot || !scoreAt(edit, shot).borderline) return null;
  return shot.manual || shot.ok ? 'ok' : 'open';
}

// Alle Grenzfälle aller Runden in der Reihenfolge Runde, Schuss
const listBorders = (edit) => [...edit.shots.values()]
  .map(shot => ({ r: shot.r, s: shot.s, status: getBorderStatus(edit, shot) }))
  .filter(b => b.status)
  .sort((a, b) => a.r - b.r || a.s - b.s);

/** Nächsten offenen Grenzfall wählen (nach dem gewählten Treffer, sonst von vorn; auch in anderen Runden). false = keiner offen. */
export function selectNextBorder(edit) {
  const open = listBorders(edit).filter(b => b.status === 'open');
  if (!open.length) return false;
  const pos = edit.selected === null ? -1 : edit.selected;
  const next = open.find(b => b.r > edit.round || (b.r === edit.round && b.s > pos)) || open[0];
  edit.round = next.r;
  edit.selected = next.s;
  return true;
}

/** Schuss s der gewählten Runde an die Stelle { x, y } setzen (neu oder verschoben), werten und auswählen. */
export function placeShot(edit, s, { x, y }) {
  const shot = { r: edit.round, s, x, y, manual: false, ok: false };
  edit.shots.set(key(edit.round, s), shot);
  rescore(edit, shot);
  edit.selected = s;
}

const freeSlot = (edit, r) => edit.rounds[r].findIndex(v => !v);

const appendRound = (edit) => {
  edit.rounds.push(edit.rounds[0].map(() => ''));
  edit.labels.push(roundLabel(edit.rounds.length - 1));
  return edit.rounds.length - 1;
};

/**
 * Gewählte Runde voll: Platz für einen Treffer, den die KI nicht erkannt hat (Nutzer 2026-12-30, E1 A). Zuerst ein freies Feld in
 * den Runden des Links. War der Eintrag vorher leer, sonst ein Schuss mehr je Runde (alle Treffer in einer Runde) bzw. die nächste
 * leere oder eine neue Runde. Ergebnis: Runde mit freiem Feld oder -1.
 */
function makeRoom(edit) {
  const { link, rounds, round } = edit;
  if (!link || !link.rounds.includes(round)) return -1;
  const free = link.rounds.find(r => freeSlot(edit, r) >= 0);
  if (free !== undefined) return free;
  if (!link.canGrow) return -1;
  if (link.rounds.length === 1 && rounds[0].length < MAX_SHOTS_PER_ROUND) {
    rounds.forEach(row => row.push(''));
    return round;
  }
  let next = rounds.findIndex((row, i) => i > round && row.every(v => !v));
  if (next < 0 && rounds.length < MAX_ROUNDS) next = appendRound(edit);
  if (next >= 0) link.rounds.push(next);
  return next;
}

// Ablauf und Hinweis nach dem Ergänzen oder Löschen: gewachsen gegenüber dem Stand nach dem Einsetzen?
function syncGrowth(edit) {
  const { link, rounds } = edit;
  if (!link) return;
  const perRound = rounds[0].length;
  const wider = perRound - link.shots;
  const more = rounds.length - link.count;
  if (wider || more) edit.format = { roundsCount: rounds.length, shotsPerRound: perRound };
  else if (link.format) edit.format = link.format;
  else delete edit.format;
  const notes = [link.note];
  if (wider) notes.push(`${wider} Schuss ergänzt: ${rounds.length === 1 ? 'Die Runde' : 'Jede Runde'} hat jetzt ${perRound} Schuss.`);
  if (link.moved) notes.push(link.moved);
  edit.note = notes.join(' ');
}

// Erstes freies Feld für einen neuen Schuss oder -1 (Runde voll). Nach dem Einsetzen aus einem Link schafft makeRoom in einer
// vollen Runde Platz; die gewählte Runde kann dabei wechseln.
function takeSlot(edit) {
  const from = edit.round;
  const r = freeSlot(edit, from) >= 0 ? from : makeRoom(edit);
  if (r < 0) return -1;
  edit.round = r;
  if (edit.link) edit.link.moved = r === from ? '' : `${edit.labels[from]} ist voll, der Schuss steht in ${edit.labels[r]}.`;
  return freeSlot(edit, r);
}

/**
 * Neuen Treffer auf das erste freie Feld: 'added', 'full' (Runde voll) oder 'outside' (zu weit neben der Scheibe). */
export function addShot(edit, p) {
  if (Math.abs(p.x) > MAX_PLOT_MM || Math.abs(p.y) > MAX_PLOT_MM) return 'outside';
  const s = takeSlot(edit);
  if (s < 0) return 'full';
  placeShot(edit, s, p);
  syncGrowth(edit);
  return 'added';
}

/** Fehlschuss (0 ohne Lage, Nutzer 2026-12-30) auf das erste freie Feld: 'added' oder 'full'. */
export function addMiss(edit) {
  const s = takeSlot(edit);
  if (s < 0) return 'full';
  edit.rounds[edit.round][s] = MISS_TOKEN;
  edit.selected = s;
  syncGrowth(edit);
  return 'added';
}

// Beim Ergänzen gewachsenen Ablauf nach dem Löschen wieder verkleinern, damit kein leeres Feld bleibt
function shrinkAfterRemove(edit, s) {
  const { link, rounds, round } = edit;
  const others = rounds.filter((_, i) => i !== round);
  if (rounds[0].length > link.shots && others.every(row => !row[row.length - 1])) {
    others.forEach(row => row.pop());
    rounds[round].splice(s, 1);
    const later = [...edit.shots.values()].filter(shot => shot.r === round && shot.s > s).sort((a, b) => a.s - b.s);
    later.forEach(shot => {
      edit.shots.delete(key(round, shot.s));
      shot.s -= 1;
      edit.shots.set(key(round, shot.s), shot);
    });
  }
  while (rounds.length > link.count && rounds[rounds.length - 1].every(v => !v)) {
    rounds.pop();
    edit.labels.pop();
    link.rounds = link.rounds.filter(r => r < rounds.length);
  }
  edit.round = clampIndex(round, rounds);
}

export function removeSelected(edit) {
  const s = edit.selected;
  if (s === null) return;
  edit.rounds[edit.round][s] = '';
  edit.shots.delete(key(edit.round, s));
  edit.selected = null;
  if (!edit.link) return;
  edit.link.moved = '';
  shrinkAfterRemove(edit, s);
  syncGrowth(edit);
}

/** Stand eines Treffers der gewählten Runde vor dem Ziehen; restoreShot stellt ihn wieder her (Ziehen wurde zum Zoomen). */
export const snapshotShot = (edit, s) => ({ shot: { ...getEditShot(edit, s) }, token: edit.rounds[edit.round][s], selected: edit.selected });

export function restoreShot(edit, { shot, token, selected }) {
  edit.shots.set(key(shot.r, shot.s), shot);
  edit.rounds[shot.r][shot.s] = token;
  edit.selected = selected;
}

/** Schuss aus- bzw. abwählen (nur Treffer mit Lage und Fehlschüsse). */
export function toggleSelected(edit, s) {
  edit.selected = (getEditShot(edit, s) || isMiss(edit, s)) && edit.selected !== s ? s : null;
}

/**
 * Wert des gewählten Treffers von Hand (Grenzfall): gilt als bestätigt, danach ist der nächste offene Grenzfall gewählt.
 * Ergebnis: 'next' (weiter zum nächsten), 'done' (das war der letzte offene, Auswahl bleibt), 'stay' (keiner offen, Auswahl bleibt).
 */
export function chooseToken(edit, token) {
  const shot = getEditShot(edit, edit.selected);
  if (!shot) return 'stay';
  const wasOpen = getBorderStatus(edit, shot) === 'open';
  shot.manual = !isSamePlotValue(edit.face, scoreShot(edit.face, shot.x, shot.y, edit.caliber).token, token);
  shot.ok = true;
  edit.rounds[shot.r][shot.s] = token;
  if (selectNextBorder(edit)) return 'next';
  return wasOpen ? 'done' : 'stay';
}

export function changeRound(edit, step) {
  const next = clampIndex(edit.round + step, edit.rounds);
  if (next === edit.round) return;
  edit.round = next;
  edit.selected = null;
}

export function setCaliber(edit, value) {
  edit.caliber = normalizeCaliberMm(value);
  edit.shots.forEach(shot => rescore(edit, shot));
}

/**
 * Treffer der gewählten Runde, der p am nächsten liegt (höchstens 7 % des Bildausschnitts R, mindestens das Loch selbst), sonst null:
 * je stärker gezoomt, desto näher lässt sich daneben setzen. preferSelected (Ziehen): der ausgewählte hat Vorrang.
 */
export function findShotAt(edit, p, R, { preferSelected = false } = {}) {
  const reach = Math.max(edit.caliber / 2, R * 0.07);
  const selected = preferSelected && edit.selected !== null ? getEditShot(edit, edit.selected) : null;
  if (selected && Math.hypot(selected.x - p.x, selected.y - p.y) <= reach) return selected.s;
  let best = null;
  edit.shots.forEach(shot => {
    if (shot.r !== edit.round) return;
    const d = Math.hypot(shot.x - p.x, shot.y - p.y);
    if (d <= reach && (!best || d < best.d)) best = { s: shot.s, d };
  });
  return best ? best.s : null;
}

/**
 * Treffer aus einem Link (parseShotLink) einsetzen: Serie aus dem Link, sonst die erste leere Runde, sonst activeRound.
 * Vorhandene Treffer dieser Runde werden ersetzt. Passen nicht alle hinein, folgen die nächsten leeren Runden (Treffer
 * anderer Runden bleiben immer); edit.note nennt, was zu prüfen ist.
 * addRound: fehlen leere Runden, neue anhängen (bis MAX_ROUNDS; nur mit Scheibenkarte); intro: Text vor dem Hinweis.
 * format: { roundsCount, shotsPerRound } – neuer Ablauf für einen Eintrag ohne Treffer (planLinkFormat), erst mit
 * „Übernehmen“ im Eintrag.
 */
export function insertLinkShots(edit, { shots, ringMax, caliberMm, series, dropped, extra = 0 }, { activeRound = 0, targetName = '', addRound = false, intro = '', format = null } = {}) {
  if (format) {
    edit.rounds = createEmptyRounds(format.roundsCount, format.shotsPerRound);
    edit.labels = edit.rounds.map((_, i) => roundLabel(i));
    edit.shots.clear();
    edit.format = { roundsCount: format.roundsCount, shotsPerRound: format.shotsPerRound };
  }
  const { rounds } = edit;
  const canGrow = !rounds.some(row => row.some(Boolean));
  const planned = rounds.length;
  const notes = [];
  const addRow = () => {
    edit.added = true;
    return appendRound(edit);
  };
  if (caliberMm) edit.caliber = caliberMm;
  if (ringMax && !isGrid(edit) && ringMax !== edit.ringMax) {
    notes.push(`Wertung bis ${ringMax} aus dem Link nicht übernommen. Es gilt „${targetName}“ (bis ${edit.ringMax}).`);
  }
  const isEmpty = (row) => row.every(v => !v);
  let r;
  if (series && series <= rounds.length) {
    r = series - 1;
  } else {
    r = rounds.findIndex(isEmpty);
    if (r < 0 && addRound && rounds.length < MAX_ROUNDS) r = addRow();
    if (r < 0) r = clampIndex(activeRound, rounds);
    if (series && series !== r + 1) notes.push(`Serie ${series} gibt es im Ablauf nicht (${planned} Runden).`);
  }
  if (rounds[r].some(Boolean)) notes.push(`${edit.labels[r]} enthält bereits Treffer. Sie werden ersetzt.`);

  // Runden für die Treffer: die gewählte, dann die nächsten leeren (mit Karte auch neue)
  const used = [r];
  let room = rounds[r].length;
  for (let i = r + 1; room < shots.length && i < rounds.length; i++) {
    if (isEmpty(rounds[i])) { used.push(i); room += rounds[i].length; }
  }
  while (room < shots.length && addRound && rounds.length < MAX_ROUNDS) {
    used.push(addRow());
    room += rounds[0].length;
  }
  let next = 0;
  used.forEach(i => {
    const row = rounds[i];
    row.forEach((_, s) => { row[s] = ''; edit.shots.delete(key(i, s)); });
    edit.round = i;
    shots.slice(next, next + row.length).forEach((p, s) => placeShot(edit, s, p));
    next += row.length;
  });
  const placed = Math.min(shots.length, room);
  const total = shots.length + extra;
  const size = rounds[r].length;
  if (total > placed) {
    notes.push(`${total} Treffer erkannt, ${placed} übernommen. Für ${total - placed} ist im Ablauf (${rounds.length} Runden × ${size} Schuss) keine leere Runde mehr frei.`);
  } else if (used.length === 1 && shots.length < size) {
    notes.push(`${shots.length} von ${size} Schuss erkannt.`);
  }
  if (used.length > 1) {
    notes.push(`Die Reihenfolge im Link sagt nichts über die Serien: Die Aufteilung auf die Runden ist willkürlich. ${isGrid(edit)
      ? 'Das Trefferbild stimmt, der Streukreis je Runde nur, wenn ihre Treffer zusammengehören.' : 'Summe, Trefferbild und Streuung stimmen.'}`);
  }
  if (dropped) notes.push(`${dropped} ungültige Angabe(n) im Link übersprungen.`);

  edit.round = r;
  edit.selected = null;
  const where = used.length === 1 ? edit.labels[r] : `${edit.labels[r]} bis ${edit.labels[used[used.length - 1]]} (${used.length} Runden)`;
  edit.note = [intro, `Treffer für ${where} aus dem Link geladen. Bitte prüfe sie und tippe auf „Übernehmen“.`, ...notes].filter(Boolean).join(' ');
  edit.link = { rounds: used, canGrow, shots: size, count: rounds.length, format: edit.format || null, note: edit.note, moved: '' };
}

const sumRings = (edit, row) => row.reduce((a, t) => a + (getShotValueForMode(t, 'rings', '', edit.ringMax) || 0), 0);

// „Streukreis 17 mm (0,6 MOA)“, unter 2 Treffern „Streukreis ab 2 Treffern“
function describeSpread(edit, group) {
  if (!group || group.count < 2) return 'Streukreis ab 2 Treffern';
  const moa = formatSpreadMoa(edit, group.spread);
  return `Streukreis ${Math.round(group.spread)} mm${moa ? ` (${moa})` : ''}`;
}

/**
 * Was der Dialog zeigt: alle Treffer für die Scheibe (andere Runden 'other', Grenzfälle 'border'), Gruppe der
 * gewählten Runde, mittlerer Treffpunkt (ab 2 Treffern) und die Textzeile mit Ringen, Treffpunkt und Streuung
 * (Rasterscheibe: Streukreis statt Ringen).
 */
export function describePlotEdit(edit) {
  const all = [...edit.shots.values()];
  const group = computeGroupStats(all.filter(shot => shot.r === edit.round));
  const isGroup = Boolean(group) && group.count >= 2;
  const shots = all.map((shot) => {
    const { r, s, x, y } = shot;
    if (r !== edit.round) return { x, y, kind: 'other' };
    const border = getBorderStatus(edit, shot) === 'open';
    return { x, y, kind: border ? 'border' : 'active', selected: s === edit.selected, label: String(s + 1), slot: s };
  });
  const row = edit.rounds[edit.round];
  const borders = shots.filter(shot => shot.kind === 'border').length;
  const openTotal = listBorders(edit).filter(b => b.status === 'open').length;
  const stats = [`${edit.labels[edit.round]}: ${isGrid(edit) ? describeSpread(edit, group) : `${sumRings(edit, row)} Ringe`}`];
  const misses = row.filter((_, s) => isMiss(edit, s)).length;
  if (misses) stats.push(missText(misses));
  if (isGroup) stats.push(`Treffpunkt ${describeOffset(group.meanX, group.meanY)}`);
  if (isGroup && !isGrid(edit)) stats.push(`Streuung ${Math.round(group.spread)} mm`);
  if (borders) stats.push(`⚠ ${borders} ${borders === 1 ? 'Grenzfall' : 'Grenzfälle'} offen (gelb)`);
  return {
    title: `${edit.labels[edit.round]} (${row.filter(Boolean).length}/${row.length})`,
    // Stand je Feld der Runde für die Kacheln: Grenzfall 'open' | 'ok', Fehlschuss 'miss' oder null
    slots: row.map((_, s) => (isMiss(edit, s) ? 'miss' : getBorderStatus(edit, getEditShot(edit, s)))),
    openTotal,
    shots, group, mean: isGroup ? { x: group.meanX, y: group.meanY } : null,
    stats: stats.join(' · ')
  };
}

/** Der gewählte Schuss als Text, dazu die Werte zur Auswahl beim Grenzfall; null ohne Auswahl. */
export function describeSelected(edit) {
  if (edit.selected !== null && isMiss(edit, edit.selected)) {
    return { token: MISS_TOKEN, text: `Schuss ${edit.selected + 1}: Fehlschuss (0), kein Loch auf der Scheibe`, options: [] };
  }
  const shot = edit.selected === null ? null : getEditShot(edit, edit.selected);
  if (!shot) return null;
  const token = edit.rounds[shot.r][shot.s];
  const { distance, borderline } = scoreAt(edit, shot);
  const info = [`Schuss ${shot.s + 1}${isGrid(edit) ? '' : `: ${token || '–'}`}`, `${formatMm1(distance)} mm von der Mitte`];
  if (borderline) info.push(`${formatMm1(borderline.gap)} mm an der Linie ${borderline.options.join('/')}`);
  const borders = borderline ? listBorders(edit) : [];
  const index = borders.findIndex(b => b.r === shot.r && b.s === shot.s);
  if (index >= 0) info.push(`Grenzfall ${index + 1} von ${borders.length}`);
  if (shot.manual) info.push('manuell gewählt');
  else if (borderline && shot.ok) info.push('bestätigt');
  return { token, text: info.join(' · '), options: borderline ? borderline.options : [] };
}

/** Werte für den Eintrag und das nächste freie Feld (erst in der gewählten Runde, dann in der ersten mit Platz). */
export function plotEditResult(edit) {
  const { rounds } = edit;
  // ok nur bei Grenzfällen speichern, sonst bliebe ein bedeutungsloses Kennzeichen im Eintrag
  const shotPlots = normalizeShotPlots([...edit.shots.values()].map(shot => ({ ...shot, ok: shot.ok && getBorderStatus(edit, shot) !== null })), rounds);
  const freeIn = (r) => rounds[r].findIndex(v => !v);
  const open = freeIn(edit.round) >= 0 ? edit.round : rounds.findIndex(row => row.some(v => !v));
  return {
    fields: {
      rounds, ...(edit.format || {}), ...(edit.added ? { roundsCount: rounds.length } : {}), shotPlots, plotCaliberMm: shotPlots.length ? edit.caliber : ''
    },
    next: open >= 0 ? { round: open, shot: freeIn(open) } : { round: edit.round, shot: 0 }
  };
}
