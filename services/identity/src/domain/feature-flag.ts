export interface FeatureFlag {
  key: string;
  description: string;
  enabled: boolean;
  allowedTenants?: string[];
  rolloutPercentage?: number;
  updatedBy: string;
  updatedAt: string;
}

export interface SetFeatureFlagInput {
  key: string;
  description: string;
  enabled: boolean;
  allowedTenants?: string[];
  rolloutPercentage?: number;
}
