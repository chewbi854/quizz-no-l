import 'dotenv/config';
import { createQuizBattleServer } from './app.ts';

const PORT = Number(process.env.PORT) || 3001;
const { httpServer, dispose } = createQuizBattleServer();

const shutdown = () => {
  dispose();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref?.();
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Quiz Battle server listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});
