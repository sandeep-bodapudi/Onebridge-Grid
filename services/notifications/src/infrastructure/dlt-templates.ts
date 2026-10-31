export type DltTemplateKey =
  | 'lead_created'
  | 'invite_created'
  | 'nfc_order_status'
  | 'invoice_generated'
  | 'security_alert';

export interface DltTemplateDefinition {
  key: DltTemplateKey;
  templateId: string;
  peId: string;
  header: string;
  templateText: string;
  variableCount: number;
}

export const DLT_REGISTRY: Record<DltTemplateKey, DltTemplateDefinition> = {
  lead_created: {
    key: 'lead_created',
    templateId: '1107168000000001001',
    peId: '1101550000000002001',
    header: 'ONEBRD',
    templateText: 'New lead on OneBridge! {#var#} shared contact details from your digital card. View: {#var#}',
    variableCount: 2,
  },
  invite_created: {
    key: 'invite_created',
    templateId: '1107168000000001002',
    peId: '1101550000000002001',
    header: 'ONEBRD',
    templateText: 'You have been invited to claim your digital business card for {#var#}. Claim: {#var#}',
    variableCount: 2,
  },
  nfc_order_status: {
    key: 'nfc_order_status',
    templateId: '1107168000000001003',
    peId: '1101550000000002001',
    header: 'ONEBRD',
    templateText: 'Your OneBridge NFC card order {#var#} status is now {#var#}. Track: {#var#}',
    variableCount: 3,
  },
  invoice_generated: {
    key: 'invoice_generated',
    templateId: '1107168000000001004',
    peId: '1101550000000002001',
    header: 'ONEBRD',
    templateText: 'Your OneBridge invoice {#var#} for Rs. {#var#} is ready. View: {#var#}',
    variableCount: 3,
  },
  security_alert: {
    key: 'security_alert',
    templateId: '1107168000000001005',
    peId: '1101550000000002001',
    header: 'ONEBRD',
    templateText: 'Security alert: New login detected for your OneBridge account from {#var#}. If not you, visit: {#var#}',
    variableCount: 2,
  },
};

export interface FormattedDltMessage {
  text: string;
  dltTemplateId: string;
  peId: string;
  senderHeader: string;
}

export function formatDltMessage(key: DltTemplateKey, variables: string[]): FormattedDltMessage {
  const tpl = DLT_REGISTRY[key];
  if (!tpl) {
    throw new Error(`Unregistered DLT template key: "${key}"`);
  }

  if (variables.length !== tpl.variableCount) {
    throw new Error(
      `DLT variable count mismatch for "${key}": expected ${tpl.variableCount}, received ${variables.length}`
    );
  }

  let text = tpl.templateText;
  for (const val of variables) {
    text = text.replace('{#var#}', val);
  }

  return {
    text,
    dltTemplateId: tpl.templateId,
    peId: tpl.peId,
    senderHeader: tpl.header,
  };
}
