import { Assignment } from './rotation.js';
import { completeUrl } from './tokens.js';

const BRAND = '#3b7d5c';

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2933;">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px;">
    <div style="background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.06);">
      <div style="background:${BRAND};padding:20px 28px;">
        <h1 style="margin:0;color:#fff;font-size:18px;">🧽 Putzplan</h1>
      </div>
      <div style="padding:28px;">
        <h2 style="margin:0 0 16px;font-size:20px;">${title}</h2>
        ${bodyHtml}
      </div>
    </div>
    <p style="text-align:center;color:#9aa5b1;font-size:12px;margin:16px 0 0;">
      Automatisch versendet vom Haushalts-Putzplan.
    </p>
  </div>
</body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;
    padding:14px 28px;border-radius:10px;font-weight:600;font-size:16px;">${label}</a>`;
}

export interface Email {
  subject: string;
  html: string;
  text: string;
}

/** Wochenmail an eine Person: ihre Aufgabe + Erledigt-Button. */
export function weeklyEmail(a: Assignment, weekId: string): Email {
  const url = completeUrl({ w: weekId, p: a.person.index, t: a.taskIndex });
  const subject = `Deine Aufgabe diese Woche: ${a.task}`;
  const html = layout(
    `Hallo ${a.person.name}! 👋`,
    `<p style="font-size:16px;line-height:1.5;">Deine Putz-Aufgabe für diese Woche ist:</p>
     <p style="font-size:22px;font-weight:700;margin:8px 0 24px;">🧹 ${a.task}</p>
     <p style="font-size:15px;line-height:1.5;color:#52606d;">
       Wenn du fertig bist, klick unten – deine Mitbewohner werden dann automatisch informiert.</p>
     <p style="margin:24px 0;">${button(url, '✅ Aufgabe erledigt')}</p>
     <p style="font-size:13px;color:#9aa5b1;">Woche ${weekId}</p>`,
  );
  const text = `Hallo ${a.person.name}!\n\nDeine Putz-Aufgabe diese Woche: ${a.task}\n\nErledigt melden: ${url}\n\nWoche ${weekId}`;
  return { subject, html, text };
}

/** Info an die anderen, wenn jemand fertig ist. `rank` = wievielte:r fertig (1..n-1). */
export function completedNotifyEmail(
  doneName: string,
  doneTask: string,
  recipient: Assignment,
  weekId: string,
  rank: number,
): Email {
  // Eskalierende Ansprache an die, die noch dran sind.
  const messages: Record<number, { line: string; emoji: string }> = {
    1: {
      emoji: '💪',
      line: `${doneName} hat „${doneTask}" schon erledigt – ein:e runter, du schaffst das locker!`,
    },
    2: {
      emoji: '⏰',
      line: `Jetzt sind schon zwei fertig – du bist die/der Letzte. Bitte diese Woche noch erledigen!`,
    },
  };
  const m = messages[rank] ?? messages[1];
  const url = completeUrl({ w: weekId, p: recipient.person.index, t: recipient.taskIndex });
  const subject =
    rank >= 2
      ? `⏰ Nur noch du: ${recipient.task}`
      : `${doneName} ist fertig – deine Aufgabe: ${recipient.task}`;
  const html = layout(
    `Hallo ${recipient.person.name}! ${m.emoji}`,
    `<p style="font-size:16px;line-height:1.5;">${m.line}</p>
     <p style="font-size:15px;line-height:1.5;color:#52606d;">Deine Aufgabe diese Woche:</p>
     <p style="font-size:22px;font-weight:700;margin:8px 0 24px;">🧹 ${recipient.task}</p>
     <p style="margin:24px 0;">${button(url, '✅ Aufgabe erledigt')}</p>`,
  );
  const text = `Hallo ${recipient.person.name}!\n\n${m.line}\n\nDeine Aufgabe: ${recipient.task}\nErledigt melden: ${url}`;
  return { subject, html, text };
}

/** Reminder an eine noch offene Person. `level` 1..3 = eskalierend. */
export function reminderEmail(a: Assignment, weekId: string, level: number): Email {
  const tones: Record<number, { subject: string; line: string; emoji: string }> = {
    1: {
      emoji: '🙂',
      subject: `Erinnerung: ${a.task} steht noch aus`,
      line: `kleine freundliche Erinnerung – deine Aufgabe „${a.task}" wartet noch auf dich. Am besten gleich erledigen! 🙂`,
    },
    2: {
      emoji: '⚠️',
      subject: `Bitte erledigen: ${a.task}`,
      line: `die Woche ist bald rum und „${a.task}" ist noch offen. Bitte zeitnah erledigen, damit es fair bleibt.`,
    },
    3: {
      emoji: '🚨',
      subject: `Letzte Mahnung: ${a.task} noch nicht erledigt!`,
      line: `das ist die letzte Erinnerung: „${a.task}" ist immer noch nicht erledigt. Bitte heute noch machen – die anderen warten auf dich!`,
    },
  };
  const t = tones[level] ?? tones[1];
  const url = completeUrl({ w: weekId, p: a.person.index, t: a.taskIndex });
  const html = layout(
    `Hallo ${a.person.name} ${t.emoji}`,
    `<p style="font-size:16px;line-height:1.5;">${t.line}</p>
     <p style="font-size:22px;font-weight:700;margin:16px 0 24px;">🧹 ${a.task}</p>
     <p style="margin:24px 0;">${button(url, '✅ Jetzt als erledigt melden')}</p>`,
  );
  const text = `Hallo ${a.person.name}!\n\n${t.line}\n\nAufgabe: ${a.task}\nErledigt melden: ${url}`;
  return { subject: t.subject, html, text };
}

/** Abschlussmail an alle, wenn die ganze Wohnung sauber ist. */
export function allDoneEmail(assignments: Assignment[], weekId: string): Email {
  const list = assignments
    .map((a) => `<li style="margin:4px 0;">${a.person.name} – ${a.task}</li>`)
    .join('');
  const html = layout(
    'Alles blitzeblank! ✨',
    `<p style="font-size:16px;line-height:1.5;">Diese Woche haben alle ihre Aufgaben erledigt – die Wohnung ist sauber! 🎉</p>
     <ul style="font-size:15px;color:#52606d;padding-left:20px;">${list}</ul>
     <p style="font-size:15px;color:#52606d;">Danke euch – bis nächste Woche!</p>`,
  );
  const text =
    `Alles sauber geputzt! ✨\n\nDiese Woche erledigt:\n` +
    assignments.map((a) => `- ${a.person.name}: ${a.task}`).join('\n') +
    `\n\nDanke euch!`;
  return { subject: '✨ Alles sauber geputzt – danke euch!', html, text };
}
