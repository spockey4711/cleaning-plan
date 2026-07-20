import { assignmentsForDate } from './rotation.js';
import { weekId } from './week.js';
import { getCompletions } from './db.js';
import { sendWeekly, sendReminders } from './actions.js';

/**
 * Kleines CLI zum manuellen Testen/Auslösen, unabhängig vom Cron.
 *   tsx src/cli.ts send-week
 *   tsx src/cli.ts send-reminder 1
 *   tsx src/cli.ts status
 *   tsx src/cli.ts preview   (zeigt die Rotation der nächsten Wochen)
 */
const cmd = process.argv[2];

async function run() {
  switch (cmd) {
    case 'send-week':
      await sendWeekly();
      break;
    case 'send-reminder': {
      const level = Number(process.argv[3] ?? 1);
      await sendReminders(level);
      break;
    }
    case 'status': {
      const wid = weekId();
      const done = new Set(getCompletions(wid).map((c) => c.person_index));
      console.log(`\nStatus Woche ${wid}:`);
      for (const a of assignmentsForDate()) {
        console.log(`  ${done.has(a.person.index) ? '✅' : '⏳'}  ${a.person.name.padEnd(14)} ${a.task}`);
      }
      break;
    }
    case 'preview': {
      console.log('\nRotation der nächsten 6 Wochen:');
      for (let i = 0; i < 6; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i * 7);
        const line = assignmentsForDate(d)
          .map((a) => `${a.person.name}:${a.task}`)
          .join('  |  ');
        console.log(`  ${weekId(d)}  ${line}`);
      }
      break;
    }
    default:
      console.log('Befehle: send-week | send-reminder <1..3> | status | preview');
  }
}

run().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
