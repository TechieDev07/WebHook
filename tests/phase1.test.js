import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import { buildApp } from '../src/app.js';
import { runMigrations } from '../src/migrate.js';

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  'postgres://postgres:postgres@localhost:5432/webhook_test';

describe('Phase 1: Auth and Validation', () => {
  let app;
  let pool;

  before(async () => {
    await runMigrations(TEST_DB_URL);
    const built = buildApp({ connectionString: TEST_DB_URL, logger: false });
    app = built.app;
    pool = built.pool;
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE merchants CASCADE');
  });

  after(async () => {
    await app.close();
  });

  describe('POST /merchants (validation)', () => {
    it('rejects missing name with 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/merchants',
        payload: {},
      });
      assert.equal(res.statusCode, 400);
    });

    it('rejects blank name with 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/merchants',
        payload: { name: '   ' },
      });
      assert.equal(res.statusCode, 400);
    });

    it('creates a merchant and stores hashed API key', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/merchants',
        payload: { name: 'Acme Corp' },
      });
      assert.equal(res.statusCode, 201);
      const body = res.json();
      assert.ok(body.id);
      assert.equal(body.name, 'Acme Corp');
      assert.ok(body.api_key.startsWith('whk_'));

      const { rows } = await pool.query(
        'SELECT api_key_hash FROM merchants WHERE id = $1',
        [body.id]
      );
      assert.equal(rows.length, 1);
      assert.notEqual(rows[0].api_key_hash, body.api_key);
      assert.equal(rows[0].api_key_hash.length, 64);
    });
  });

  describe('POST /endpoints (auth & validation)', () => {
    it('rejects missing API key with 401', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/endpoints',
        payload: {
          url: 'https://example.com/webhook',
          event_types: ['order.created'],
        },
      });
      assert.equal(res.statusCode, 401);
    });

    it('rejects invalid API key with 401', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/endpoints',
        headers: { 'x-api-key': 'whk_invalid_key' },
        payload: {
          url: 'https://example.com/webhook',
          event_types: ['order.created'],
        },
      });
      assert.equal(res.statusCode, 401);
    });

    it('rejects invalid URL with 400', async () => {
      const mRes = await app.inject({
        method: 'POST',
        url: '/merchants',
        payload: { name: 'Acme' },
      });
      const { api_key } = mRes.json();

      const res = await app.inject({
        method: 'POST',
        url: '/endpoints',
        headers: { 'x-api-key': api_key },
        payload: {
          url: 'not-a-url',
          event_types: ['order.created'],
        },
      });
      assert.equal(res.statusCode, 400);
    });

    it('rejects empty event_types with 400', async () => {
      const mRes = await app.inject({
        method: 'POST',
        url: '/merchants',
        payload: { name: 'Acme' },
      });
      const { api_key } = mRes.json();

      const res = await app.inject({
        method: 'POST',
        url: '/endpoints',
        headers: { 'x-api-key': api_key },
        payload: {
          url: 'https://example.com/webhook',
          event_types: [],
        },
      });
      assert.equal(res.statusCode, 400);
    });

    it('registers an endpoint with valid API key and payload', async () => {
      const mRes = await app.inject({
        method: 'POST',
        url: '/merchants',
        payload: { name: 'Acme' },
      });
      const merchant = mRes.json();

      const res = await app.inject({
        method: 'POST',
        url: '/endpoints',
        headers: { authorization: `Bearer ${merchant.api_key}` },
        payload: {
          url: 'https://example.com/webhook',
          event_types: ['order.created', 'order.paid'],
        },
      });
      assert.equal(res.statusCode, 201);
      const body = res.json();
      assert.equal(body.merchant_id, merchant.id);
      assert.equal(body.url, 'https://example.com/webhook');
      assert.deepEqual(body.event_types, ['order.created', 'order.paid']);
      assert.equal(body.is_active, true);
    });
  });
});
