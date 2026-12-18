// Ballistik-Ansicht: Schusstafel als Bild (Teilen/Speichern) und zum Drucken.
import {
  buildDopeCard, DOPE_PNG, dopeCardFilename, dopeCardHtml, layoutDopeCard, renderDopeCardTo
} from '../../core/ballistics/dopeCard.js';
import { gridRanges } from '../../core/ballistics/hold.js';
import { buildSetup, computeShots } from '../../core/ballistics/shots.js';
import { weatherClock } from '../../core/ballistics/weather.js';
import { comboLabel } from '../../core/combos.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { dataUrlToBlob, triggerBlobDownload } from '../export.js';
import { currentCombo, gridOf, opticOf, refs, state, weatherOf } from './calcState.js';
import { dayText } from './dope.js';
import { truingValueText } from './truing.js';

/* ------------------------ Schusstafel als Bild / Druck ------------------------ */
// Tafel wie am Schirm (Raster, Wetter, Wind, Winkel), dazu „je 1 m/s“: ohne Wind und mit 1 m/s von 3 Uhr gerechnet
function currentDopeCard() {
  const combo = currentCombo();
  if (!combo) return null;
  const { ok, setup, baseSetup, truing } = buildSetup(combo, refs());
  if (!ok) return null;
  const ranges = gridRanges(gridOf(combo));
  const w = weatherOf(combo);
  const run = (wind) => computeShots(setup, {
    ranges,
    weather: { tempC: w.tempC, pressureHpa: w.pressureHpa, humidity: w.humidity },
    wind,
    lookAngleDeg: state.lookAngleDeg
  });
  const main = run({ speed: state.windSpeed, clock: state.windClock });
  if (!main.ok || !main.rows.some(Boolean)) return null;
  const calm = state.windSpeed > 0 ? run({ speed: 0, clock: 12 }) : main;
  const perMs = run({ speed: 1, clock: 3 });
  const date = new Date();
  const title = comboLabel(combo, refs());
  const card = buildDopeCard({
    title,
    zeroM: combo.zeroDistanceM,
    trued: truing ? `abgeglichen ${dayText(truing.at)} (${truingValueText(truing, baseSetup)})` : null,
    weather: {
      tempC: w.tempC,
      pressureHpa: w.pressureHpa,
      humidity: state.humidity !== null ? w.humidity : null,
      source: w.fromZero ? 'zero' : state.weatherAt ? 'online' : 'own',
      at: state.weatherAt ? weatherClock(state.weatherAt) : null
    },
    wind: { speed: state.windSpeed, clock: state.windClock },
    lookAngleDeg: state.lookAngleDeg,
    date,
    optic: opticOf(combo),
    ranges,
    rows: main.rows,
    calm: calm.ok ? calm.rows : null,
    perMs: perMs.ok ? perMs.rows : null
  });
  return { card, filename: dopeCardFilename(title, date) };
}

const NO_CARD = 'Keine Schusstafel – erst die fehlenden Daten der Kombination ergänzen.';

// Bild synchron erzeugen: iPhone/Safari öffnet das Teilen-Menü nur direkt nach dem Antippen
function dopeCardBlob(card) {
  const c = document.createElement('canvas');
  c.width = DOPE_PNG.width;
  const layout = layoutDopeCard(c.getContext('2d'), card);
  c.height = layout.height; // setzt den Kontext zurück -> danach zeichnen
  renderDopeCardTo(c.getContext('2d'), card, layout);
  try {
    const url = c.toDataURL('image/png');
    return url.startsWith('data:image/png') ? dataUrlToBlob(url) : null;
  } catch {
    return null;
  }
}

function saveDopeCard(blob, filename) {
  triggerBlobDownload(blob, filename);
  showToast(`Im Download-Ordner gespeichert: ${filename}`);
}

export function shareDopeCard() {
  const made = currentDopeCard();
  if (!made) return showToast(NO_CARD);
  const blob = dopeCardBlob(made.card);
  if (!blob) return showToast('Das Bild konnte nicht erstellt werden.');
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const file = typeof File === 'function' ? new File([blob], made.filename, { type: 'image/png' }) : null;
  if (isTouch && file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Schusstafel' }).catch(err => {
      if (err && err.name === 'AbortError') return;
      saveDopeCard(blob, made.filename);
    });
    return undefined;
  }
  saveDopeCard(blob, made.filename);
  return undefined;
}

// Druckdialog: nur die Tafel (Kartengröße oben auf der Seite); der Titel wird zum Vorschlag für den PDF-Namen
export function printDopeCard() {
  const made = currentDopeCard();
  if (!made) return showToast(NO_CARD);
  const sheet = byId('balPrintSheet');
  sheet.innerHTML = dopeCardHtml(made.card);
  const oldTitle = document.title;
  const restore = () => {
    document.body.classList.remove('print-dope');
    document.title = oldTitle;
    sheet.innerHTML = '';
    window.removeEventListener('afterprint', restore);
  };
  document.body.classList.add('print-dope');
  document.title = made.filename.replace(/\.png$/, '');
  window.addEventListener('afterprint', restore);
  try {
    window.print();
  } catch (err) {
    console.warn('Drucken nicht möglich:', err);
    restore();
    showToast('Drucken wird hier nicht unterstützt.');
  }
  return undefined;
}
