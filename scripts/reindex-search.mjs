#!/usr/bin/env node
/**
 * CLI and programmatic script to reindex search documents (SearchDoc) from
 * organizations, company_profiles, and member_profiles into search_documents (F26, N03 / M9).
 *
 * Usage:
 *   node scripts/reindex-search.mjs
 *   MONGODB_URI=... node scripts/reindex-search.mjs
 */

import { MongoClient } from 'mongodb';
import { fileURLToPath } from 'node:url';

export const INDUSTRIES = [
  {
    id: 'manufacturing',
    name: 'Manufacturing',
    aliases: ['manufacturing', 'manufacturer', 'factory', 'industrial', 'steel', 'fabrication', 'machining', 'plastics', 'chemicals', 'pharma', 'textiles', 'packaging'],
  },
  {
    id: 'business-services',
    name: 'Business services',
    aliases: ['services', 'consulting', 'it', 'software', 'technology', 'logistics', 'staffing', 'marketing', 'finance', 'facility'],
  },
  {
    id: 'construction',
    name: 'Construction and infrastructure',
    aliases: ['construction', 'infrastructure', 'real estate', 'builders', 'epc', 'civil'],
  },
  {
    id: 'trading',
    name: 'Trading and distribution',
    aliases: ['trading', 'trader', 'distribution', 'distributor', 'wholesale', 'dealer'],
  },
  {
    id: 'retail',
    name: 'Retail',
    aliases: ['retail', 'shop', 'store'],
  },
  {
    id: 'healthcare',
    name: 'Healthcare',
    aliases: ['healthcare', 'hospital', 'clinic', 'diagnostics'],
  },
  {
    id: 'education',
    name: 'Education and training',
    aliases: ['education', 'training', 'school', 'college', 'institute'],
  },
  {
    id: 'hospitality',
    name: 'Hospitality and food',
    aliases: ['hospitality', 'hotel', 'restaurant', 'catering'],
  },
];

export function industriesFor(text) {
  if (!text) return [];
  const t = String(text).toLowerCase();
  const exact = INDUSTRIES.find((i) => i.name.toLowerCase() === t || i.id === t);
  if (exact) return [exact.id];
  return INDUSTRIES.filter((i) => i.aliases.some((a) => t.includes(a))).map((i) => i.id).slice(0, 3);
}

export function citySlug(city) {
  if (!city) return undefined;
  const slug = String(city).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug || undefined;
}

/**
 * Reindexes all organizations and member profiles into the search_documents collection.
 * @param {import('mongodb').Db} db
 * @param {{ logger?: (msg: string) => void }} [options]
 * @returns {Promise<{ companies: number; members: number; total: number; durationMs: number }>}
 */
export async function reindexSearch(db, options = {}) {
  const log = options.logger || ((msg) => console.log(`[reindex-search] ${msg}`));
  const startTime = Date.now();

  const searchCollection = db.collection('search_documents');
  const orgsCollection = db.collection('organizations');
  const companyProfilesCollection = db.collection('company_profiles');
  const memberProfilesCollection = db.collection('member_profiles');

  log('Ensuring search index specifications...');
  await searchCollection.createIndex({ id: 1 }, { unique: true });
  await searchCollection.createIndex({ kind: 1, citySlug: 1, industries: 1 });
  await searchCollection.createIndex({ name: 1 });

  // 1. Reindex Organizations
  log('Scanning organizations...');
  const orgs = await orgsCollection.find({}).toArray();
  let companiesIndexed = 0;

  for (const org of orgs) {
    if (!org.name || !org.id) continue;
    const tenantId = String(org.id);

    // Look for company profile (may be keyed by id or tenantId)
    const profile = await companyProfilesCollection.findOne({
      $or: [{ id: tenantId }, { tenantId }],
    });

    const lapsed = org.status === 'lapsed' || profile?.status === 'lapsed';
    const city = org.city || profile?.company?.city;
    const industry = org.industry || profile?.company?.industry;

    let tags = [];
    let body;
    let hasCatalogue = false;
    let indexable = true;
    let completeness;

    if (profile) {
      if (!lapsed) {
        const prodNames = (profile.products || []).map((p) => p.name).filter(Boolean);
        const prodCategories = Array.from(new Set((profile.products || []).map((p) => p.category).filter(Boolean)));
        const servNames = (profile.services || []).map((s) => s.name).filter(Boolean);
        tags = [...prodNames, ...prodCategories, ...servNames].slice(0, 300);
      }
      const portfolioTitles = lapsed ? [] : (profile.portfolio || []).map((w) => w.title).filter(Boolean);
      const bodyParts = [profile.about || org.about, ...portfolioTitles].filter(Boolean);
      body = bodyParts.join(' · ').slice(0, 4000) || undefined;
      hasCatalogue = !lapsed && (profile.products || []).length > 0;
      indexable = Boolean(profile.seoIndexable && !lapsed);
      const filled = [
        profile.about || org.about,
        profile.company?.logo || org.logo || org.brandKit?.logo,
        (profile.products || []).length > 0,
        city,
      ].filter(Boolean).length;
      completeness = filled / 4;
    } else {
      const filled = [org.about, org.logo || org.brandKit?.logo, false, city].filter(Boolean).length;
      completeness = filled / 4;
      body = org.about ? String(org.about).slice(0, 4000) : undefined;
    }

    const verified = Boolean(org.verifiedBadge || org.kybStatus === 'verified' || profile?.company?.verifiedBadge);
    const photoUrl = profile?.company?.logo || org.logo || org.brandKit?.logo;

    const doc = {
      id: `company:${tenantId}`,
      kind: 'company',
      actorId: tenantId,
      name: org.name,
      handle: org.slug || profile?.company?.slug,
      headline: [industry, city].filter(Boolean).join(' · ') || undefined,
      photoUrl,
      city,
      citySlug: citySlug(city),
      industries: industry ? industriesFor(industry) : [],
      tags,
      body,
      verified,
      plan: org.plan || 'starter',
      hasCatalogue,
      completeness,
      visibility: 'everyone',
      indexable,
      sizeBand: org.size,
      lastActiveAt: org.updatedAt || org.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await searchCollection.replaceOne({ id: doc.id }, doc, { upsert: true });
    companiesIndexed++;
  }

  // 2. Reindex Member Profiles
  log('Scanning member profiles...');
  const members = await memberProfilesCollection.find({}).toArray();
  let membersIndexed = 0;

  for (const member of members) {
    if (!member.personId || !member.name) continue;
    const personId = String(member.personId);

    const skills = Array.isArray(member.skills) ? member.skills : [];
    const filled = [member.photoUrl, member.headline, member.city, member.about, skills.length > 0].filter(Boolean).length;

    const doc = {
      id: `member:${personId}`,
      kind: 'member',
      actorId: personId,
      name: member.name,
      handle: member.handle,
      headline: member.headline,
      photoUrl: member.photoUrl,
      city: member.city,
      citySlug: citySlug(member.city),
      industries: [],
      tags: skills.slice(0, 30),
      body: member.about ? String(member.about).slice(0, 2000) : undefined,
      verified: false,
      hasCatalogue: false,
      completeness: filled / 5,
      visibility: member.visibility || 'everyone',
      indexable: false,
      lastActiveAt: member.updatedAt || member.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await searchCollection.replaceOne({ id: doc.id }, doc, { upsert: true });
    membersIndexed++;
  }

  const durationMs = Date.now() - startTime;
  log(`Reindexing complete: ${companiesIndexed} companies, ${membersIndexed} members in ${durationMs}ms`);

  return {
    companies: companiesIndexed,
    members: membersIndexed,
    total: companiesIndexed + membersIndexed,
    durationMs,
  };
}

// Direct CLI entrypoint
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge';
  const client = new MongoClient(uri);

  async function run() {
    await client.connect();
    const db = client.db();
    await reindexSearch(db);
    await client.close();
  }

  run().catch((err) => {
    console.error('[reindex-search] Error during search reindexing:', err);
    process.exit(1);
  });
}

