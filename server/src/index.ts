import { startServer } from './server';

const port = Number(process.env.PORT ?? '3000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

void startServer({
  host: process.env.HOST ?? '127.0.0.1',
  port,
}).catch((error: unknown) => {
  if (error instanceof Error) {
    console.error('Unable to start the aiResort API:', error.message);
  } else {
    console.error('Unable to start the aiResort API due to an unknown error.');
  }
  process.exitCode = 1;
});
