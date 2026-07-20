import cron from 'node-cron';
import { config } from './config.js';
import { sendWeekly, sendReminders } from './actions.js';

export function startScheduler(): void {
  const opts = { timezone: config.tz };

  cron.schedule(
    config.cronWeekly,
    () => {
      sendWeekly().catch((e) => console.error('[cron weekly]', e));
    },
    opts,
  );
  console.log(`[cron] Wochenmail: "${config.cronWeekly}" (${config.tz})`);

  config.cronReminders.forEach((expr, i) => {
    const level = i + 1;
    cron.schedule(
      expr,
      () => {
        sendReminders(level).catch((e) => console.error(`[cron reminder ${level}]`, e));
      },
      opts,
    );
    console.log(`[cron] Reminder ${level}: "${expr}" (${config.tz})`);
  });
}
