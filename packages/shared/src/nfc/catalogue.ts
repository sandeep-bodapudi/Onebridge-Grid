export type NfcMaterial = 'pvc' | 'wood' | 'metal';

export interface NfcCatalogueItem {
  material: NfcMaterial;
  name: string;
  unitPricePaise: number;
  replacementPricePaise: number;
  description: string;
  features: string[];
  requiresQrOnlyNotice: boolean;
}

export type NfcCatalogueDefinition = NfcCatalogueItem;

export const NFC_CATALOGUE: Record<NfcMaterial, NfcCatalogueDefinition> = {
  pvc: {
    material: 'pvc',
    name: 'PVC Digital Business Card',
    unitPricePaise: 59900, // ₹599
    replacementPricePaise: 44900, // ₹449
    description: 'Durable, waterproof, full-colour printed PVC card with embedded NTAG213/215 chip and UV finish.',
    features: [
      'High-durability matte or gloss finish',
      'Embedded high-speed NFC chip',
      'Dynamic short link with branded QR code',
      'Compliant with standard 90x54mm business card holders',
    ],
    requiresQrOnlyNotice: false,
  },
  wood: {
    material: 'wood',
    name: 'Eco Bamboo / Wood Business Card',
    unitPricePaise: 99900, // ₹999
    replacementPricePaise: 44900, // ₹449
    description: 'Sustainably sourced bamboo and walnut wood with precision 1-colour laser engraving and embedded NFC chip.',
    features: [
      '100% natural sustainably harvested bamboo/wood',
      'Laser-engraved 1-colour tactile typography',
      'Embedded contactless NFC chip',
      'High-contrast scan stage for camera QR reading',
    ],
    requiresQrOnlyNotice: false,
  },
  metal: {
    material: 'metal',
    name: 'Matte Titanium & Steel Executive Card',
    unitPricePaise: 249900, // ₹2,499
    replacementPricePaise: 44900, // ₹449
    description: 'Precision-milled aerospace grade steel card with laser-etched executive typography and high-density QR code plate.',
    features: [
      'Heavyweight 0.8mm surgical grade stainless steel',
      'Laser-etched metallic typography and logos',
      'High-contrast QR code plate on card reverse',
      'QR-only design: NFC is not guaranteed on metal cards',
    ],
    requiresQrOnlyNotice: true,
  },
};

export function getNfcCatalogueItem(material: NfcMaterial): NfcCatalogueDefinition {
  const item = NFC_CATALOGUE[material];
  if (!item) {
    throw new Error(`Invalid NFC material: "${material}"`);
  }
  return item;
}

export function calculateVolumeDiscountRate(cardCount: number): number {
  if (cardCount >= 250) {
    return 0.20; // 20% discount
  }
  if (cardCount >= 50) {
    return 0.10; // 10% discount
  }
  return 0; // 0% discount
}

export interface NfcOrderItemInput {
  material: NfcMaterial;
  isReplacement?: boolean;
}

export interface NfcOrderPricingResult {
  totalCards: number;
  discountRate: number;
  subtotalPaise: number;
  discountPaise: number;
  taxableAmountPaise: number;
  taxPaise: number;
  totalPaise: number;
}

export function calculateNfcOrderPricing(items: NfcOrderItemInput[]): NfcOrderPricingResult {
  const totalCards = items.length;
  let subtotalPaise = 0;

  for (const item of items) {
    const cat = getNfcCatalogueItem(item.material);
    const unitPrice = item.isReplacement ? cat.replacementPricePaise : cat.unitPricePaise;
    subtotalPaise += unitPrice;
  }

  const discountRate = calculateVolumeDiscountRate(totalCards);
  const discountPaise = Math.round(subtotalPaise * discountRate);
  const taxableAmountPaise = subtotalPaise - discountPaise;
  const taxPaise = Math.round(taxableAmountPaise * 0.18); // 18% GST (SAC 998313 / HSN 852352)
  const totalPaise = taxableAmountPaise + taxPaise;

  return {
    totalCards,
    discountRate,
    subtotalPaise,
    discountPaise,
    taxableAmountPaise,
    taxPaise,
    totalPaise,
  };
}
