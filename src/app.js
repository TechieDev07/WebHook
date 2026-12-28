import Fastify from 'fastify';
import { createPool } from './db.js';
import { createAuthHook } from './plugins/auth.js';
import { registerMerchantRoutes } from './routes/merchants.js';
import { registerEndpointRoutes } from './routes/endpoints.js';

export function buildApp({ connectionString, logger = true } = {}) {
  const loggerConfig = logger
    ? {
        redact: {
          paths: ['req.headers["x-api-key"]', 'req.headers.authorization'],
          censor: '[REDACTED]',
        },
      }
    : false;

  const app = Fastify({ logger: loggerConfig });
  const pool = createPool(connectionString);
  const authenticate = createAuthHook(pool);

  registerMerchantRoutes(app, pool);
  registerEndpointRoutes(app, pool, authenticate);

  app.addHook('onClose', async () => {
    await pool.end();
  });

  return { app, pool };
}
