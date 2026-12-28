import crypto from 'node:crypto';

export function generateApiKey() {
  return `whk_${crypto.randomBytes(24).toString('hex')}`;
}

export function hashApiKey(apiKey) {
  return crypto.createHash('sha256').update(apiKey).digest('hex');
}

export function generateEndpointSecret() {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}

export function safeEqual(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
