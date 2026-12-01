import type { FastifyInstance } from 'fastify';
import { buildApi } from './app';

export async function startServer(options: {
  host: string;
  port: number;
}): Promise<FastifyInstance> {
  const app = buildApi();
  await app.listen(options);
  return app;
}
