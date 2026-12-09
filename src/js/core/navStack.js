// Verlauf der Ansichten für die Zurück-Taste (Android, Browser).
// Der Stapel bildet die Verlaufseinträge der App ab: ['home', 'logbook', 'entry', …].

// Was beim Wechsel zu `view` mit dem Verlauf geschehen soll:
// - 'none': Ansicht ist schon oben,
// - 'back': Ansicht liegt schon im Stapel → so viele Schritte zurück (Startseite über das Logo, Eintrag nach dem Bearbeiten),
// - 'push': neue Ansicht oben drauf.
export function planNavigation(stack, view) {
  const list = Array.isArray(stack) ? stack : [];
  if (list.length && list[list.length - 1] === view) return { type: 'none' };
  const index = list.lastIndexOf(view);
  if (index >= 0) return { type: 'back', steps: list.length - 1 - index };
  return { type: 'push' };
}
