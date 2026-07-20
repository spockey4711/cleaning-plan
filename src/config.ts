import 'dotenv/config';

function req(name: string): string {
  const v = process.env[name];
  if (!v || v.trim() === '') {
    throw new Error(`Fehlende Umgebungsvariable: ${name} (siehe .env.example)`);
  }
  return v.trim();
}

function list(name: string): string[] {
  return req(name)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const names = list('ROOMMATE_NAMES');
const emails = list('ROOMMATE_EMAILS');
const tasks = list('TASKS');

if (names.length !== emails.length) {
  throw new Error('ROOMMATE_NAMES und ROOMMATE_EMAILS müssen gleich viele Einträge haben.');
}
if (names.length !== tasks.length) {
  throw new Error(
    `Anzahl Personen (${names.length}) muss der Anzahl Aufgaben (${tasks.length}) entsprechen ` +
      '– jede Person bekommt pro Woche genau eine Aufgabe.',
  );
}

export interface Roommate {
  index: number;
  name: string;
  email: string;
}

export const roommates: Roommate[] = names.map((name, i) => ({
  index: i,
  name,
  email: emails[i],
}));

export const config = {
  roommates,
  tasks,
  count: names.length,
  resendApiKey: req('RESEND_API_KEY'),
  mailFrom: req('MAIL_FROM'),
  publicBaseUrl: req('PUBLIC_BASE_URL').replace(/\/$/, ''),
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? '0.0.0.0',
  tokenSecret: req('TOKEN_SECRET'),
  tz: process.env.TZ ?? 'Europe/Berlin',
  cronWeekly: process.env.CRON_WEEKLY ?? '0 9 * * 1',
  cronReminders: [
    process.env.CRON_REMINDER_1 ?? '0 18 * * 4',
    process.env.CRON_REMINDER_2 ?? '0 18 * * 6',
    process.env.CRON_REMINDER_3 ?? '0 18 * * 0',
  ],
  sendOnStart: (process.env.SEND_ON_START ?? 'false').toLowerCase() === 'true',
};
