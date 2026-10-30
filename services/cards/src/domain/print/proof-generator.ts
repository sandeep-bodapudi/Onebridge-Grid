import crypto from 'node:crypto';
import type { NfcDesignFamily, NfcMaterial } from '@onebridge/api-contracts';
import {
  TRIM_WIDTH_MM,
  TRIM_HEIGHT_MM,
  BLEED_MM,
  CANVAS_WIDTH_MM,
  CANVAS_HEIGHT_MM,
  SMALL_BUSINESS_BACK_QR_SIZE_MM,
  MIN_QR_SIZE_MM,
  MIN_FONT_SIZE_PT,
  MIN_LINE_STROKE_PT,
  validatePrintArtworkDimensions,
} from './card-dimensions.js';
import {
  renderFrontSvg,
  renderBackSvg,
  CardArtworkParams,
} from './design-families.js';

export { renderFrontSvg, renderBackSvg, CardArtworkParams };

export interface GeneratedCardProof {
  frontSvg: string;
  backSvg: string;
  proofHash: string;
  family: NfcDesignFamily;
  material: NfcMaterial;
  requiresQrOnlyNotice?: boolean;
  dimensions: {
    trimWidthMm: number;
    trimHeightMm: number;
    bleedMm: number;
    canvasWidthMm: number;
    canvasHeightMm: number;
  };
}

/**
 * Computes deterministic SHA-256 hash across proof SVG representations and core metadata.
 * Any visual or layout alteration produces an entirely different hash.
 */
export function computeProofHash(data: {
  frontSvg: string;
  backSvg: string;
  family: string;
  material: string;
  seatId: string;
  cardId: string;
}): string {
  const payload = JSON.stringify({
    seatId: data.seatId,
    cardId: data.cardId,
    family: data.family,
    material: data.material,
    frontSvg: data.frontSvg,
    backSvg: data.backSvg,
  });

  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

export function generateCardProof(params: CardArtworkParams): GeneratedCardProof {
  const qrSizeMm = params.family === 'small_business' ? SMALL_BUSINESS_BACK_QR_SIZE_MM : MIN_QR_SIZE_MM;

  // Validate print standards
  validatePrintArtworkDimensions({
    qrSizeMm,
    fontSizePt: MIN_FONT_SIZE_PT,
    lineStrokePt: MIN_LINE_STROKE_PT,
  });

  const frontSvg = renderFrontSvg(params);
  const backSvg = renderBackSvg(params);

  const proofHash = computeProofHash({
    frontSvg,
    backSvg,
    family: params.family,
    material: params.material,
    seatId: params.seatId,
    cardId: params.cardId,
  });

  return {
    frontSvg,
    backSvg,
    proofHash,
    family: params.family,
    material: params.material,
    requiresQrOnlyNotice: params.material === 'metal',
    dimensions: {
      trimWidthMm: TRIM_WIDTH_MM,
      trimHeightMm: TRIM_HEIGHT_MM,
      bleedMm: BLEED_MM,
      canvasWidthMm: CANVAS_WIDTH_MM,
      canvasHeightMm: CANVAS_HEIGHT_MM,
    },
  };
}
