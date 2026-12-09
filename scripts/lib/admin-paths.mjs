/**
 * The paths the web app (not the public site) serves. deploy/Caddyfile carries the same list in
 * its @admin matcher; tests/production-config.spec.ts keeps both in step with the app's routes.
 * Switched-off features stay listed: the app answers "not found" until they are switched on.
 */
export const ADMIN_PATHS = [
  /^\/$/,
  /^\/(login|signup|forgot-password|home|people|leads|website|help|dashboard|demo-access|invite|profile|network|messages|notifications|settings|billing|feed|student|my-card|calls|support-view)(\/|$)/,
  /^\/my-card-(sw\.js|manifest\.json)$/,
  /^\/api\/demo-access(\/|$)/,
  /^\/_next\//,
  /^\/fonts\//,
  /^\/favicon\.ico$/,
];
