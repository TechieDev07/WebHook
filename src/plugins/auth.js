import { hashApiKey, safeEqual } from '../utils/crypto.js';

function extractApiKey(request) {
  const headerKey = request.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim().length > 0) {
    return headerKey.trim();
  }

  const authHeader = request.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) {
      return token;
    }
  }

  return null;
}

export function createAuthHook(pool) {
  return async function authenticate(request, reply) {
    const apiKey = extractApiKey(request);
    if (!apiKey) {
      return reply.code(401).send({ error: 'Missing API key' });
    }

    const keyHash = hashApiKey(apiKey);
    const { rows } = await pool.query(
      'SELECT id, name, api_key_hash, created_at FROM merchants WHERE api_key_hash = $1',
      [keyHash]
    );

    if (rows.length === 0 || !safeEqual(rows[0].api_key_hash, keyHash)) {
      return reply.code(401).send({ error: 'Invalid API key' });
    }

    request.merchant = {
      id: rows[0].id,
      name: rows[0].name,
      created_at: rows[0].created_at,
    };
  };
}
