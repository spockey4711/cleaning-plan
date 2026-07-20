import { config } from './config.js';
import { assignmentsForDate, Assignment } from './rotation.js';
import { weekId } from './week.js';
import {
  getCompletions,
  isComplete,
  markComplete,
  markSent,
  wasSent,
} from './db.js';
import { sendEmail } from './mailer.js';
import {
  allDoneEmail,
  completedNotifyEmail,
  reminderEmail,
  weeklyEmail,
} from './templates.js';

/** Wochenmail an alle senden (idempotent pro Woche). */
export async function sendWeekly(date = new Date()): Promise<void> {
  const wid = weekId(date);
  if (wasSent(wid, 'weekly')) {
    console.log(`[weekly] ${wid} bereits versendet – übersprungen.`);
    return;
  }
  const assignments = assignmentsForDate(date);
  for (const a of assignments) {
    await sendEmail(a.person.email, weeklyEmail(a, wid));
  }
  markSent(wid, 'weekly');
  console.log(`[weekly] ${wid}: ${assignments.length} Aufgaben verteilt.`);
}

/** Eskalierender Reminder (level 1..3) nur an noch Offene (idempotent pro Level/Woche). */
export async function sendReminders(level: number, date = new Date()): Promise<void> {
  const wid = weekId(date);
  const kind = `reminder:${level}`;
  if (wasSent(wid, kind)) {
    console.log(`[reminder ${level}] ${wid} bereits versendet – übersprungen.`);
    return;
  }
  // Wochenmail muss erst raus sein, sonst kennen die Leute ihre Aufgabe nicht.
  if (!wasSent(wid, 'weekly')) {
    console.log(`[reminder ${level}] ${wid}: Wochenmail noch nicht versendet – übersprungen.`);
    return;
  }
  const assignments = assignmentsForDate(date);
  const open = assignments.filter((a) => !isComplete(wid, a.person.index));
  for (const a of open) {
    await sendEmail(a.person.email, reminderEmail(a, wid, level));
  }
  markSent(wid, kind);
  console.log(`[reminder ${level}] ${wid}: ${open.length} offene erinnert.`);
}

export type CompletionResult =
  | { status: 'done'; assignment: Assignment; alreadyDone: false }
  | { status: 'already'; assignment: Assignment; alreadyDone: true };

/**
 * Verarbeitet ein Abhaken. Markiert erledigt, benachrichtigt die anderen mit
 * eskalierendem Ton und schickt bei Vollständigkeit die Abschlussmail an alle.
 * Idempotent: erneutes Abhaken löst keine weiteren Mails aus.
 */
export async function handleCompletion(
  personIndex: number,
  taskIndex: number,
  date = new Date(),
): Promise<CompletionResult> {
  const wid = weekId(date);
  const assignments = assignmentsForDate(date);
  const mine = assignments.find((a) => a.person.index === personIndex)!;

  const isNew = markComplete(wid, personIndex, taskIndex);
  if (!isNew) {
    return { status: 'already', assignment: mine, alreadyDone: true };
  }

  const completions = getCompletions(wid);
  const doneCount = completions.length;

  if (doneCount >= config.count) {
    // Alle fertig → Abschlussmail an alle (nur einmal).
    if (markSent(wid, 'all_done')) {
      for (const a of assignments) {
        await sendEmail(a.person.email, allDoneEmail(assignments, wid));
      }
    }
  } else {
    // Andere informieren – Ton eskaliert mit Anzahl schon Erledigter.
    const others = assignments.filter(
      (a) => a.person.index !== personIndex && !isComplete(wid, a.person.index),
    );
    for (const other of others) {
      await sendEmail(
        other.person.email,
        completedNotifyEmail(mine.person.name, mine.task, other, wid, doneCount),
      );
    }
  }

  return { status: 'done', assignment: mine, alreadyDone: false };
}
