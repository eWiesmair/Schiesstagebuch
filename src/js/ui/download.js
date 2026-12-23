// Dateien speichern: Teilen-Menü am Handy, sonst Download-Ordner. Dazu Zeichenfläche → PNG-Datei.

// Datei in den Download-Ordner laden (PC, Android, iPhone: Dateien-App › Downloads).
// Die Blob-URL bleibt bewusst lange gültig: Android-Chrome übergibt den Download an den Download-Manager,
// der die Datei erst verzögert liest – ein frühes revokeObjectURL lässt den Download dort scheitern.
function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60000);
}

// Datei über das Teilen-Menü (Handy: iCloud Drive, Google Drive, Mail, Messenger …), sonst als Download.
// Liefert 'shared', 'downloaded' oder 'aborted' (Teilen abgebrochen).
export async function shareOrDownload(blob, filename, title) {
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type }) : null;
  if (isTouch && file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'aborted';
      // Teilen fehlgeschlagen -> Download
    }
  }
  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const bin = atob(b64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: (head.match(/data:([^;]+)/) || [])[1] || 'image/png' });
}

// Zeichenfläche sofort (ohne Warten) in ein PNG umwandeln; null, wenn das nicht geht
export function canvasToBlobSync(c) {
  try {
    const url = c.toDataURL('image/png');
    return url.startsWith('data:image/png') ? dataUrlToBlob(url) : null;
  } catch {
    return null;
  }
}

// toBlob liefert auf manchen Handys null (Speicher knapp) -> Rückfall auf toDataURL
export const canvasToBlob = (c) => new Promise(resolve => {
  try {
    c.toBlob(b => resolve(b && b.size ? b : canvasToBlobSync(c)), 'image/png');
  } catch {
    resolve(canvasToBlobSync(c));
  }
});

// Chrome lässt pro Seite nur einen Download zu, bis der Nutzer wieder mit der Seite interagiert. Am Handy zählt
// dafür nur ein Touch-Ereignis – und das meldet Chrome nur, wenn die Seite Touch-Listener hat. Ohne diesen
// (leeren, passiven) Listener blockiert Android-Chrome den zweiten Download (z. B. Bericht nach Grafik) bis zum Neuladen.
export function enableRepeatDownloads() {
  const noop = () => {};
  document.addEventListener('touchstart', noop, { passive: true });
  document.addEventListener('pointerdown', noop, { passive: true });
}
