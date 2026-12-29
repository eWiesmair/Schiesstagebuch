// Kurzinfo der Zeile „Verbindungen“ in der Einstellungen-Übersicht (reine Funktion).

/** services: je Dienst { connected, problem } (problem: braucht den Nutzer, auch bei halb fertiger Einrichtung) → { text, tone } */
export function describeConnections(services) {
  if (services.some(s => s.problem)) return { text: 'Bitte prüfen', tone: 'warn' };
  const active = services.filter(s => s.connected).length;
  return { text: active ? `${active} aktiv` : '', tone: active ? 'ok' : '' };
}
