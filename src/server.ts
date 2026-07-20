import Fastify from 'fastify';
import { config } from './config.js';
import { verifyToken, makeToken } from './tokens.js';
import { handleCompletion } from './actions.js';
import { assignmentsForDate } from './rotation.js';
import { isComplete } from './db.js';
import { weekId } from './week.js';

const PAGE_CSS = `body{margin:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2933;}
.card{max-width:480px;margin:48px auto;background:#fff;border-radius:14px;padding:36px 32px;box-shadow:0 1px 4px rgba(0,0,0,.08);text-align:center;}
h1{font-size:22px;margin:0 0 12px;}p{font-size:16px;line-height:1.5;color:#52606d;}
.task{font-size:24px;font-weight:700;color:#1f2933;margin:18px 0;}
button{background:#3b7d5c;color:#fff;border:0;padding:15px 30px;border-radius:10px;font-size:17px;font-weight:600;cursor:pointer;}
.done{color:#3b7d5c;font-size:40px;}`;

function page(title: string, body: string): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Putzplan</title>
<style>${PAGE_CSS}</style></head><body><div class="card">${body}</div></body></html>`;
}

export function buildServer() {
  const app = Fastify({ logger: false });

  // Formular-POST (application/x-www-form-urlencoded) parsen – ohne Extra-Dependency.
  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_req, body, done) => {
      const params = new URLSearchParams(body as string);
      done(null, Object.fromEntries(params));
    },
  );

  app.get('/', async (_req, reply) => {
    reply.type('text/html').send(page('Putzplan', '<h1>🧽 Putzplan läuft</h1>'));
  });

  // Statusseite: wer ist diese Woche dran, was ist erledigt.
  app.get('/status', async (_req, reply) => {
    const wid = weekId();
    const rows = assignmentsForDate()
      .map((a) => {
        const done = isComplete(wid, a.person.index);
        return `<tr><td style="padding:6px 12px;text-align:left;">${a.person.name}</td>
          <td style="padding:6px 12px;text-align:left;">${a.task}</td>
          <td style="padding:6px 12px;">${done ? '✅' : '⏳'}</td></tr>`;
      })
      .join('');
    reply.type('text/html').send(
      page(
        'Status',
        `<h1>Status Woche ${wid}</h1><table style="margin:16px auto;border-collapse:collapse;">
         <tr><th style="padding:6px 12px;text-align:left;">Person</th>
         <th style="padding:6px 12px;text-align:left;">Aufgabe</th><th>Status</th></tr>${rows}</table>`,
      ),
    );
  });

  // Bestätigungsseite. GET löst NICHTS aus (Schutz vor Mail-Prefetch/Scannern).
  app.get('/complete', async (req, reply) => {
    const token = (req.query as { token?: string }).token ?? '';
    const payload = verifyToken(token);
    if (!payload) {
      return reply
        .type('text/html')
        .send(page('Ungültig', '<h1>Ungültiger oder abgelaufener Link</h1><p>Bitte nutze den Link aus deiner aktuellen Putzplan-Mail.</p>'));
    }
    const person = config.roommates[payload.p];
    const task = config.tasks[payload.t];
    if (isComplete(payload.w, payload.p)) {
      return reply
        .type('text/html')
        .send(page('Erledigt', `<div class="done">✅</div><h1>Schon erledigt</h1><p>„${task}" ist für diese Woche bereits als erledigt markiert. Danke, ${person?.name}!</p>`));
    }
    // Button postet auf /complete → erst dann wird abgehakt.
    reply.type('text/html').send(
      page(
        'Bestätigen',
        `<h1>Hallo ${person?.name}! 👋</h1>
         <p>Möchtest du diese Aufgabe als erledigt melden?</p>
         <div class="task">🧹 ${task}</div>
         <form method="POST" action="/complete">
           <input type="hidden" name="token" value="${makeToken(payload)}">
           <button type="submit">✅ Ja, erledigt!</button>
         </form>
         <p style="font-size:13px;color:#9aa5b1;margin-top:20px;">Woche ${payload.w}</p>`,
      ),
    );
  });

  // Tatsächliches Abhaken – nur per POST.
  app.post('/complete', async (req, reply) => {
    const body = (req.body ?? {}) as { token?: string };
    const payload = verifyToken(body.token ?? '');
    if (!payload) {
      return reply
        .type('text/html')
        .send(page('Ungültig', '<h1>Ungültiger Link</h1>'));
    }
    const result = await handleCompletion(payload.p, payload.t);
    const name = result.assignment.person.name;
    const task = result.assignment.task;
    if (result.alreadyDone) {
      return reply
        .type('text/html')
        .send(page('Erledigt', `<div class="done">✅</div><h1>War schon erledigt</h1><p>Danke trotzdem, ${name}!</p>`));
    }
    reply
      .type('text/html')
      .send(page('Danke', `<div class="done">🎉</div><h1>Super, danke ${name}!</h1><p>„${task}" ist erledigt. Deine Mitbewohner sind informiert.</p>`));
  });

  return app;
}
