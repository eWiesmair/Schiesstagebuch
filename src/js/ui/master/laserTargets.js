// Stammdaten → Laser-Scheiben: Übersicht aller fest eingebauten Scheiben der Laser Academy (nur ansehen).
// Sichtbar nur mit eingeschalteter Funktion „Laser Academy“.
import { escapeHtml } from '../../core/format.js';
import { laserTargetSize, listLaserTargets } from '../../core/laser.js';
import { store } from '../../store.js';
import { byId } from '../dom.js';
import { renderLaserSheet } from '../laserSheet.js';
import { setMasterSummary } from './common.js';

export function renderLaserTargetList() {
  const section = byId('masterLaser');
  section.classList.toggle('hidden', !store.laserEnabled);
  if (!store.laserEnabled) return;
  const targets = listLaserTargets();
  setMasterSummary('masterLaser', String(targets.length));
  byId('laserTargetList').innerHTML = targets.map(t => {
    const { w, h } = laserTargetSize(t);
    const sheet = renderLaserSheet({ id: t.id, kind: t.kind, name: t.name, known: true, w, h, shots: [] });
    return `<figure class="min-w-0 space-y-1" data-laser-sheet="${escapeHtml(t.id)}">${sheet}`
      + `<figcaption class="text-[11px] leading-tight text-slate-300"><span class="block truncate font-semibold">${escapeHtml(t.name)}</span><span class="text-slate-500">${escapeHtml(t.id)}</span></figcaption></figure>`;
  }).join('');
}
