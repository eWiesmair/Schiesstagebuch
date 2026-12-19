// Kurzform für den Zugriff auf Elemente mit id (alle ids stehen in src/index.html und src/views/) und Helfer für Auswahlfelder.
export const byId = (id) => document.getElementById(id);

/** Eintrag an eine Auswahl (oder Gruppe) anhängen. */
export function addOption(parent, value, label) {
  const opt = new Option(label, value);
  parent.appendChild(opt);
  return opt;
}

/**
 * Auswahl neu füllen: Einträge als [Wert, Text]. `first`: erster Eintrag als [Wert, Text];
 * `keepFirst`: den ersten Eintrag aus dem HTML behalten (z. B. „– eigene Eingabe –“).
 */
export function fillSelect(select, options, { first = null, keepFirst = false } = {}) {
  const kept = keepFirst ? select.options[0] : null;
  select.innerHTML = '';
  if (kept) select.appendChild(kept);
  if (first) addOption(select, first[0], first[1]);
  options.forEach(([value, label]) => addOption(select, value, label));
}

/** Wert des Eintrags für eine gespeicherte Angabe, die nicht (mehr) in den Stammdaten steht. */
export const CURRENT_OPTION = '__current__';

/** Eintrag „Name (nicht in den Stammdaten)“ anhängen; liefert dessen Wert. */
export function addCurrentOption(select, name, note = 'nicht in den Stammdaten') {
  return addOption(select, CURRENT_OPTION, `${name} (${note})`).value;
}

// Feld ausgrauen statt ausblenden (Formular springt nicht): Bereich bekommt .field-off, Eingaben darin werden gesperrt
export function setFieldOff(wrap, off) {
  wrap.classList.toggle('field-off', off);
  wrap.querySelectorAll('input, select, textarea, button').forEach(el => { el.disabled = off; });
}
