/**
 * @jest-environment node
 */
import { describe, expect, it } from '@jest/globals';
import { buildApi } from './app';
import { startServer } from './server';

describe('Fastify API health endpoint', () => {
  it('returns a minimal unauthenticated liveness response', async () => {
    const app = buildApi();

    try {
      const response = await app.inject({ method: 'GET', url: '/health' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ status: 'ok' });
    } finally {
      await app.close();
    }
  });

  it('starts on the configured host and port', async () => {
    const app = await startServer({ host: '127.0.0.1', port: 0 });

    try {
      expect(app.server.listening).toBe(true);
      expect((await app.inject('/health')).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });
});
