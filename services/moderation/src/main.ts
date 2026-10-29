import { createApp } from './app.js';
import { loadAndValidateEnv } from './config/env.js';

async function bootstrap() {
  const env = loadAndValidateEnv();
  const app = await createApp();
  await app.listen(env.port);
  console.log(`[Moderation] Service listening on port ${env.port}`);
}

bootstrap().catch((err) => {
  console.error('[Moderation] Failed to bootstrap:', err);
  process.exit(1);
});
