import { generateEndpointSecret } from '../utils/crypto.js';

const createEndpointSchema = {
  body: {
    type: 'object',
    required: ['url', 'event_types'],
    additionalProperties: false,
    properties: {
      url: {
        type: 'string',
        format: 'uri',
        pattern: '^https?://',
      },
      event_types: {
        type: 'array',
        minItems: 1,
        uniqueItems: true,
        items: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
        },
      },
    },
  },
};

export function registerEndpointRoutes(app, pool, authenticate) {
  app.post(
    '/endpoints',
    {
      schema: createEndpointSchema,
      preHandler: authenticate,
    },
    async (request, reply) => {
      const { url, event_types } = request.body;
      const secret = generateEndpointSecret();

      const { rows } = await pool.query(
        `INSERT INTO endpoints (merchant_id, url, event_types, secret)
         VALUES ($1, $2, $3, $4)
         RETURNING id, merchant_id, url, event_types, is_active, created_at`,
        [request.merchant.id, url, event_types, secret]
      );

      return reply.code(201).send(rows[0]);
    }
  );
}
