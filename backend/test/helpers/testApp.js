import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

// Starts the app on a temporary database. Call it before importing other app files.
export async function startTestApp() {
  const mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongo.getUri('test');
  process.env.JWT_ACCESS_SECRET = 'test-secret';
  const { connectDatabase, disconnectDatabase } = await import('../../src/config/database.js');
  const { default: app } = await import('../../src/app.js');
  await connectDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  return {
    app,
    clear: () => Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany())),
    stop: async () => {
      await disconnectDatabase();
      await mongo.stop();
    },
  };
}
