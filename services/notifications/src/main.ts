import { createApp } from './app.js';
import { loadAndValidateEnv } from './config/env.js';

async function bootstrap() {
  const env = loadAndValidateEnv();
  const app = await createApp({ envConfig: env });
  await app.listen(env.port);
  console.log(`[NotificationsService] Running on port ${env.port}`);
}

void bootstrap();
