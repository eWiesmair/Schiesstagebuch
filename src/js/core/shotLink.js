// Treffer per Link übernehmen (z. B. aus einer Fotoauswertung in einer KI-App):
//   …/Schiesstagebuch.html#treffer?v=1&scheibe=praezision&max=11&kal=9&serie=2&t=-12.5,30;40,-5;3,-8
// scheibe: Kürzel einer Scheibe aus den Stammdaten (praezision, duell, lp …); eine Rasterscheibe öffnet einen Eintrag mit der Wertung „Streuung“;
// max (optional): Höchstwert der Wertung (z. B. 11 = Innenzehner zählt 11) – wählt den Wertungsmodus zur Scheibe.
// t: Treffer als „x,y“ in mm ab Scheibenmitte (x rechts, y oben), mit „;“ getrennt.
// karte (optional): Kürzel der Scheibenkarte neben der Scheibe (core/cards.js) – bestimmt den Eintrag;
// datum (optional): Tag des Fotos (JJJJ-MM-TT), sonst heute.
// Die Daten stehen nach dem „#“ und werden daher nicht an den Server übertragen.
import { MAX_RING_MAX, MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MIN_RING_MAX } from './constants.js';
import { isPhotoMode, normalizeCardCode, resolveCard } from './cards.js';
import { createNewEditorState, pickTemplateFields } from './model.js';
import { applyTargetToState } from './profiles.js';
import { isShootingSession } from './sessionType.js';
import { getPlotFace, MAX_PLOT_MM, normalizeCaliberMm, ringRadius } from './shotPlot.js';
import { getRoundsCount, getShotsPerRound, isGroup } from './scoring.js';
import {
  defaultTargets, describeScoring, getTargetGeometry, gridTargets, isGridTarget, ringTargets, scoringOptions, targetCodeFromName
} from './targets.js';
import { cleanText, formatMm1, formatShortDate, isIsoDate, plural } from './format.js';
import { parseDecimal } from './util.js';

const SHOT_LINK_PREFIX = '#treffer';
const SHOT_LINK_VERSION = 1;
// Höchstens so viele Treffer, wie in einen Eintrag passen (20 Runden × 30 Schuss); der Rest zählt als „extra“
const MAX_LINK_SHOTS = MAX_ROUNDS * MAX_SHOTS_PER_ROUND;

// Andere Schreibweisen der Kürzel der Vorlagen
const CODE_ALIASES = {
  praezision: 'praezision', precision: 'praezision', p: 'praezision',
  duell: 'duell', duel: 'duell', d: 'duell',
  lp: 'lp', luftpistole: 'lp', lupi: 'lp'
};

/** Kürzel der Scheibe aus dem Link (scheibe=…): bekannte Schreibweisen vereinheitlicht, sonst wie in den Stammdaten. */
function normalizeLinkCode(raw) {
  const code = targetCodeFromName(raw);
  return CODE_ALIASES[code] || code;
}

export function isShotLink(hash) {
  return typeof hash === 'string' && hash.toLowerCase().startsWith(SHOT_LINK_PREFIX);
}

/**
 * Treffer-Link aus eingefügtem Text holen (ganze Adresse, nur „#treffer?…“ oder „treffer?…“, auch mitten in
 * einer KI-Antwort). Liefert „#treffer?…“ oder ''.
 */
export function extractShotLink(text) {
  const find = (src) => {
    const m = String(src || '').replace(/&amp;/gi, '&').match(/#?treffer\?[^\s`'"<>()[\]]+/i);
    return m ? `#${m[0].replace(/^#/, '')}`.replace(/[.,;:!]+$/, '') : '';
  };
  const direct = find(text);
  if (direct) return direct;
  // Adresse in einer Weiterleitung (…?q=https%3A…%23treffer%3Fv%3D1…) steckt kodiert drin
  try {
    return find(decodeURIComponent(String(text || '')));
  } catch {
    return '';
  }
}

/**
 * Link-Teil nach „#“ auslesen. Ergebnis:
 * { ok: true, code: Kürzel der Scheibe | '', ringMax: Zahl | null, caliberMm: Zahl | null, series: 1… | null,
 *   shots: [{ x, y }], dropped: ungültige Angaben, extra?: Treffer über MAX_LINK_SHOTS, card?: Kürzel der Scheibenkarte,
 *   date?: Tag des Fotos (ungeprüft, siehe getLinkDay) }
 * oder { ok: false, error: 'Text' }.
 */
export function parseShotLink(hash) {
  if (!isShotLink(hash)) return { ok: false, error: 'Kein Treffer-Link.' };
  const query = String(hash).slice(SHOT_LINK_PREFIX.length).replace(/^[?&/]+/, '');
  let params;
  try {
    params = new URLSearchParams(query);
  } catch {
    return { ok: false, error: 'Der Treffer-Link ist beschädigt.' };
  }
  const version = Number(params.get('v') || SHOT_LINK_VERSION);
  if (version > SHOT_LINK_VERSION) return { ok: false, error: 'Der Treffer-Link stammt aus einer neueren App-Version. Bitte aktualisiere die App.' };

  const code = normalizeLinkCode(params.get('scheibe'));
  const kal = params.get('kal');
  const caliberMm = Number.isFinite(parseDecimal(kal)) ? normalizeCaliberMm(kal) : null;
  const maxNum = Number(params.get('max'));
  const ringMax = Number.isInteger(maxNum) && maxNum >= MIN_RING_MAX && maxNum <= MAX_RING_MAX ? maxNum : null;
  const serieNum = Number(params.get('serie'));
  const series = Number.isInteger(serieNum) && serieNum >= 1 && serieNum <= MAX_ROUNDS ? serieNum : null;

  const shots = [];
  let dropped = 0;
  let extra = 0;
  String(params.get('t') || '').split(/[;|_]/).map(s => s.trim()).filter(Boolean).forEach(pair => {
    const m = pair.match(/^(-?\d+(?:\.\d+)?)\s*[,:/]\s*(-?\d+(?:\.\d+)?)$/);
    const x = m ? Number(m[1]) : NaN;
    const y = m ? Number(m[2]) : NaN;
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > MAX_PLOT_MM || Math.abs(y) > MAX_PLOT_MM) {
      dropped += 1;
      return;
    }
    if (shots.length >= MAX_LINK_SHOTS) {
      extra += 1;
      return;
    }
    shots.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  });
  if (!shots.length) return { ok: false, error: 'Der Treffer-Link enthält keine gültigen Treffer.' };
  const card = normalizeCardCode(params.get('karte'));
  const date = cleanText(params.get('datum'), 20);
  return { ok: true, code, ringMax, caliberMm, series, shots, dropped, ...(extra ? { extra } : {}), ...(card ? { card } : {}), ...(date ? { date } : {}) };
}

/* ------------------------------- Eintrag für den Import ------------------------------- */

/** Ist der Link für eine Rasterscheibe (Kürzel nur bei Rasterscheiben)? Er gehört zu einem Eintrag mit der Wertung „Streuung“ (Nutzer 2027-01-02, E6 A). */
export const isGridLink = (link, targets = []) => Boolean(link && link.code)
  && targets.some(t => isGridTarget(t) && t.code === link.code) && !ringTargets(targets).some(t => t.code === link.code);

const hasHits = (state) => (state.rounds || []).some(row => row.some(Boolean));

// Scheibe und Punkte passend zum Link (Kürzel, Höchstwert) setzen – über einen Wertungsmodus mit
// dieser Scheibe, sonst direkt. Ohne passenden Höchstwert gelten die Punkte des Eintrags. Ohne eigene Scheibe dieser Art (z. B. neue App ohne Scheiben) gilt die eingebaute
// Vorlage – sie steckt dann nur im Eintrag, Stammdaten werden nicht angelegt. Sonst bleibt der Eintrag unverändert.
function setLinkTarget(state, { code, ringMax }, targets, profiles) {
  const current = getPlotFace(state) ? state.target : null;
  const wanted = code || (current && current.code) || 'praezision';
  const optionFor = (t) => (ringMax && !isGridTarget(t) ? scoringOptions(t).find(o => o.ringMax === ringMax) : null);
  const find = (list) => {
    const fit = list.filter(t => t.code === wanted).sort((a, b) => (current ? (b.id === current.id) - (a.id === current.id) : 0));
    return fit.find(optionFor) || fit[0] || null;
  };
  const target = find(ringTargets(targets)) || find(gridTargets(targets)) || find(defaultTargets());
  if (!target) return;
  const { innerScoring } = optionFor(target) || (current && current.id === target.id ? state : { innerScoring: '' });
  applyTargetToState(state, target, { innerScoring, profiles, targets });
}

/**
 * Passen Treffer aus einem Link in diesen Eintrag? Heute, mit Ablauf und Scheibe. Hat er schon Treffer, muss auch die Wertung zur
 * Scheibe im Link passen: Ringe und Streuung stehen nie im selben Eintrag.
 */
export function acceptsLinkShots(state, today, link = null, targets = []) {
  if (!isShootingSession(state) || !state.withFormat || !getPlotFace(state) || state.date !== today) return false;
  return !link || !link.code || !hasHits(state) || isGroup(state) === isGridLink(link, targets);
}

/**
 * Eintrag für den Import: den offenen fortsetzen (derselbe state, siehe acceptsLinkShots), sonst ein neuer mit denselben
 * Einstellungen. Scheibe/Wertung aus dem Link nur, solange der Eintrag noch keine Treffer hat.
 */
export function prepareStateForLink(state, link, { targets = [], profiles = [], sensor = false, today }) {
  const fits = (s) => getPlotFace(s) && (!link.code || (s.target.code === link.code && isGroup(s) === isGridLink(link, targets)))
    && (!link.ringMax || isGroup(s) || s.ringMax === link.ringMax);
  const next = acceptsLinkShots(state, today, link, targets) ? state : createNewEditorState({
    ...pickTemplateFields(state, { sensor }), date: today, sessionType: isShootingSession(state) ? state.sessionType : 'training', withFormat: true
  });
  if (!fits(next) && !hasHits(next)) setLinkTarget(next, link, targets, profiles);
  return next;
}

/**
 * Mehr Treffer als Schuss je Runde in einem Eintrag ohne Treffer: Ablauf zur Wahl (Nutzer 2026-12-29), sonst null.
 * Ergebnis: { count: Treffer, perRound: Schuss je Runde jetzt, group?: Wertung „Streuung“, options: [{ roundsCount, shotsPerRound, lost }] } –
 * zuerst „erhöhen“ (so viele Schuss wie Treffer, höchstens 30), dann „bleiben“; die Rundenzahl genau so groß wie nötig
 * (ab der Serie aus dem Link, höchstens 20), lost: Treffer, die auch dann nicht hineinpassen.
 */
export function planLinkFormat(state, { shots, series, extra = 0 }) {
  if (!getPlotFace(state) || hasHits(state)) return null;
  const perRound = getShotsPerRound(state);
  const count = shots.length + extra;
  if (shots.length <= perRound) return null;
  const start = series ? series - 1 : 0;
  const option = (shotsPerRound) => {
    const roundsCount = Math.min(MAX_ROUNDS, start + Math.ceil(shots.length / shotsPerRound));
    return { roundsCount, shotsPerRound, lost: Math.max(0, count - (roundsCount - start) * shotsPerRound) };
  };
  const bigger = Math.min(shots.length, MAX_SHOTS_PER_ROUND);
  const options = bigger > perRound ? [option(bigger), option(perRound)] : [option(perRound)];
  // Nur „bleiben“ und nichts ändert sich: keine Frage
  if (options.length === 1 && options[0].roundsCount === getRoundsCount(state)) return null;
  return { count, perRound, ...(isGroup(state) ? { group: true } : {}), options };
}

/** Texte der Frage zu planLinkFormat: { title, message, choices: [{ label, format }] } (erste Wahl = Empfehlung). */
export function describeLinkFormat({ count, perRound, group = false, options }) {
  const choices = options.map(o => {
    const rounds = plural(o.roundsCount, 'Runde', 'Runden');
    const lost = o.lost ? `, ${o.lost} Treffer fehlen` : '';
    const verb = o.shotsPerRound === perRound ? `Bei ${o.shotsPerRound} Schuss bleiben` : `Auf ${o.shotsPerRound} Schuss erhöhen`;
    return { label: `${verb} (${rounds}${lost})`, format: { roundsCount: o.roundsCount, shotsPerRound: o.shotsPerRound } };
  });
  return {
    title: 'Mehr Treffer als Schuss je Runde',
    message: `Der Link enthält ${count} Treffer, eine Runde hat ${perRound} Schuss. Wie viele Schuss soll eine Runde haben?\n\n`
      + 'Die Treffer werden der Reihe nach auf die Runden verteilt. '
      + (group ? 'Der Streukreis je Runde stimmt nur, wenn alle Treffer einer Runde auch zusammengehören.' : 'Die Aufteilung ist willkürlich, Summe, Trefferbild und Streuung stimmen.'),
    choices
  };
}

/**
 * Tag, zu dem die Treffer gehören: „datum“ aus dem Link, sonst heute. Kein gültiges Datum oder in der Zukunft → heute.
 * note: was dazu im Trefferbild stehen soll ('' = Treffer von heute).
 */
export function getLinkDay(link, today) {
  const raw = link.date;
  if (!raw || raw === today) return { day: today, note: '' };
  const time = isIsoDate(raw) ? Date.parse(`${raw}T00:00:00Z`) : NaN;
  const valid = Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === raw && raw < today;
  if (valid) return { day: raw, note: `Eintrag vom ${formatShortDate(raw)}.` };
  return { day: today, note: `Datum „${raw}“ aus dem Link ist ungültig. Die Treffer werden dem heutigen Tag zugeordnet.` };
}

/* ------------------------------- Link und Auftrag für die KI-App ------------------------------- */

/** Link bauen (Tests, Anleitung). base: Adresse der App ohne „#“. */
export function buildShotLink(base, { code = 'praezision', ringMax = null, caliberMm = null, series = null, shots = [], card = '', date = '' } = {}) {
  const parts = [`v=${SHOT_LINK_VERSION}`, `scheibe=${normalizeLinkCode(code) || 'praezision'}`];
  if (ringMax) parts.push(`max=${ringMax}`);
  if (caliberMm) parts.push(`kal=${caliberMm}`);
  if (series) parts.push(`serie=${series}`);
  if (card) parts.push(`karte=${normalizeCardCode(card)}`);
  if (date) parts.push(`datum=${date}`);
  parts.push(`t=${shots.map(p => `${p.x},${p.y}`).join(';')}`);
  return `${base}${SHOT_LINK_PREFIX}?${parts.join('&')}`;
}

/** Eine Zeile je Kürzel: Aufbau, Radien und mögliche Wertungen (max) der Scheibe mit diesem Kürzel. */
function describeTargetsForPhoto(targets) {
  const groups = new Map();
  targets.forEach(t => {
    if (!groups.has(t.code)) groups.set(t.code, []);
    groups.get(t.code).push(t);
  });
  return [...groups.entries()].map(([code, list]) => {
    const t = list[0];
    const geo = getTargetGeometry(t);
    const black = t.blackFrom ? `schwarzer Spiegel ${t.blackFrom}–${t.rings}` : 'ohne schwarzen Spiegel';
    const inner = t.innerDiameter > 0 ? `, innen ${t.innerLabel === 'Innenzehner' ? 'Innenzehner' : `unbeschriftete ${t.innerLabel}`}` : '';
    const radii = [];
    if (geo.rX > 0) radii.push(`${t.innerLabel} ${formatMm1(geo.rX)} mm`);
    radii.push(`${t.rings} = ${formatMm1(geo.rTop)} mm`);
    if (t.blackFrom && t.blackFrom < t.rings) radii.push(`${t.blackFrom} = ${formatMm1(ringRadius(geo, t.blackFrom))} mm (Rand des Spiegels)`);
    if (t.rings > 1) radii.push(`jeder weitere Ring +${formatMm1(geo.step)} mm`, `1 = ${formatMm1(ringRadius(geo, 1))} mm`);
    const scorings = scoringOptions(t).map(o => `${describeScoring(t, o)} (max=${o.ringMax})`).join(', ');
    return `- ${code} („${list.map(x => x.name).join('“, „')}“): Ringe 1–${t.rings}${inner}, ${black}. ${radii.join(' · ')}. Grenzfall unter ${formatMm1(geo.border)} mm. Wertungen: ${scorings}.`;
  }).join('\n');
}

// Rasterscheiben (Wertung „Streuung“ und Fleck-Assistent, Nutzer 2027-01-02, E5 A): Aufbau und Maße, keine Ringe
function describeGridsForPhoto(grids) {
  const mm = (n) => `${formatMm1(n)} mm`;
  const list = grids.map(t => {
    const bold = t.boldEvery > 1 ? `, dicke Linien alle ${mm(t.stepMm * t.boldEvery)} und durch die Mitte` : ', dicke Linien durch die Mitte';
    const mid = [
      t.diamondMm > 0 ? `schwarze Raute (Spitzen ${mm(t.diamondMm / 2)} ab der Mitte)` : '',
      t.diamondInnerMm > 0 ? `weiße Innenraute (Spitzen ${mm(t.diamondInnerMm / 2)})` : '',
      t.ringMm > 0 ? `weißer Ring (Radius ${mm(t.ringMm / 2)})` : ''
    ].filter(Boolean).join(', ');
    return `- ${t.code} („${t.name}“): keine Ringe. Karoraster bis ${mm(t.halfMm)} ab der Mitte, Linien alle ${mm(t.stepMm)}${bold}.${mid ? ` In der Mitte: ${mid}.` : ''} Die Mitte ist die Kreuzung der dicken Mittellinien.`;
  }).join('\n');
  return `

# Rasterscheiben
${list}
Bei einer Rasterscheibe bestimmst du Mitte und Maßstab an den Rasterlinien. In der Liste steht statt des Rings „Raster“, Summe und max entfallen, kein ⚠.`;
}

// Karten von IPSC und Fallscheiben haben keine Scheibe zum Auswerten
const isPhotoCard = (card, profiles) => isPhotoMode((profiles.find(p => p.id === card.profileId) || {}).mode || 'rings');

// Abschnitt über die Scheibenkarten: Kürzel mit der Scheibe der Karte (ohne Waffe und Stand – die kennt nur die App)
function describeCardsForPhoto(cards, profiles, targets) {
  const list = cards.map(c => {
    const { target } = resolveCard(c, { profiles, targets });
    return `${c.name}${target ? ` (scheibe=${target.code})` : ''}`;
  }).join(', ');
  // Zusätze (core/keyExtras.js): zweite Zeile unter dem Kürzel, beginnt mit „/“
  const extras = cards.some(c => c.name.includes('/'))
    ? ' Unter dem Kürzel kann eine zweite, kleinere Zeile stehen, die mit / beginnt (z. B. /KH=LI/AV=BP). Sie gehört zum Kürzel: Hänge sie ohne Leerzeichen direkt an. Der Text neben dem QR-Code gehört nicht dazu.'
    : '';
  return `

# Scheibenkarte
Neben der Scheibe kann eine weiße Karte mit QR-Code und großem Kürzel liegen. Lies das gedruckte Kürzel, nicht den QR-Code, und übernimm es genau so, wie du es liest.${extras} Meine Karten: ${list}. Ist keine Karte da oder ist sie nicht lesbar, sag das und lass karte weg. Rate nie. Die Karte ist kein Treffer.`;
}

/**
 * Auftrag für die KI-App (feste Anweisung), damit die Antwort einen passenden Link enthält.
 * targets: Scheiben aus den Stammdaten (ohne Angabe die Vorlagen).
 * cards: Scheibenkarten, genannt werden die mit Ring- oder Rasterscheibe (ohne solche entfällt der Teil dazu); profiles: Wertungsmodi der Karten.
 */
export function buildPhotoInstructions(appUrl, targets = defaultTargets(), allCards = [], profiles = []) {
  const cards = allCards.filter(c => isPhotoCard(c, profiles));
  const grids = gridTargets(targets);
  return `# Aufgabe
Du bist die Trefferauswertung für mein Schießtagebuch. Ich schicke dir Fotos von ${grids.length ? 'Zielscheiben (Ringscheiben und Rasterscheiben)' : 'Pistolen-Zielscheiben'}. Du bestimmst die Lage jedes neuen Treffers und antwortest mit einer kurzen Liste und einem Link, der die Treffer in die App übernimmt.
Genauigkeit geht vor Vollständigkeit: Erfinde nie einen Treffer. Was du nicht sicher erkennst, nennst du.

# Was ich dir schicke
Ein Foto je Serie, oft mit kurzen Angaben, zum Beispiel:
- „Serie 2, 9 mm, 5 Schuss“
- „bis 11“ (Höchstwert der Wertung)
- „von gestern“ (Tag des Fotos)
Fehlt eine Angabe, frag nicht nach, sondern lass sie im Link weg.

# Scheiben
Erkenne die Scheibe am Foto, außer ich nenne sie. Alle Maße sind Radien ab der Mitte.
${describeTargetsForPhoto(ringTargets(targets))}${grids.length ? describeGridsForPhoto(grids) : ''}${cards.length ? describeCardsForPhoto(cards, profiles, targets) : ''}

# Vorgehen
1. Foto prüfen. Sind der Aufbau der Scheibe und mehrere Ringlinien${grids.length ? ' (bei Rasterscheiben Rasterlinien)' : ''} erkennbar? Wenn nicht, sag in einem Satz, was stört, bitte um ein neues Foto und gib keinen Link aus.
2. Mitte und Maßstab an den gedruckten Ringlinien bestimmen, nicht an den Ziffern. Bei schräger Aufnahme sind die Ringe Ellipsen: entsprechend entzerren.
3. Neue Treffer suchen: offene Löcher, ausgefranst, hell durchscheinend oder dunkel im Schwarzen. Runde schwarze oder weiße Pflaster sind abgeklebte Treffer früherer Serien und zählen nicht. Ein frisches Loch in einem Pflaster zählt. Überlappen sich Löcher, jeden erkennbaren Treffer einzeln angeben.
4. Lage der Lochmitte in mm ab Scheibenmitte schätzen, auf 0,5 mm genau. x positiv = rechts, y positiv = oben.
5. Anzahl vergleichen. Habe ich eine Schusszahl genannt und du findest eine andere, steht das als erste Zeile in der Antwort. Ergänze nichts, um auf die Zahl zu kommen.

# Antwort
Kurz und immer in dieser Form (Zahlen nur als Beispiel):

1: -12,5 / 28 mm, Ring 9 ⚠
2: 40 / -5 mm, Ring 9
3: 3 / -8 mm, Innenzehner
${cards.length ? 'Karte: KARTE. ' : ''}Scheibe: SCHEIBE. Summe: 28
Unsicher: keine

[Im Schießtagebuch übernehmen](LINK)

Danach denselben Link noch einmal als reinen Text in einem Codeblock.
⚠ steht bei jedem Treffer, der näher als der Grenzfall-Abstand der Scheibe an einer Ringlinie liegt.
Unter „Unsicher“ stehen Stellen, die ein Treffer sein könnten, mit ihrer Lage. Sie kommen nicht in die Liste und nicht in den Link.

# Link
${appUrl}${SHOT_LINK_PREFIX}?v=${SHOT_LINK_VERSION}&scheibe=SCHEIBE&max=HOECHSTWERT&kal=KALIBER&serie=SERIE${cards.length ? '&karte=KARTE' : ''}&datum=DATUM&t=X1,Y1;X2,Y2;X3,Y3

- t: alle Treffer. Punkt als Dezimalzeichen, Komma zwischen x und y, Strichpunkt zwischen den Treffern, keine Leerzeichen.
- scheibe: Kürzel der erkannten Scheibe von oben.
- max: nur wenn ich eine Wertung nenne, zum Beispiel „bis 11“ oder „Mitte 12“. Mögliche Werte stehen bei der Scheibe unter „Wertungen“.
- kal: Geschossdurchmesser in mm, nur wenn ich das Kaliber nenne. Luftpistole 4.5, .22 5.6, 9 mm 9, .38 und .357 9.1, .45 11.5.
- serie: nur wenn ich eine Seriennummer nenne.
${cards.length ? '- karte: Kürzel der Karte, nur wenn du es sicher liest.\n' : ''}- datum: JJJJ-MM-TT, nur wenn das Foto nicht von heute ist.
Angaben ohne Wert samt Namen weglassen. Den Link nie kürzen, umschreiben oder über eine Suche oder Weiterleitung führen.

# Kontrolle vor dem Senden
- Stehen im Link genau so viele Treffer wie in der Liste?
- Stimmen die Vorzeichen? Links und unten sind negativ.
- Steht kein Platzhalter mehr im Link?
Die Ringwerte sind deine Schätzung. Die App berechnet sie aus Lage und Kaliber selbst neu, Linienberührung zählt.`;
}
