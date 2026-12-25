// Auswahl „Willkommen“ statt der leeren Startseite (Nutzer 2026-12-25), siehe ui/welcome.js.
import { MASTER_LISTS } from './masterLists.js';
import { hasShooter } from './people.js';

/** Noch nichts angelegt? data: { sessions, trash, shooter, isDirty, <Stammdaten-Listen> } */
export const isAppEmpty = (data) => !data.sessions.length && !data.trash.length && !data.isDirty && !hasShooter(data.shooter)
  && MASTER_LISTS.every(({ key }) => !data[key].length);
