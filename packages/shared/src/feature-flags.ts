/**
 * Features that exist in the code but are not part of the first release
 * (docs/roadmap/plan-1-smaller-launch.md section 2). A flag that has never
 * been saved is off. Staff switch one on in the ops console, for one company
 * or for everyone.
 */
export const LAUNCH_FLAGS = {
  network_feed: 'Feed and posts',
  network_relationships: 'Business relationships and endorsements',
  network_requirements: 'Buyer requirements and the public board',
  network_profiles_directory: 'Member profiles, follow, directory and network search',
  nfc_orders: 'Physical NFC card orders',
  request_a_call: 'Request a call',
  student_plan: 'Student plan',
  analytics_advanced: 'Advanced analytics (trend chart, channels, rates, ranking)',
} as const;

export type FeatureKey = keyof typeof LAUNCH_FLAGS;

export const FEATURE_KEYS = Object.keys(LAUNCH_FLAGS) as FeatureKey[];
