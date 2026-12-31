import app from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { startJobs } from './jobs/index.js';

try {
  await connectDatabase();
  console.log('Connected to MongoDB');
  startJobs();
  app.listen(env.port, (error) => {
    if (error) throw error;
    console.log(`API running on http://localhost:${env.port}`);
  });
} catch (error) {
  console.error('Could not start the server:', error.message);
  process.exit(1);
}
