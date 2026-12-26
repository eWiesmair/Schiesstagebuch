// Drucken über den Druckdialog des Browsers (Trainingsnachweis, Schusstafel, Scheibenkarten) und Blatt-Vorschau am Bildschirm.
import { showToast } from './dialogs.js';

/**
 * Nur den Teil drucken, den bodyClass in styles.css (@media print) sichtbar lässt.
 * title: Vorschlag für den PDF-Dateinamen; pageCss: eigene @page-Angaben (z. B. Ränder); done(): nach dem Druckdialog.
 * Liefert false, wenn der Browser nicht drucken kann. Ob wirklich gedruckt wurde, verrät er nicht.
 */
export function printPage({ bodyClass, title, pageCss = '', done = null }) {
  const oldTitle = document.title;
  const style = document.createElement('style');
  style.textContent = pageCss ? `@page { ${pageCss} }` : '';
  const restore = () => {
    document.body.classList.remove(bodyClass);
    document.title = oldTitle;
    style.remove();
    window.removeEventListener('afterprint', restore);
    if (done) done();
  };
  document.head.append(style);
  document.body.classList.add(bodyClass);
  document.title = title || oldTitle;
  window.addEventListener('afterprint', restore);
  try {
    window.print();
    return true;
  } catch (err) {
    console.warn('Drucken nicht möglich:', err);
    restore();
    showToast('Drucken wird hier nicht unterstützt.');
    return false;
  }
}

/** Vorschau an die Bildschirmbreite anpassen (beim Drucken immer 100 %). scroll: Rahmen, sheet: wird verkleinert, page: ein Blatt */
export function fitSheetToWidth(scroll, sheet, page) {
  if (!page) return;
  sheet.style.zoom = '1';
  const style = getComputedStyle(scroll);
  const avail = scroll.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  sheet.style.zoom = String(Math.max(0.3, Math.min(1, avail / page.offsetWidth)));
}
