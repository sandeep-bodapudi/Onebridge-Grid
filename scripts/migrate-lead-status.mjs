#!/usr/bin/env node
/**
 * One-time migration: give every lead saved before statuses existed `status: "new"` and a last-activity time.
 * Safe to run more than once. Prints what it would do and changes nothing unless you pass --apply.
 *
 * Usage:
 *   node scripts/migrate-lead-status.mjs            (dry run)
 *   node scripts/migrate-lead-status.mjs --apply
 *   MONGODB_URI=... node scripts/migrate-lead-status.mjs
 */
import { MongoClient } from 'mongodb';
import { fileURLToPath } from 'node:url';

export async function migrateLeadStatus(db, { apply = false } = {}) {
  const leads = db.collection('leads');
  const filter = { $or: [{ status: { $exists: false } }, { lastActivityAt: { $exists: false } }] };
  const pending = await leads.countDocuments(filter);
  let changed = 0;
  if (apply && pending > 0) {
    const cursor = leads.find(filter);
    for await (const lead of cursor) {
      const set = {};
      if (!lead.status) set.status = 'new';
      if (!lead.lastActivityAt) set.lastActivityAt = lead.updatedAt ?? lead.createdAt ?? new Date();
      const res = await leads.updateOne({ _id: lead._id }, { $set: set });
      changed += res.modifiedCount;
    }
  }
  return { pending, changed, applied: apply };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/onebridge';
  const apply = process.argv.includes('--apply');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const result = await migrateLeadStatus(client.db(), { apply });
    console.log(
      apply
        ? `Updated ${result.changed} of ${result.pending} leads.`
        : `Dry run: ${result.pending} leads would get status "new". Run again with --apply to change them.`
    );
  } finally {
    await client.close();
  }
}
