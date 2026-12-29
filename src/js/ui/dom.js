// Kurzform für den Zugriff auf Elemente mit id (alle ids stehen in src/index.html und src/views/) und Helfer für Absätze und Auswahlfelder.
export const byId = (id) => document.getElementById(id);

/**
 * Rolle eines Knopfs (Regel „ein goldener Knopf je Karte“, docs/Entscheidungen.md): Hauptaktion golden mit Symbol,
 * Nebenaktion grau ohne Symbol.
 */
export function setButtonRole(btn, primary) {
  btn.classList.toggle('btn-gold', primary);
  btn.classList.toggle('btn-grey', !primary);
  btn.querySelector('svg')?.classList.toggle('hidden', !primary);
}

/** Beschriftung eines Knopfs mit Symbol ändern (Text steht im <span>, das Symbol bleibt). */
export function setButtonText(btn, text) {
  btn.querySelector('span').textContent = text;
}

/** Absatz mit Text anhängen. */
export function addLine(parent, text, cls = '') {
  const p = document.createElement('p');
  if (cls) p.className = cls;
  p.textContent = text;
  parent.appendChild(p);
  return p;
}

/** Auswahl-Knopf (.chip) als gewählt bzw. nicht gewählt zeigen; attr: 'aria-selected' bei Reitern (role="tab"). */
export function setChipOn(btn, on, attr = 'aria-pressed') {
  btn.classList.toggle('chip-on', on);
  btn.setAttribute(attr, String(on));
}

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

/**
 * Datenquelle einer Vorschlagsliste (<datalist>, ui/suggest.js) füllen: ohne Leere und Doppelte (Groß/klein egal),
 * die erste Schreibweise gewinnt.
 */
export function fillDatalist(id, values) {
  const unique = new Map();
  values.forEach(v => {
    const text = String(v || '').trim();
    if (text && !unique.has(text.toLowerCase())) unique.set(text.toLowerCase(), text);
  });
  const dl = byId(id);
  dl.innerHTML = '';
  unique.forEach(text => addOption(dl, text, text));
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
