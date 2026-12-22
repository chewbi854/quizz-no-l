import 'dotenv/config';
import { createQuizBattleServer } from './app.ts';

const PORT = Number(process.env.PORT) || 3001;
const { httpServer } = createQuizBattleServer();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Quiz Battle server listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});
