/**
 * Holes found on 2026-12-08 by tests/security/endpoint-access.spec.ts. Phase 2 closes them and
 * removes them here; this list must be empty at the end of Phase 2. The check fails if a listed
 * route is fixed but still listed, so the list cannot go stale.
 */
export const KNOWN_OPEN_UNTIL_PHASE_2: string[] = [
  // Impersonation endpoints: closed by Phase 2 task 04.
  'no sign-in: POST identity/ops/impersonate',
  'forged headers: POST identity/ops/impersonate',
  'ordinary member: POST identity/ops/impersonate',
  'no sign-in: GET identity/ops/impersonate/:id/validate',
  'forged headers: GET identity/ops/impersonate/:id/validate',
  'ordinary member: GET identity/ops/impersonate/:id/validate',
  'no sign-in: POST identity/ops/impersonate/:id/terminate',
  'forged headers: POST identity/ops/impersonate/:id/terminate',
  'ordinary member: POST identity/ops/impersonate/:id/terminate',
];
