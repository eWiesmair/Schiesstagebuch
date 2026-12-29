// Ballistik-Ansicht: Schusstafel als Bild (Teilen/Speichern) und zum Drucken.
import {
  buildDopeCard, DOPE_PNG, dopeCardFilename, dopeCardHtml, layoutDopeCard, renderDopeCardTo
} from '../../core/ballistics/dopeCard.js';
import { gridRanges } from '../../core/ballistics/hold.js';
import { buildSetup, computeShots } from '../../core/ballistics/shots.js';
import { truingValueText } from '../../core/ballistics/text.js';
import { weatherClock } from '../../core/ballistics/weather.js';
import { comboLabel } from '../../core/combos.js';
import { comboRefs } from '../comboStore.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { canvasToBlobSync, shareOrDownload } from '../download.js';
import { printPage } from '../print.js';
import { calcWind, currentCombo, directionLine, gridOf, opticOf, shotConditions, state, weatherOf } from './calcState.js';
import { formatShortDate } from '../../core/format.js';

/* ------------------------ Schusstafel als Bild / Druck ------------------------ */
// Tafel wie am Schirm (Raster, Wetter, Wind, Winkel, Erddrehung), dazu „je 1 m/s“: ohne Wind und mit 1 m/s von 3 Uhr gerechnet
function currentDopeCard() {
  const combo = currentCombo();
  if (!combo) return null;
  const { ok, setup, baseSetup, truing } = buildSetup(combo, comboRefs());
  if (!ok) return null;
  const ranges = gridRanges(gridOf(combo));
  const w = weatherOf(combo);
  const wind = calcWind();
  const run = (wnd) => computeShots(setup, shotConditions(combo, ranges, wnd));
  const main = run(wind);
  if (!main.ok || !main.rows.some(Boolean)) return null;
  const calm = state.windSpeed > 0 ? run({ speed: 0, clock: 12 }) : main;
  const perMs = run({ speed: 1, clock: 3 });
  const date = new Date();
  const title = comboLabel(combo, comboRefs());
  const card = buildDopeCard({
    title,
    zeroM: combo.zeroDistanceM,
    trued: truing ? `abgeglichen ${formatShortDate(truing.at)} (${truingValueText(truing, baseSetup)})` : null,
    weather: {
      tempC: w.tempC,
      pressureHpa: w.pressureHpa,
      humidity: w.humiditySet ? w.humidity : null,
      source: w.fromZero ? 'zero' : state.weatherAt ? 'online' : 'own',
      at: state.weatherAt ? weatherClock(state.weatherAt) : null
    },
    wind,
    lookAngleDeg: state.lookAngleDeg,
    direction: directionLine(),
    date,
    optic: opticOf(combo),
    ranges,
    rows: main.rows,
    calm: calm.ok ? calm.rows : null,
    perMs: perMs.ok ? perMs.rows : null
  });
  return { card, filename: dopeCardFilename(title, date) };
}

const NO_CARD = 'Keine Schusstafel möglich. Ergänze zuerst die fehlenden Daten der Kombination.';

// Bild synchron erzeugen: iPhone/Safari öffnet das Teilen-Menü nur direkt nach dem Antippen
function dopeCardBlob(card) {
  const c = document.createElement('canvas');
  c.width = DOPE_PNG.width;
  const layout = layoutDopeCard(c.getContext('2d'), card);
  c.height = layout.height; // setzt den Kontext zurück -> danach zeichnen
  renderDopeCardTo(c.getContext('2d'), card, layout);
  return canvasToBlobSync(c);
}

function shareDopeCard() {
  const made = currentDopeCard();
  if (!made) return showToast(NO_CARD);
  const blob = dopeCardBlob(made.card);
  if (!blob) return showToast('Das Bild konnte nicht erstellt werden.');
  return shareOrDownload(blob, made.filename, 'Schusstafel').then(result => {
    if (result === 'downloaded') showToast(`Im Download-Ordner gespeichert: ${made.filename}`);
  });
}

// Druckdialog: nur die Tafel (Kartengröße oben auf der Seite); der Titel wird zum Vorschlag für den PDF-Namen
function printDopeCard() {
  const made = currentDopeCard();
  if (!made) return showToast(NO_CARD);
  const sheet = byId('balPrintSheet');
  sheet.innerHTML = dopeCardHtml(made.card);
  printPage({ bodyClass: 'print-dope', title: made.filename.replace(/\.png$/, ''), done: () => { sheet.innerHTML = ''; } });
  return undefined;
}

export function bindDopeCardEvents() {
  byId('btnBalShareTable').addEventListener('click', shareDopeCard);
  byId('btnBalPrintTable').addEventListener('click', printDopeCard);
}
