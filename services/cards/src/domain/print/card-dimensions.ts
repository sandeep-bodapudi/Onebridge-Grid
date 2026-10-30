/**
 * F20: Standard physical printed card dimensions and print production criteria.
 *
 * Invariants:
 * - Trim: 90 x 54 mm (Standard Indian business card size)
 * - Corner radius: 3 mm
 * - Bleed: 3 mm (Overall artwork canvas: 96 x 60 mm)
 * - Safe margins: >= 4 mm inside trim line
 * - QR code: >= 20 mm on light plate with quiet zone (25 mm on small business back)
 * - Typography: >= 6 pt text, >= 0.25 pt line stroke
 * - Contrast: Dark text on orange fill (#131213 on #F37021, never white text on orange)
 */

export const TRIM_WIDTH_MM = 90;
export const TRIM_HEIGHT_MM = 54;
export const BLEED_MM = 3;
export const CANVAS_WIDTH_MM = TRIM_WIDTH_MM + BLEED_MM * 2; // 96 mm
export const CANVAS_HEIGHT_MM = TRIM_HEIGHT_MM + BLEED_MM * 2; // 60 mm
export const CORNER_RADIUS_MM = 3;
export const SAFE_MARGIN_MM = 4;

export const MIN_QR_SIZE_MM = 20;
export const SMALL_BUSINESS_BACK_QR_SIZE_MM = 25;
export const MIN_FONT_SIZE_PT = 6;
export const MIN_LINE_STROKE_PT = 0.25;

const PT_PER_MM = 72 / 25.4;

export function mmToPt(mm: number): number {
  return mm * PT_PER_MM;
}

export function ptToMm(pt: number): number {
  return pt / PT_PER_MM;
}

export interface PrintArtworkValidationParams {
  qrSizeMm?: number;
  fontSizePt?: number;
  lineStrokePt?: number;
}

export function validatePrintArtworkDimensions(params: PrintArtworkValidationParams): boolean {
  if (params.qrSizeMm !== undefined && params.qrSizeMm < MIN_QR_SIZE_MM) {
    throw new Error(
      `QR code size ${params.qrSizeMm}mm is below minimum ${MIN_QR_SIZE_MM}mm requirement for reliable camera scan.`
    );
  }

  if (params.fontSizePt !== undefined && params.fontSizePt < MIN_FONT_SIZE_PT) {
    throw new Error(
      `Font size ${params.fontSizePt}pt is below minimum ${MIN_FONT_SIZE_PT}pt print legibility standard.`
    );
  }

  if (params.lineStrokePt !== undefined && params.lineStrokePt < MIN_LINE_STROKE_PT) {
    throw new Error(
      `Line stroke ${params.lineStrokePt}pt is below minimum ${MIN_LINE_STROKE_PT}pt print reproduction limit.`
    );
  }

  return true;
}
