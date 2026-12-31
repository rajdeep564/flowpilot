// Turns an existing account into an admin: npm run make:admin -- name@example.com
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { ROLES } from '../src/config/constants.js';
import { User } from '../src/models/user.model.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run make:admin -- name@example.com');
  process.exit(1);
}
await connectDatabase();
const user = await User.findOneAndUpdate({ email }, { role: ROLES.ADMIN });
console.log(user ? `${email} is now an admin` : `No account found for ${email}. Sign up first.`);
await disconnectDatabase();
