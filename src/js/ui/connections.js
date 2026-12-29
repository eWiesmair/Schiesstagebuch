// Einstellungen → Verbindungen (Nutzer 2026-12-29): GitHub und Cloud einmal einrichten, verwendet werden sie an anderer Stelle.
// Hier nur die Übersicht; die Seiten selbst: ui/githubPage.js und ui/cloud.js.
import { describeConnections } from '../core/connections.js';
import { describeCloudStep } from '../core/cloudSetup.js';
import { store } from '../store.js';
import { setSectionSummary } from './collapsible.js';

/** Pillen der beiden Dienste (überall, wo auf sie verwiesen wird) und der Zeile „Verbindungen“ */
export function renderConnectionSummaries() {
  const { token, problem } = store.githubStore;
  const github = { connected: Boolean(token), problem: Boolean(token && problem) };
  const step = store.cloudActive ? 'ready' : store.cloudStep;
  const { text, tone } = describeCloudStep(step);
  setSectionSummary('connGithub', !github.connected ? 'Aus' : github.problem ? 'Bitte prüfen' : 'Verbunden', !github.connected ? '' : github.problem ? 'warn' : 'ok');
  setSectionSummary('connCloud', store.cloudActive ? 'Verbunden' : step === 'config' ? (store.demoActive ? 'Gesperrt (Demo-Daten)' : 'Aus') : text, tone);
  const all = describeConnections([github, { connected: store.cloudActive, problem: !store.cloudActive && tone === 'warn' }]);
  setSectionSummary('settingsConnections', all.text, all.tone);
}
