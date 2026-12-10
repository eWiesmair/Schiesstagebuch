// Treffer per Link übernehmen (z. B. aus einer Fotoauswertung in der Claude- oder Gemini-App):
//   …/Schiesstagebuch.html#treffer?v=1&scheibe=praezision&max=11&kal=9&serie=2&t=-12.5,30;40,-5;3,-8
// max (optional): Höchstwert der Wertung (z. B. 11 = Innenzehner zählt 11), sonst der der Aktivität.
// t: Treffer als „x,y“ in mm ab Scheibenmitte (x rechts, y oben), mit „;“ getrennt.
// Die Daten stehen nach dem „#“ und werden daher nicht an den Server übertragen.
import { MAX_RING_MAX, MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MIN_RING_MAX } from './constants.js';
import { MAX_PLOT_MM, normalizeCaliberMm } from './shotPlot.js';

export const SHOT_LINK_PREFIX = '#treffer';
export const SHOT_LINK_VERSION = 1;

const FACE_ALIASES = {
  praezision: 'precision', 'präzision': 'precision', precision: 'precision', p: 'precision',
  duell: 'duel', duel: 'duel', d: 'duel',
  lp: 'lp', luftpistole: 'lp', lupi: 'lp'
};
const FACE_LINK_NAMES = { precision: 'praezision', duel: 'duell', lp: 'lp' };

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
 * { ok: true, faceId: 'precision' | 'duel' | 'lp' | '', ringMax: Zahl | null, caliberMm: Zahl | null, series: 1… | null,
 *   shots: [{ x, y }], dropped }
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

  const faceRaw = String(params.get('scheibe') || '').trim().toLowerCase();
  const faceId = FACE_ALIASES[faceRaw] || '';
  const kal = params.get('kal');
  const caliberMm = kal !== null && String(kal).trim() !== '' && Number.isFinite(Number(String(kal).replace(',', '.')))
    ? normalizeCaliberMm(kal) : null;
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
  return { ok: true, faceId, ringMax, caliberMm, series, shots, dropped };
}

/** Link bauen (Tests, Anleitung). base: Adresse der App ohne „#“. */
export function buildShotLink(base, { faceId = 'precision', ringMax = null, caliberMm = null, series = null, shots = [] } = {}) {
  const parts = [`v=${SHOT_LINK_VERSION}`, `scheibe=${FACE_LINK_NAMES[faceId] || 'praezision'}`];
  if (ringMax) parts.push(`max=${ringMax}`);
  if (caliberMm) parts.push(`kal=${caliberMm}`);
  if (series) parts.push(`serie=${series}`);
  parts.push(`t=${shots.map(p => `${p.x},${p.y}`).join(';')}`);
  return `${base}${SHOT_LINK_PREFIX}?${parts.join('&')}`;
}

/** Auftrag für ein Claude-Projekt (Projekt-Anweisungen), damit die Antwort einen passenden Link enthält. */
export function buildPhotoInstructions(appUrl) {
  return `Du wertest Fotos von Pistolen-Zielscheiben für mein Schießtagebuch aus.

SCHEIBE – erkenne sie am Foto (oder ich nenne sie: „Präzision“, „Duell“, „LP“). Maße als Radius ab Mitte:
- Präzision (25-m-Präzisionsscheibe, ISSF): Ringe 1–10 beschriftet, schwarzer Spiegel 7–10. Innenzehn 12,5 mm · 10 = 25 mm · 9 = 50 mm · 8 = 75 mm · 7 = 100 mm (Rand des Spiegels) · jeder weitere Ring +25 mm · 1 = 250 mm.
- Duell (Duell-/Schnellfeuerscheibe): großer schwarzer Spiegel 5–10. Innenzehn 25 mm · 10 = 50 mm · jeder weitere Ring +40 mm · 5 = 250 mm (Rand des Spiegels) · 1 = 410 mm.
- LP (12-kreisige Luftpistolenscheibe): Ringe 1–11 beschriftet und eine unbeschriftete weiße Mitte, alle Ringe 5 mm breit, kleiner Spiegel 10–11. Mitte 5 mm · 11 = 10 mm · 10 = 15 mm (Rand des Spiegels) · jeder weitere Ring +5 mm · 1 = 60 mm.

WERTUNG – die Kreise sind immer gleich, nur die Punkte unterscheiden sich. Schreibe ich z. B. „bis 11“, „Innenzehner 11“, „Mitte 12“ oder „bis 12“, gib den Höchstwert als max an (Präzision/Duell: 10 oder 11, LP: 11 oder 12). Sonst max weglassen – die App nimmt die Wertung der Aktivität.

SO GEHST DU VOR
1. Mitte und Maßstab über die gedruckten Ringlinien bestimmen (nicht über die Ziffern). Bei schräger Aufnahme sind die Ringe Ellipsen – entsprechend entzerren.
2. Nur NEUE Treffer werten: offene Löcher (ausgefranst, hell durchscheinend oder dunkel im Schwarzen). Runde schwarze oder weiße Pflaster sind abgeklebte Treffer früherer Serien – ignorieren. Ein frisches Loch IN einem Pflaster zählt als neuer Treffer.
3. Für jedes neue Loch die Lochmitte in mm ab Scheibenmitte schätzen: x positiv = rechts, y positiv = oben, auf 0,5 mm genau.
4. Nenne ich die Schusszahl und du findest eine andere Anzahl, weise deutlich darauf hin.

ANTWORT (kurz, genau in dieser Form)
- je Treffer eine Zeile: „Nr. – x / y mm – geschätzter Ring“; liegt ein Treffer näher als 2 mm (Luftpistole: 0,5 mm) an einer Ringlinie, mit ⚠ markieren
- erkannte Scheibe und Summe der geschätzten Ringe
- danach ein Markdown-Link mit dem Text „Im Schießtagebuch übernehmen“ auf diese Adresse:
  ${appUrl}${SHOT_LINK_PREFIX}?v=${SHOT_LINK_VERSION}&scheibe=SCHEIBE&max=HOECHSTWERT&kal=KALIBER&serie=SERIE&t=X1,Y1;X2,Y2;X3,Y3
  · Zahlen mit Punkt als Dezimaltrennzeichen, Treffer mit „;“ getrennt, keine Leerzeichen
  · scheibe = praezision, duell oder lp (die erkannte Scheibe)
  · max = Höchstwert, nur wenn ich eine Wertung nenne, sonst „&max=…“ weglassen
  · kal = Geschossdurchmesser in mm (Luftpistole → 4.5, 9 mm → 9, .22 → 5.6, .38/.357 → 9.1, .45 → 11.5); nenne ich keines, „&kal=…“ weglassen
  · serie = Seriennummer, nur wenn ich eine nenne, sonst „&serie=…“ weglassen
- zum Schluss dieselbe Adresse noch einmal als reinen Text in einem Codeblock (zum Kopieren, falls der Link nicht antippbar ist) – Adresse nie kürzen, umschreiben oder über eine Suche/Weiterleitung führen
Die App rechnet die Ringwerte aus der Lage und dem Kaliber selbst nach (Linienberührung zählt).`;
}
