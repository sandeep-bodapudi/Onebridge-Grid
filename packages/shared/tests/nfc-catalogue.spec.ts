import { describe, it, expect } from 'vitest';
import {
  NFC_CATALOGUE,
  getNfcCatalogueItem,
  calculateVolumeDiscountRate,
  calculateNfcOrderPricing,
  NfcOrderItemInput,
} from '../src/nfc/catalogue.js';

describe('F19 NFC Catalogue, Pricing & Volume Discounts (Shared)', () => {
  describe('Catalogue Items & Unit Prices', () => {
    it('defines official unit prices excluding GST', () => {
      expect(NFC_CATALOGUE.pvc.unitPricePaise).toBe(59900); // ₹599
      expect(NFC_CATALOGUE.pvc.replacementPricePaise).toBe(44900); // ₹449
      expect(NFC_CATALOGUE.pvc.requiresQrOnlyNotice).toBe(false);

      expect(NFC_CATALOGUE.wood.unitPricePaise).toBe(99900); // ₹999
      expect(NFC_CATALOGUE.wood.replacementPricePaise).toBe(44900); // ₹449
      expect(NFC_CATALOGUE.wood.requiresQrOnlyNotice).toBe(false);

      expect(NFC_CATALOGUE.metal.unitPricePaise).toBe(249900); // ₹2,499
      expect(NFC_CATALOGUE.metal.replacementPricePaise).toBe(44900); // ₹449
      expect(NFC_CATALOGUE.metal.requiresQrOnlyNotice).toBe(true);
    });

    it('retrieves catalogue item by material with full metadata', () => {
      const metalItem = getNfcCatalogueItem('metal');
      expect(metalItem.material).toBe('metal');
      expect(metalItem.unitPricePaise).toBe(249900);
      expect(metalItem.requiresQrOnlyNotice).toBe(true);
      expect(metalItem.features.length).toBeGreaterThan(0);
    });
  });

  describe('Volume Discount Tier Rules', () => {
    it('applies 0% discount for orders under 50 cards', () => {
      expect(calculateVolumeDiscountRate(1)).toBe(0);
      expect(calculateVolumeDiscountRate(49)).toBe(0);
    });

    it('applies 10% discount for orders between 50 and 249 cards', () => {
      expect(calculateVolumeDiscountRate(50)).toBe(0.10);
      expect(calculateVolumeDiscountRate(100)).toBe(0.10);
      expect(calculateVolumeDiscountRate(249)).toBe(0.10);
    });

    it('applies 20% discount for orders of 250 cards and above', () => {
      expect(calculateVolumeDiscountRate(250)).toBe(0.20);
      expect(calculateVolumeDiscountRate(500)).toBe(0.20);
    });
  });

  describe('Order Pricing Calculation with 18% GST', () => {
    it('calculates single PVC card order pricing correctly', () => {
      const items: NfcOrderItemInput[] = [
        { material: 'pvc', isReplacement: false },
      ];

      const pricing = calculateNfcOrderPricing(items);
      expect(pricing.totalCards).toBe(1);
      expect(pricing.discountRate).toBe(0);
      expect(pricing.subtotalPaise).toBe(59900);
      expect(pricing.discountPaise).toBe(0);
      expect(pricing.taxableAmountPaise).toBe(59900);
      expect(pricing.taxPaise).toBe(Math.round(59900 * 0.18)); // 10782 paise
      expect(pricing.totalPaise).toBe(59900 + 10782); // 70682 paise
    });

    it('calculates replacement card price correctly', () => {
      const items: NfcOrderItemInput[] = [
        { material: 'wood', isReplacement: true },
      ];

      const pricing = calculateNfcOrderPricing(items);
      expect(pricing.subtotalPaise).toBe(44900); // ₹449 replacement price
      expect(pricing.taxPaise).toBe(Math.round(44900 * 0.18)); // 8082 paise
      expect(pricing.totalPaise).toBe(44900 + 8082); // 52982 paise
    });

    it('calculates volume discount for 50 mixed cards (10% tier)', () => {
      // 30 PVC (30 * 59,900 = 1,797,000) + 20 Wood (20 * 99,900 = 1,998,000) = 3,795,000 subtotal
      const items: NfcOrderItemInput[] = [
        ...Array(30).fill({ material: 'pvc', isReplacement: false }),
        ...Array(20).fill({ material: 'wood', isReplacement: false }),
      ];

      const pricing = calculateNfcOrderPricing(items);
      expect(pricing.totalCards).toBe(50);
      expect(pricing.discountRate).toBe(0.10);
      expect(pricing.subtotalPaise).toBe(3795000);
      expect(pricing.discountPaise).toBe(379500); // 10%
      expect(pricing.taxableAmountPaise).toBe(3415500);
      expect(pricing.taxPaise).toBe(Math.round(3415500 * 0.18)); // 614790
      expect(pricing.totalPaise).toBe(3415500 + 614790); // 4030290
    });

    it('calculates volume discount for 250 PVC cards (20% tier)', () => {
      // 250 PVC = 250 * 59,900 = 14,975,000 paise subtotal
      const items: NfcOrderItemInput[] = Array(250).fill({ material: 'pvc', isReplacement: false });

      const pricing = calculateNfcOrderPricing(items);
      expect(pricing.totalCards).toBe(250);
      expect(pricing.discountRate).toBe(0.20);
      expect(pricing.subtotalPaise).toBe(14975000);
      expect(pricing.discountPaise).toBe(2995000); // 20%
      expect(pricing.taxableAmountPaise).toBe(11980000);
      expect(pricing.taxPaise).toBe(Math.round(11980000 * 0.18)); // 2156400
      expect(pricing.totalPaise).toBe(11980000 + 2156400); // 14136400
    });
  });
});
