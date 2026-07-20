import { Resend } from 'resend';
import { config } from './config.js';
import { Email } from './templates.js';

// MAIL_DRYRUN=true → nichts wird verschickt, nur geloggt (zum Testen ohne echten Key).
const DRYRUN = (process.env.MAIL_DRYRUN ?? 'false').toLowerCase() === 'true';
const resend = new Resend(config.resendApiKey);

export async function sendEmail(to: string, email: Email): Promise<void> {
  if (DRYRUN) {
    console.log(`[mail:dryrun] "${email.subject}" -> ${to}`);
    return;
  }
  const { error } = await resend.emails.send({
    from: config.mailFrom,
    to,
    subject: email.subject,
    html: email.html,
    text: email.text,
  });
  if (error) {
    throw new Error(`Mailversand an ${to} fehlgeschlagen: ${JSON.stringify(error)}`);
  }
  console.log(`[mail] "${email.subject}" -> ${to}`);
}
