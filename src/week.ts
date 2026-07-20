/**
 * ISO-8601 Kalenderwoche & Jahr. Woche beginnt Montag; KW1 enthält den 4. Januar.
 * Wir identifizieren jede Putz-Woche eindeutig über einen String "YYYY-Www",
 * z.B. "2026-W30". Daran wird die Rotation und der gespeicherte Status gekoppelt.
 */
export function isoWeek(date = new Date()): { year: number; week: number } {
  // Auf UTC-Mitternacht des Datums normalisieren, um Zeitzonen-Kantenfälle zu vermeiden.
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  // Donnerstag der aktuellen Woche bestimmt das ISO-Jahr.
  const dayNum = (d.getUTCDay() + 6) % 7; // Mo=0 ... So=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const week = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return { year: d.getUTCFullYear(), week };
}

/** Eindeutige Wochen-ID, z.B. "2026-W30". */
export function weekId(date = new Date()): string {
  const { year, week } = isoWeek(date);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Fortlaufender Wochen-Zähler seit einem Epochen-Montag – Basis der Rotation. */
export function weekCounter(date = new Date()): number {
  const epochMonday = Date.UTC(1970, 0, 5); // 5. Jan 1970 war ein Montag
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dayNum); // zurück auf Montag dieser Woche
  return Math.round((d.getTime() - epochMonday) / (7 * 24 * 3600 * 1000));
}
