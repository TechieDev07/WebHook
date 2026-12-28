import { generateApiKey, hashApiKey } from '../utils/crypto.js';

const createMerchantSchema = {
  body: {
    type: 'object',
    required: ['name'],
    additionalProperties: false,
    properties: {
      name: {
        type: 'string',
        minLength: 1,
        maxLength: 120,
      },
    },
  },
};

export function registerMerchantRoutes(app, pool) {
  app.post('/merchants', { schema: createMerchantSchema }, async (request, reply) => {
    const name = request.body.name.trim();
    if (!name) {
      return reply.code(400).send({ error: 'Merchant name cannot be blank' });
    }

    const apiKey = generateApiKey();
    const apiKeyHash = hashApiKey(apiKey);

    const { rows } = await pool.query(
      `INSERT INTO merchants (name, api_key_hash)
       VALUES ($1, $2)
       RETURNING id, name, created_at`,
      [name, apiKeyHash]
    );

    return reply.code(201).send({
      id: rows[0].id,
      name: rows[0].name,
      api_key: apiKey,
      created_at: rows[0].created_at,
    });
  });
}
