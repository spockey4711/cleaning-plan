# 🧽 Putzplan

Automatisierter, rotierender Putzplan für eine WG. Verteilt jede Woche per E-Mail
die Aufgaben (Bad / Wohnzimmer / Küche), rotierend, und schickt jedem einen
**„Erledigt"-Button**. Wer abhakt, löst Info-Mails an die anderen aus (mit
eskalierenden Motivations-/Mahntexten). Sind alle fertig, kommt eine
„Alles sauber"-Mail an alle. Zusätzlich gehen zeitbasierte Reminder an alle,
die noch offen sind.

## Funktionsweise

- **Rotation** ist an die ISO-Kalenderwoche gekoppelt (`Aufgabe = (personIndex + Wochenzähler) % n`),
  bleibt also über Neustarts stabil. Jede:r durchläuft über 3 Wochen alle Aufgaben.
- **Erledigt-Links** enthalten ein HMAC-signiertes Token (Person + Woche + Aufgabe).
  Niemand kann fremde Aufgaben abhaken oder Werte fälschen.
- **Prefetch-Schutz**: Der Link öffnet nur eine Bestätigungsseite; abgehakt wird
  erst per Button (POST). So lösen Mail-Scanner nichts versehentlich aus.
- **Idempotent**: Doppeltes Abhaken oder mehrfache Cron-Läufe erzeugen keine Doppelmails
  (Status in SQLite, `data/cleaning.sqlite`).

## Setup

```bash
npm install
cp .env.example .env
# .env ausfüllen (Namen, E-Mails, RESEND_API_KEY, PUBLIC_BASE_URL, TOKEN_SECRET)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # TOKEN_SECRET erzeugen
```

`RESEND_API_KEY` gibt es kostenlos auf https://resend.com. Zum echten Versand am
besten eine eigene Domain in Resend verifizieren und `MAIL_FROM` darauf setzen
(sonst landen Mails evtl. im Spam). Zum Testen genügt `onboarding@resend.dev`.

## Wichtig: `PUBLIC_BASE_URL`

Die Erledigt-Links zeigen auf diese URL. Sie muss von den Handys deiner
Mitbewohner erreichbar sein — also die öffentliche Adresse deines VPS
(idealerweise mit HTTPS über einen Reverse-Proxy wie Caddy/nginx),
z.B. `https://putzplan.deine-domain.de`. `localhost` funktioniert nur lokal.

## Testen (ohne echte Mails)

```bash
MAIL_DRYRUN=true npm run dev          # Server, Mails werden nur geloggt
npx tsx src/cli.ts preview            # Rotation der nächsten Wochen anzeigen
MAIL_DRYRUN=true npx tsx src/cli.ts send-week
npx tsx src/cli.ts status
```

## Betrieb

```bash
npm run build      # -> dist/
npm start          # startet Server + Cron-Scheduler
```

Der Prozess hält sich selbst am Laufen: Fastify-Server für die Buttons +
`node-cron` für die Zeitpläne. Kein externer Cron nötig.

### Zeitplan (in `.env`)

| Variable | Standard | Bedeutung |
|---|---|---|
| `CRON_WEEKLY` | `0 9 * * 1` | Wochenmail mit Aufgabenverteilung (Mo 09:00) |
| `CRON_REMINDER_1` | `0 18 * * 4` | Reminder freundlich (Do 18:00) |
| `CRON_REMINDER_2` | `0 18 * * 6` | Reminder deutlich (Sa 18:00) |
| `CRON_REMINDER_3` | `0 18 * * 0` | Reminder streng (So 18:00) |
| `TZ` | `Europe/Berlin` | Zeitzone für die Cron-Zeiten |

Anderen Starttag als Montag? `CRON_WEEKLY` anpassen (letzte Zahl = Wochentag, 0=So..6=Sa).

### Als systemd-Dienst (VPS)

```bash
# Code nach /opt/cleaning-plan, dann:
npm ci && npm run build
sudo cp deploy/cleaning-plan.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cleaning-plan
sudo journalctl -u cleaning-plan -f
```

## Endpoints

- `GET /status` — Übersicht: wer ist diese Woche dran, was ist erledigt
- `GET /complete?token=…` — Bestätigungsseite (hakt noch nicht ab)
- `POST /complete` — hakt ab (nur über den Button)
