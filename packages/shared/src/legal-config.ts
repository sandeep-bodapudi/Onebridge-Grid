/**
 * D-LEGAL-CONTENT-CONFIG: Statutory legal disclosures and corporate identity details
 * for Terms of Service, Privacy Policy (DPDP Act 2023, IT Rules 2021), and future GST invoices.
 */

export interface GrievanceOfficerConfig {
  name: string;
  designation: string;
  email: string;
  address: string;
  acknowledgmentHours: number;
  resolutionDays: number;
}

export interface LegalEntityConfig {
  entityName: string;
  tradeName: string;
  cin?: string;
  registeredAddress: string;
  jurisdiction: string;
  supportEmail: string;
  nodalEmail: string;
  grievanceOfficer: GrievanceOfficerConfig;
}

export const DEFAULT_LEGAL_CONFIG: LegalEntityConfig = {
  entityName: 'OneBridge Grid',
  tradeName: 'OneBridge Grid',
  registeredAddress: 'Pune, Maharashtra, India',
  jurisdiction: 'Maharashtra, India',
  supportEmail: 'support@onebridgecard.com',
  nodalEmail: 'nodal@onebridgecard.com',
  grievanceOfficer: {
    name: 'Grievance Officer',
    designation: 'Grievance Officer & Nodal Contact',
    email: 'grievance@onebridgecard.com',
    address: 'Pune, Maharashtra, India',
    acknowledgmentHours: 24,
    resolutionDays: 15,
  },
};

/**
 * Returns the effective legal entity and statutory disclosures, reading from
 * environment variables if provided, and falling back to default values.
 */
export function getLegalConfig(): LegalEntityConfig {
  const env = typeof process !== 'undefined' ? process.env : {};

  const registeredAddress = env.LEGAL_REGISTERED_ADDRESS?.trim() || DEFAULT_LEGAL_CONFIG.registeredAddress;
  const grievanceAddress = env.LEGAL_GRIEVANCE_ADDRESS?.trim() || registeredAddress;

  return {
    entityName: env.LEGAL_ENTITY_NAME?.trim() || DEFAULT_LEGAL_CONFIG.entityName,
    tradeName: env.LEGAL_TRADE_NAME?.trim() || DEFAULT_LEGAL_CONFIG.tradeName,
    cin: env.LEGAL_CIN?.trim() || undefined,
    registeredAddress,
    jurisdiction: env.LEGAL_JURISDICTION?.trim() || DEFAULT_LEGAL_CONFIG.jurisdiction,
    supportEmail: env.LEGAL_SUPPORT_EMAIL?.trim() || DEFAULT_LEGAL_CONFIG.supportEmail,
    nodalEmail: env.LEGAL_NODAL_EMAIL?.trim() || DEFAULT_LEGAL_CONFIG.nodalEmail,
    grievanceOfficer: {
      name: env.LEGAL_GRIEVANCE_NAME?.trim() || DEFAULT_LEGAL_CONFIG.grievanceOfficer.name,
      designation: env.LEGAL_GRIEVANCE_DESIGNATION?.trim() || DEFAULT_LEGAL_CONFIG.grievanceOfficer.designation,
      email: env.LEGAL_GRIEVANCE_EMAIL?.trim() || DEFAULT_LEGAL_CONFIG.grievanceOfficer.email,
      address: grievanceAddress,
      acknowledgmentHours: DEFAULT_LEGAL_CONFIG.grievanceOfficer.acknowledgmentHours,
      resolutionDays: DEFAULT_LEGAL_CONFIG.grievanceOfficer.resolutionDays,
    },
  };
}
