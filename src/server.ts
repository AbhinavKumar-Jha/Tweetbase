import { createServer } from 'node:http';
import app from './app.js';
import { env } from './config/env.js';

// Creating HTTP server
const server = createServer(app);

server.listen(env.PORT, env.HOST, () => {
  process.stdout.write(`${env.APP_NAME} is running at http://${env.HOST}:${env.PORT}\n`);
});
