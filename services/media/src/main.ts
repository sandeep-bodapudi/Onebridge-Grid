import { createApp } from './app.js';
import { loadEnv } from './config/env.js';

async function bootstrap() {
  const env = loadEnv();
  const app = await createApp({ envConfig: env });
  await app.listen(env.port);
  console.log(`[MediaService] Running on port ${env.port}`);
}

void bootstrap();
