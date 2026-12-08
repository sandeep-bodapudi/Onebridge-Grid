/**
 * What browser code may import: `@onebridge/shared/browser`. The main entry also carries the
 * database, mail and `node:` modules, which a web build cannot bundle. Add a file here only if it
 * and everything it imports run in a browser (`tests/browser-entry.spec.ts` checks).
 */
export * from './bot-detector.js';
export * from './contact-detector.js';
export * from './contrast.js';
export * from './legal-config.js';
export * from './legal-versions.js';
export * from './limits/plans.js';
export * from './nfc/catalogue.js';
export * from './rbac/roles.js';
export * from './feature-flags.js';
