import { config, Roommate } from './config.js';
import { weekCounter } from './week.js';

export interface Assignment {
  person: Roommate;
  task: string;
  taskIndex: number;
}

/**
 * Rotierende Zuteilung für eine Woche. Verschiebt die Aufgaben jede Woche um
 * eine Position, sodass jede:r reihum jede Aufgabe bekommt.
 *
 *   Aufgabe für Person i = tasks[(i + offset) % n]
 *
 * offset ist der fortlaufende Wochenzähler → stabil über Neustarts hinweg,
 * unabhängig davon, ob eine Woche mal ausgefallen ist.
 */
export function assignmentsForDate(date = new Date()): Assignment[] {
  const n = config.count;
  const offset = weekCounter(date);
  return config.roommates.map((person) => {
    const taskIndex = (person.index + offset) % n;
    return { person, task: config.tasks[taskIndex], taskIndex };
  });
}
