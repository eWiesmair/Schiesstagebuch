// Formatierung (deutsche Zahlen/Daten), HTML-Escaping, Dateinamen.
import { GERMAN_MONTHS } from './constants.js';

export function formatGermanDecimal(num) {
  return Number(num || 0).toFixed(1).replace('.', ',');
}

export function formatGermanDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'DATUM WÄHLEN';
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthLabel = GERMAN_MONTHS[(m - 1 + 12) % 12] || 'JAN';
  return `${String(d).padStart(2, '0')}. ${monthLabel} ${y}`;
}

export function formatShortDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '–';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

export function formatDateTime(isoTs) {
  if (!isoTs) return '–';
  try {
    const dt = new Date(isoTs);
    return dt.toLocaleString('de-AT', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return isoTs;
  }
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildExportFilename(targetState) {
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(targetState.date) ? targetState.date : 'training';
  const sanitize = (str) =>
    (str || '').trim()
      .replace(/×/g, 'x').replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/gi, 'ss')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const typePart = targetState.sessionType === 'competition' ? '_Bewerb' : '';
  return `${datePart}${typePart}_${sanitize(targetState.weaponName) || 'Waffe'}_${sanitize(targetState.distance) || 'Distanz'}.png`;
}
