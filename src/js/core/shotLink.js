// Treffer per Link übernehmen (z. B. aus einer Fotoauswertung in der Claude- oder Gemini-App):
//   …/Schiesstagebuch.html#treffer?v=1&scheibe=praezision&max=11&kal=9&serie=2&t=-12.5,30;40,-5;3,-8
// scheibe: Kürzel einer Scheibe aus den Stammdaten (praezision, duell, lp …);
// max (optional): Höchstwert der Wertung (z. B. 11 = Innenzehner zählt 11) – wählt den Wertungsmodus zur Scheibe.
// t: Treffer als „x,y“ in mm ab Scheibenmitte (x rechts, y oben), mit „;“ getrennt.
// karte (optional): Kürzel der Scheibenkarte neben der Scheibe (core/cards.js) – bestimmt den Eintrag;
// datum (optional): Tag des Fotos (JJJJ-MM-TT), sonst heute.
// Die Daten stehen nach dem „#“ und werden daher nicht an den Server übertragen.
import { MAX_RING_MAX, MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MIN_RING_MAX } from './constants.js';
import { normalizeCardCode, resolveCard } from './cards.js';
import { createNewEditorState, pickTemplateFields } from './model.js';
import { applyTargetToState } from './profiles.js';
import { isShootingSession } from './sessionType.js';
import { getPlotFace, MAX_PLOT_MM, normalizeCaliberMm, ringRadius } from './shotPlot.js';
import { defaultTargets, describeScoring, getTargetGeometry, scoringOptions, targetCodeFromName } from './targets.js';
import { cleanText, formatMm1, formatShortDate, isIsoDate } from './format.js';
import { parseDecimal } from './util.js';

const SHOT_LINK_PREFIX = '#treffer';
const SHOT_LINK_VERSION = 1;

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
 *   shots: [{ x, y }], dropped, card?: Kürzel der Scheibenkarte, date?: Tag des Fotos (ungeprüft, siehe getLinkDay) }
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
  if (version > SHOT_LINK_VERSION) return { ok: false, error: 'Der Treffer-Link stammt aus einer neueren App-Version – bitte die App aktualisieren.' };

  const code = normalizeLinkCode(params.get('scheibe'));
  const kal = params.get('kal');
  const caliberMm = Number.isFinite(parseDecimal(kal)) ? normalizeCaliberMm(kal) : null;
  const maxNum = Number(params.get('max'));
  const ringMax = Number.isInteger(maxNum) && maxNum >= MIN_RING_MAX && maxNum <= MAX_RING_MAX ? maxNum : null;
  const serieNum = Number(params.get('serie'));
  const series = Number.isInteger(serieNum) && serieNum >= 1 && serieNum <= MAX_ROUNDS ? serieNum : null;

  const shots = [];
  let dropped = 0;
  String(params.get('t') || '').split(/[;|_]/).map(s => s.trim()).filter(Boolean).forEach(pair => {
    const m = pair.match(/^(-?\d+(?:\.\d+)?)\s*[,:/]\s*(-?\d+(?:\.\d+)?)$/);
    const x = m ? Number(m[1]) : NaN;
    const y = m ? Number(m[2]) : NaN;
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > MAX_PLOT_MM || Math.abs(y) > MAX_PLOT_MM || shots.length >= MAX_SHOTS_PER_ROUND) {
      dropped += 1;
      return;
    }
    shots.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  });
  if (!shots.length) return { ok: false, error: 'Im Treffer-Link stehen keine gültigen Treffer.' };
  const card = normalizeCardCode(params.get('karte'));
  const date = cleanText(params.get('datum'), 20);
  return { ok: true, code, ringMax, caliberMm, series, shots, dropped, ...(card ? { card } : {}), ...(date ? { date } : {}) };
}

/* ------------------------------- Eintrag für den Import ------------------------------- */

// Scheibe und Punkte passend zum Link (Kürzel, Höchstwert) setzen – über einen Wertungsmodus mit
// dieser Scheibe, sonst direkt. Ohne passenden Höchstwert gelten die Punkte des Eintrags. Ohne eigene Scheibe dieser Art (z. B. neue App ohne Scheiben) gilt die eingebaute
// Vorlage – sie steckt dann nur im Eintrag, Stammdaten werden nicht angelegt. Sonst bleibt der Eintrag unverändert.
function setLinkTarget(state, { code, ringMax }, targets, profiles) {
  const current = state.scoringMode === 'rings' ? state.target : null;
  const wanted = code || (current && current.code) || 'praezision';
  const optionFor = (t) => (ringMax ? scoringOptions(t).find(o => o.ringMax === ringMax) : null);
  const find = (list) => {
    const fit = list.filter(t => t.code === wanted).sort((a, b) => (current ? (b.id === current.id) - (a.id === current.id) : 0));
    return fit.find(optionFor) || fit[0] || null;
  };
  const target = find(targets) || find(defaultTargets());
  if (!target) return;
  const { innerScoring } = optionFor(target) || (current && current.id === target.id ? state : { innerScoring: '' });
  applyTargetToState(state, target, { innerScoring, profiles, targets });
}

/** Passen Treffer aus einem Link in diesen Eintrag? Heute, mit Ablauf und Scheibe. */
export function acceptsLinkShots(state, today) {
  return isShootingSession(state) && state.withFormat && Boolean(getPlotFace(state)) && state.date === today;
}

/**
 * Eintrag für den Import: den offenen fortsetzen (derselbe state, siehe acceptsLinkShots), sonst ein neuer mit denselben
 * Einstellungen. Scheibe/Wertung aus dem Link nur, solange der Eintrag noch keine Treffer hat.
 */
export function prepareStateForLink(state, link, { targets = [], profiles = [], sensor = false, today }) {
  const fits = (s) => getPlotFace(s) && (!link.code || s.target.code === link.code) && (!link.ringMax || s.ringMax === link.ringMax);
  const next = acceptsLinkShots(state, today) ? state : createNewEditorState({
    ...pickTemplateFields(state, { sensor }), date: today, sessionType: isShootingSession(state) ? state.sessionType : 'training', withFormat: true
  });
  if (!fits(next) && !next.rounds.some(row => row.some(Boolean))) setLinkTarget(next, link, targets, profiles);
  return next;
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
  return { day: today, note: `Datum „${raw}“ aus dem Link passt nicht – Treffer gelten für heute.` };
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
    return `- ${code} („${list.map(x => x.name).join('“, „')}“): Ringe 1–${t.rings}${inner}, ${black}. Radius ab Mitte: ${radii.join(' · ')}. Grenzfall ⚠ unter ${formatMm1(geo.border)} mm. Wertungen: ${scorings}.`;
  }).join('\n');
}

// Karten von IPSC und Fallscheiben haben keine Ringe zum Auswerten
const isPhotoCard = (card, profiles) => ((profiles.find(p => p.id === card.profileId) || {}).mode || 'rings') === 'rings';

// Abschnitt über die Scheibenkarten: Kürzel mit der Scheibe der Karte (ohne Waffe und Stand – die kennt nur die App)
function describeCardsForPhoto(cards, profiles, targets) {
  const list = cards.map(c => {
    const { target } = resolveCard(c, { profiles, targets });
    return `${c.name}${target ? ` (scheibe=${target.code})` : ''}`;
  }).join(', ');
  return `

KARTE – auf oder neben der Scheibe kann eine weiße Karte mit QR-Code und großem Kürzel liegen. Lies das gedruckte Kürzel (nicht den QR-Code) und gib es als karte an. Meine Karten: ${list}. Steht dort ein anderes Kürzel, gib es genau so an, wie du es liest. Die Karte selbst nie als Treffer werten. Liegt keine Karte dabei oder ist sie nicht lesbar, sag das und lass karte weg – nie raten.`;
}

/**
 * Auftrag für ein Claude-Projekt (Projekt-Anweisungen), damit die Antwort einen passenden Link enthält.
 * targets: Scheiben aus den Stammdaten (ohne Angabe die Vorlagen).
 * cards: Scheibenkarten, genannt werden die mit Ringscheibe (ohne solche entfällt der Teil dazu); profiles: Wertungsmodi der Karten.
 */
export function buildPhotoInstructions(appUrl, targets = defaultTargets(), allCards = [], profiles = []) {
  const cards = allCards.filter(c => isPhotoCard(c, profiles));
  return `Du wertest Fotos von Pistolen-Zielscheiben für mein Schießtagebuch aus.

SCHEIBE – erkenne sie am Foto (oder ich nenne sie). Kürzel, Aufbau und Maße als Radius ab Mitte:
${describeTargetsForPhoto(targets)}

WERTUNG – gleiche Kreise können verschieden gewertet werden (z. B. Innenzehner als X oder als eigene Zahl). Schreibe ich z. B. „bis 11“, „Innenzehner 11“, „Mitte 12“ oder „bis 12“, gib den Höchstwert als max an (mögliche Werte siehe „Wertungen“ oben). Sonst max weglassen – die App nimmt die Wertung des Eintrags.${cards.length ? describeCardsForPhoto(cards, profiles, targets) : ''}

SO GEHST DU VOR
1. Mitte und Maßstab über die gedruckten Ringlinien bestimmen (nicht über die Ziffern). Bei schräger Aufnahme sind die Ringe Ellipsen – entsprechend entzerren.
2. Nur NEUE Treffer werten: offene Löcher (ausgefranst, hell durchscheinend oder dunkel im Schwarzen). Runde schwarze oder weiße Pflaster sind abgeklebte Treffer früherer Serien – ignorieren. Ein frisches Loch IN einem Pflaster zählt als neuer Treffer.
3. Für jedes neue Loch die Lochmitte in mm ab Scheibenmitte schätzen: x positiv = rechts, y positiv = oben, auf 0,5 mm genau.
4. Nenne ich die Schusszahl und du findest eine andere Anzahl, weise deutlich darauf hin.

ANTWORT (kurz, genau in dieser Form)
- je Treffer eine Zeile: „Nr. – x / y mm – geschätzter Ring“; liegt ein Treffer näher als der Grenzfall-Abstand der Scheibe (siehe oben) an einer Ringlinie, mit ⚠ markieren
- ${cards.length ? 'erkannte Karte (Kürzel), ' : ''}erkannte Scheibe und Summe der geschätzten Ringe
- danach ein Markdown-Link mit dem Text „Im Schießtagebuch übernehmen“ auf diese Adresse:
  ${appUrl}${SHOT_LINK_PREFIX}?v=${SHOT_LINK_VERSION}&scheibe=SCHEIBE&max=HOECHSTWERT&kal=KALIBER&serie=SERIE${cards.length ? '&karte=KARTE' : ''}&datum=DATUM&t=X1,Y1;X2,Y2;X3,Y3
  · Zahlen mit Punkt als Dezimaltrennzeichen, Treffer mit „;“ getrennt, keine Leerzeichen
  · scheibe = Kürzel der erkannten Scheibe (siehe oben)
  · max = Höchstwert, nur wenn ich eine Wertung nenne, sonst „&max=…“ weglassen
  · kal = Geschossdurchmesser in mm (Luftpistole → 4.5, 9 mm → 9, .22 → 5.6, .38/.357 → 9.1, .45 → 11.5); nenne ich keines, „&kal=…“ weglassen
  · serie = Seriennummer, nur wenn ich eine nenne, sonst „&serie=…“ weglassen
${cards.length ? '  · karte = Kürzel der Karte, sonst „&karte=…“ weglassen\n' : ''}  · datum = Tag des Fotos als JJJJ-MM-TT, nur wenn ich einen anderen Tag als heute nenne (z. B. „von gestern“), sonst „&datum=…“ weglassen
- zum Schluss dieselbe Adresse noch einmal als reinen Text in einem Codeblock (zum Kopieren, falls der Link nicht antippbar ist) – Adresse nie kürzen, umschreiben oder über eine Suche/Weiterleitung führen
Die App rechnet die Ringwerte aus der Lage und dem Kaliber selbst nach (Linienberührung zählt).`;
}
