// Hilfeseiten der Einstellungen (src/views/help.html): Beispiel-Links mit der Adresse dieser App zeigen und kopieren.
import { copyText } from './about.js';
import { showToast } from './dialogs.js';
import { getAppUrl } from './shotLink.js';

export function bindHelpEvents() {
  document.querySelectorAll('[data-app-link]').forEach(el => { el.textContent = `${getAppUrl()}${el.dataset.appLink}`; });
  document.querySelectorAll('[data-copy-example]').forEach(btn => btn.addEventListener('click', async () => {
    const ok = await copyText(btn.parentElement.querySelector('code').textContent);
    showToast(ok ? 'Beispiel kopiert' : 'Kopieren nicht möglich. Markiere den Text und kopiere ihn.');
  }));
}
