import { config } from './config.js';
import { buildServer } from './server.js';
import { startScheduler } from './scheduler.js';
import { sendWeekly } from './actions.js';

async function main() {
  const app = buildServer();
  await app.listen({ port: config.port, host: config.host });
  console.log(`[server] läuft auf http://${config.host}:${config.port}`);
  console.log(`[server] öffentliche Basis-URL: ${config.publicBaseUrl}`);

  startScheduler();

  if (config.sendOnStart) {
    console.log('[start] SEND_ON_START=true → sende Wochenverteilung sofort …');
    await sendWeekly();
  }
}

main().catch((e) => {
  console.error('Start fehlgeschlagen:', e);
  process.exit(1);
});
