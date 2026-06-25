import { createServer } from 'http';
import app from './app.js';
import { config } from './config/index.js';
import { initSocket } from './lib/socket.js';

const httpServer = createServer(app);
initSocket(httpServer);

httpServer.listen(config.port, () => {
  console.log(`Server: http://localhost:${config.port}`);
  console.log(`Env:    ${config.nodeEnv}`);
  console.log(`Health: http://localhost:${config.port}/api/health`);
});
