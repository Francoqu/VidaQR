import { env } from './config/env.js';
import { createApp } from './app.js';
import { startOutboxWorker } from './jobs/outboxWorker.js';
import { startDailyRemindersJob } from './jobs/remindersJob.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`VidaQR backend escuchando en ${env.PUBLIC_BASE_URL} (puerto ${env.PORT})`);
  startOutboxWorker();
  startDailyRemindersJob();
});
