#!/usr/bin/env node
/**
 * CLI script to grant a platform role to a person in identity.
 * Usage: node scripts/grant-ops-role.mjs <email-or-phone> <role>
 * Roles: ops_reviewer | fulfilment | support | super_admin
 */
import { createRequire } from 'node:module';

// The production image keeps only each package's own dependencies, so take the driver from shared.
const { MongoClient } = createRequire(new URL('../packages/shared/package.json', import.meta.url))('mongodb');

const [identifier, role] = process.argv.slice(2);
const VALID_ROLES = ['ops_reviewer', 'fulfilment', 'support', 'super_admin'];

if (!identifier || !role || !VALID_ROLES.includes(role)) {
  console.error(`Usage: node scripts/grant-ops-role.mjs <email-or-phone> <${VALID_ROLES.join('|')}>`);
  process.exit(1);
}

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge';
const client = new MongoClient(mongoUri);

async function run() {
  await client.connect();
  const db = client.db();
  const persons = db.collection('persons');

  const query = identifier.includes('@')
    ? { email: identifier.trim().toLowerCase() }
    : { phone: identifier.trim() };

  const person = await persons.findOne(query);
  if (!person) {
    console.error(`Person with ${JSON.stringify(query)} not found`);
    process.exit(1);
  }

  const existingRoles = Array.isArray(person.platformRoles) ? person.platformRoles : [];
  if (existingRoles.includes(role)) {
    console.log(`Person ${person.userId} already has platform role "${role}".`);
  } else {
    const updatedRoles = [...existingRoles, role];
    await persons.updateOne(
      { userId: person.userId },
      { $set: { platformRoles: updatedRoles, updatedAt: new Date().toISOString() } }
    );
    console.log(`Granted platform role "${role}" to person ${person.userId} (${person.email || person.phone}).`);
  }

  await client.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
