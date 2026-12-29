// Ballistik-Ansicht: Wetter per Knopf (Open-Meteo, Standort nur beim Tippen). Übernimmt auch den Breitengrad auf ganze
// Grad (Erddrehung, Entscheidung E3 A) und bei bekannter Schussrichtung auf Wunsch die Windrichtung als Uhrzeit (E6 A).
import { azimuthText, latitudeText, windClockFrom } from '../../core/ballistics/direction.js';
import { compassText, fetchWeather, WEATHER_ERRORS, weatherClock } from '../../core/ballistics/weather.js';
import { formatFixed } from '../../core/format.js';
import { addLine, byId } from '../dom.js';
import { hideModal, showModal } from '../modal.js';
import { saveSoon, state, update } from './calcState.js';

/* ------------------------- Wetter per Knopf (Open-Meteo) ------------------------- */
// Ablauf: Hinweis zum Standort (nur beim ersten Mal) → Standort + Abfrage → Werte zeigen → übernehmen oder verwerfen
let wx = { phase: 'closed', result: null, error: null, run: 0 };

// Breitengrad auf ganze Grad (nie der Ort); ungültig → null
export const latitudeOf = (lat) => (Number.isFinite(lat) && Math.abs(lat) <= 90 ? Math.round(lat) : null);

function openWeatherDialog() {
  showModal('balWxModal', { dismiss: closeWeatherDialog });
  if (state.weatherConsent) startWeatherFetch();
  else showWeather({ phase: 'consent' });
}

function closeWeatherDialog() {
  wx = { phase: 'closed', result: null, error: null, run: wx.run + 1 };
  hideModal('balWxModal');
}

// Standort einmal bestimmen (Wetter, Breitengrad „vom Standort“): { lat, lon } oder { error }
export function currentPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
      resolve({ error: 'unsupported' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => resolve({ error: err && err.code === 1 ? 'denied' : 'position' }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

async function startWeatherFetch() {
  const run = wx.run + 1;
  showWeather({ phase: 'loading', run });
  const pos = await currentPosition();
  if (wx.run !== run) return; // inzwischen geschlossen
  if (pos.error) { showWeather({ phase: 'error', error: pos.error, run }); return; }
  if (navigator.onLine === false) { showWeather({ phase: 'error', error: 'offline', run }); return; }
  const res = await fetchWeather(pos.lat, pos.lon);
  if (wx.run !== run) return;
  showWeather(res.weather ? { phase: 'result', result: res.weather, lat: pos.lat, run } : { phase: 'error', error: res.error, run });
}

function showWeather(next) {
  wx = { result: null, error: null, lat: null, run: wx.run, ...next };
  const title = byId('balWxTitle');
  const body = byId('balWxBody');
  const ok = byId('btnBalWxOk');
  const cancel = byId('btnBalWxCancel');
  const take = byId('balWxTakeWindWrap');
  const takeClock = byId('balWxTakeClockWrap');
  body.innerHTML = '';
  take.classList.add('hidden');
  takeClock.classList.add('hidden');
  byId('balWxCredit').classList.toggle('hidden', wx.phase !== 'result');
  ok.disabled = false;
  cancel.textContent = 'Abbrechen';
  const para = (text, cls) => addLine(body, text, cls);
  if (wx.phase === 'consent') {
    title.textContent = 'Wetter online abrufen?';
    para('Dein Standort wird, auf etwa 1 km gerundet, an den freien Wetterdienst Open-Meteo übermittelt. Gespeichert werden die Werte und der Breitengrad auf ganze Grad (für die Erddrehung), nicht der Ort.');
    para('Beim ersten Abruf fragt das Gerät nach der Standort-Freigabe. Eine Übertragung erfolgt nur auf Knopfdruck.', 'text-xs text-slate-400');
    ok.textContent = 'Wetter abrufen';
  } else if (wx.phase === 'loading') {
    title.textContent = 'Wetter wird geholt …';
    para('Standort wird bestimmt und das Wetter abgerufen (höchstens 10 s).', 'text-slate-300');
    ok.textContent = 'Bitte warten';
    ok.disabled = true;
  } else if (wx.phase === 'error') {
    title.textContent = 'Kein Wetter';
    para(WEATHER_ERRORS[wx.error] || WEATHER_ERRORS.data, 'text-amber-200');
    cancel.textContent = 'Schließen';
    ok.textContent = 'Nochmal';
  } else if (wx.phase === 'result') {
    const r = wx.result;
    title.textContent = `Wetter${r.time ? ` um ${weatherClock(r.time)} Uhr` : ''}`;
    const dl = document.createElement('dl');
    dl.className = 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1';
    const row = (k, v) => {
      if (v === null) return;
      const dt = document.createElement('dt');
      dt.className = 'text-slate-400';
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.className = 'font-semibold text-white';
      dd.textContent = v;
      dl.append(dt, dd);
    };
    row('Temperatur', `${formatFixed(r.tempC)} °C`);
    row('Luftdruck am Ort', `${formatFixed(r.pressureHpa, 0)} hPa`);
    row('Luftfeuchte', r.humidity === null ? null : `${formatFixed(r.humidity, 0)} %`);
    row('Wind (10 m Höhe)', r.windSpeed === null ? null
      : `${formatFixed(r.windSpeed)} m/s${r.windFromDeg !== null && r.windSpeed > 0 ? ` aus ${compassText(r.windFromDeg)} (${formatFixed(r.windFromDeg, 0)}°)` : ''}`);
    row('Böen', r.windSpeed === null || r.windGust === null ? null : `${formatFixed(r.windGust)} m/s`);
    body.appendChild(dl);
    const lat = latitudeOf(wx.lat);
    if (lat !== null) para(`Breitengrad ${latitudeText(lat)} wird für die Erddrehung übernommen.`, 'text-xs text-slate-400');
    if (r.windSpeed !== null) {
      // Mit Schussrichtung: Windrichtung als Uhrzeit anbieten (Entscheidung E6 A, Standard aus)
      const clock = r.windSpeed > 0 ? windClockFrom(r.windFromDeg, state.azimuthDeg) : null;
      para(clock !== null
        ? `Wind in 10 m Höhe, am Stand meist schwächer. Bei Schussrichtung ${azimuthText(state.azimuthDeg)} kommt er etwa von ${clock} Uhr.`
        : 'Wind in 10 m Höhe, am Stand meist schwächer. Stelle die Richtung an der Uhr ein oder trage unter „Wetter“ die Schussrichtung ein.', 'text-xs text-slate-400');
      take.classList.remove('hidden');
      byId('balWxTakeWind').checked = false;
      byId('balWxTakeWindText').textContent = `Windstärke ${formatFixed(Math.min(30, r.windSpeed))} m/s auch übernehmen`;
      if (clock !== null) {
        takeClock.classList.remove('hidden');
        byId('balWxTakeClock').checked = false;
        byId('balWxTakeClock').dataset.clock = String(clock);
        byId('balWxTakeClockText').textContent = `Windrichtung ${clock} Uhr auch übernehmen`;
      }
    }
    cancel.textContent = 'Verwerfen';
    ok.textContent = 'Übernehmen';
  }
}

// Ortszeit „JJJJ-MM-TTTHH:MM“ (falls die Antwort keine Zeit nennt)
function localMinute() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function weatherDialogOk() {
  if (wx.phase === 'consent') {
    state.weatherConsent = true;
    saveSoon();
    startWeatherFetch();
  } else if (wx.phase === 'error') {
    startWeatherFetch();
  } else if (wx.phase === 'result') {
    const r = wx.result;
    const takeWind = byId('balWxTakeWind').checked && r.windSpeed !== null;
    const clockBox = byId('balWxTakeClock');
    const takeClock = clockBox.checked && !byId('balWxTakeClockWrap').classList.contains('hidden') ? Number(clockBox.dataset.clock) : null;
    const lat = latitudeOf(wx.lat);
    update(() => {
      state.tempC = Math.round(r.tempC * 10) / 10;
      state.pressureHpa = Math.round(r.pressureHpa);
      if (r.humidity !== null) state.humidity = Math.round(r.humidity);
      state.weatherAt = r.time || localMinute();
      if (takeWind) state.windSpeed = Math.min(30, Math.round(r.windSpeed * 2) / 2);
      if (takeClock >= 1 && takeClock <= 12) state.windClock = takeClock;
      if (lat !== null) state.latitudeDeg = lat;
    });
    closeWeatherDialog();
  }
}

export function bindWeatherEvents() {
  byId('btnBalFetchWeather').addEventListener('click', openWeatherDialog);
  byId('btnBalWxCancel').addEventListener('click', closeWeatherDialog);
  byId('btnBalWxClose').addEventListener('click', closeWeatherDialog);
  byId('btnBalWxOk').addEventListener('click', weatherDialogOk);
}
