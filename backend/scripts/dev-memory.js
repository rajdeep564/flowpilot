// Runs the API with a temporary database, so no Atlas account is needed.
// All data is lost when it stops.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('flowpilot');
process.env.JWT_ACCESS_SECRET ||= 'local-development-only';
console.log('Using a temporary in-memory database');
await import('../src/server.js');
