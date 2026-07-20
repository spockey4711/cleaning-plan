import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DB_PATH = process.env.DB_PATH ?? 'data/cleaning.sqlite';
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS completions (
    week_id      TEXT NOT NULL,
    person_index INTEGER NOT NULL,
    task_index   INTEGER NOT NULL,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (week_id, person_index)
  );

  -- Merkt, welche automatischen Mails pro Woche schon raus sind (Idempotenz).
  CREATE TABLE IF NOT EXISTS sent_log (
    week_id TEXT NOT NULL,
    kind    TEXT NOT NULL,   -- 'weekly' | 'reminder:1' | 'reminder:2' | 'reminder:3' | 'all_done'
    sent_at TEXT NOT NULL,
    PRIMARY KEY (week_id, kind)
  );
`);

export interface Completion {
  week_id: string;
  person_index: number;
  task_index: number;
  completed_at: string;
}

/** Markiert eine Aufgabe als erledigt. Gibt false zurück, wenn schon erledigt (idempotent). */
export function markComplete(weekId: string, personIndex: number, taskIndex: number): boolean {
  const info = db
    .prepare(
      `INSERT OR IGNORE INTO completions (week_id, person_index, task_index, completed_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(weekId, personIndex, taskIndex, new Date().toISOString());
  return info.changes > 0;
}

export function getCompletions(weekId: string): Completion[] {
  return db
    .prepare(`SELECT * FROM completions WHERE week_id = ?`)
    .all(weekId) as Completion[];
}

export function isComplete(weekId: string, personIndex: number): boolean {
  const row = db
    .prepare(`SELECT 1 FROM completions WHERE week_id = ? AND person_index = ?`)
    .get(weekId, personIndex);
  return !!row;
}

/** Registriert eine gesendete Mail-Art. Gibt false zurück, wenn schon gesendet. */
export function markSent(weekId: string, kind: string): boolean {
  const info = db
    .prepare(`INSERT OR IGNORE INTO sent_log (week_id, kind, sent_at) VALUES (?, ?, ?)`)
    .run(weekId, kind, new Date().toISOString());
  return info.changes > 0;
}

export function wasSent(weekId: string, kind: string): boolean {
  return !!db.prepare(`SELECT 1 FROM sent_log WHERE week_id = ? AND kind = ?`).get(weekId, kind);
}
