import type { NfcDesignFamily, NfcMaterial } from '@onebridge/api-contracts';
import { getContrastRatio, CHARCOAL, WARM_PAPER, WCAG_AA_MIN_RATIO } from '@onebridge/shared';
import {
  TRIM_WIDTH_MM,
  TRIM_HEIGHT_MM,
  BLEED_MM,
  CANVAS_WIDTH_MM,
  CANVAS_HEIGHT_MM,
  SMALL_BUSINESS_BACK_QR_SIZE_MM,
  MIN_QR_SIZE_MM,
} from './card-dimensions.js';

export interface CardArtworkParams {
  tenantId: string;
  seatId: string;
  cardId: string;
  fullName: string;
  title?: string;
  companyName: string;
  phone?: string;
  email?: string;
  qrUrl: string;
  family: NfcDesignFamily;
  material: NfcMaterial;
  brandColours?: { primary?: string; accent?: string };
  brandKitOverride?: { primaryColor?: string; accentColor?: string; fontFamily?: string };
  logoUrl?: string;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Computes readable text color based on background hex per WCAG 2.1 AA (>= 4.5:1).
 * Specifically enforces that Bridge Orange (#F37021) receives charcoal text (#131213), never white.
 */
export function resolveTextColor(bgHex: string): string {
  const cleanBg = bgHex.trim().toUpperCase();
  // Bridge orange fills must strictly use dark text per AGENTS.md Section 3
  if (cleanBg === '#F37021' || cleanBg === '#F68713' || cleanBg === '#FFA000') {
    return '#131213';
  }
  const ratioWhite = getContrastRatio(bgHex, '#FFFFFF');
  if (ratioWhite >= WCAG_AA_MIN_RATIO) {
    return '#FFFFFF';
  }
  return '#131213';
}

function renderCropMarks(): string {
  const w = CANVAS_WIDTH_MM;
  const h = CANVAS_HEIGHT_MM;
  const b = BLEED_MM;

  // 3mm tick marks at trim borders
  return `
  <!-- Crop / Trim Tick Marks at Bleed Boundaries (b = ${b}mm) -->
  <g stroke="#9CA3AF" stroke-width="0.25">
    <!-- Top-left -->
    <line x1="${b}" y1="0" x2="${b}" y2="${b * 0.7}" />
    <line x1="0" y1="${b}" x2="${b * 0.7}" y2="${b}" />
    <!-- Top-right -->
    <line x1="${w - b}" y1="0" x2="${w - b}" y2="${b * 0.7}" />
    <line x1="${w}" y1="${b}" x2="${w - b * 0.7}" y2="${b}" />
    <!-- Bottom-left -->
    <line x1="${b}" y1="${h}" x2="${b}" y2="${h - b * 0.7}" />
    <line x1="0" y1="${h - b}" x2="${b * 0.7}" y2="${h - b}" />
    <!-- Bottom-right -->
    <line x1="${w - b}" y1="${h}" x2="${w - b}" y2="${h - b * 0.7}" />
    <line x1="${w}" y1="${h - b}" x2="${w - b * 0.7}" y2="${h - b}" />
  </g>`;
}

export function renderFrontSvg(params: CardArtworkParams): string {
  const { family, material, companyName, fullName, title, phone, email, brandColours, brandKitOverride } = params;
  const width = CANVAS_WIDTH_MM;
  const height = CANVAS_HEIGHT_MM;

  const primaryCol = brandKitOverride?.primaryColor || brandColours?.primary || '#1B2A4A';
  const accentCol = brandKitOverride?.accentColor || brandColours?.accent || '#F37021';
  const resolvedTextCol = resolveTextColor(primaryCol);

  if (material === 'wood') {
    // 1-colour laser engraving on wood tone
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" class="wood-grain">
  <defs>
    <filter id="wood-filter">
      <feTurbulence type="fractalNoise" baseFrequency="0.04 0.95" numOctaves="3" result="noise" />
      <feColorMatrix type="matrix" values="0 0 0 0 0.88  0 0 0 0 0.78  0 0 0 0 0.62  0 0 0 1 0" />
    </filter>
  </defs>
  <!-- Full bleed canvas -->
  <rect x="0" y="0" width="${width}" height="${height}" fill="#D8BC94" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#E4D2B8" stroke="#8C6D46" stroke-width="0.3" />
  
  <!-- Wood laser-engraved 1-colour text (#2A2521) -->
  <g fill="#2A2521" font-family="sans-serif">
    <text x="10" y="16" font-size="7" font-weight="bold" letter-spacing="0.5">${escapeXml(companyName.toUpperCase())}</text>
    <line x1="10" y1="20" x2="86" y2="20" stroke="#2A2521" stroke-width="0.3" />
    <text x="10" y="32" font-size="10" font-weight="bold">${escapeXml(fullName)}</text>
    ${title ? `<text x="10" y="38" font-size="6.5" fill="#4A3F35">${escapeXml(title)}</text>` : ''}
    ${phone ? `<text x="10" y="47" font-size="6">${escapeXml(phone)}</text>` : ''}
    ${email ? `<text x="10" y="52" font-size="6">${escapeXml(email)}</text>` : ''}
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  if (material === 'metal') {
    // 1-colour laser engraving on matte metallic titanium plate
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" class="laser-engraved">
  <defs>
    <linearGradient id="metal-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1E1E20" />
      <stop offset="50%" stop-color="#2D2D32" />
      <stop offset="100%" stop-color="#1A1A1C" />
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${width}" height="${height}" fill="#1A1A1C" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="url(#metal-grad)" stroke="#4A4A52" stroke-width="0.3" />

  <!-- Laser engraved metallic silver/platinum lines and typography -->
  <g fill="#E5E7EB" font-family="sans-serif">
    <text x="10" y="16" font-size="7" font-weight="600" letter-spacing="1" fill="#D1D5DB">${escapeXml(companyName.toUpperCase())}</text>
    <line x1="10" y1="20" x2="86" y2="20" stroke="#9CA3AF" stroke-width="0.25" />
    <text x="10" y="32" font-size="10" font-weight="bold" fill="#F9FAFB">${escapeXml(fullName)}</text>
    ${title ? `<text x="10" y="38" font-size="6.5" fill="#9CA3AF">${escapeXml(title)}</text>` : ''}
    ${phone ? `<text x="10" y="47" font-size="6" fill="#D1D5DB">${escapeXml(phone)}</text>` : ''}
    ${email ? `<text x="10" y="52" font-size="6" fill="#D1D5DB">${escapeXml(email)}</text>` : ''}
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  // PVC Card Rendering per Design Family
  if (family === 'owner_leadership') {
    // Minimalist Luxury Executive Charcoal Styling
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <!-- Bleed background -->
  <rect x="0" y="0" width="${width}" height="${height}" fill="#131213" />
  <!-- Trim outline with corner radius -->
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#131213" />

  <!-- Subtle accent line -->
  <line x1="10" y1="18" x2="86" y2="18" stroke="${accentCol}" stroke-width="0.4" />

  <g font-family="sans-serif">
    <text x="10" y="15" font-size="6.5" font-weight="600" letter-spacing="1.2" fill="#9CA3AF">${escapeXml(companyName.toUpperCase())}</text>
    <text x="10" y="31" font-size="10.5" font-weight="bold" fill="#FAF7F2">${escapeXml(fullName)}</text>
    ${title ? `<text x="10" y="37" font-size="6.5" fill="#D1D5DB">${escapeXml(title)}</text>` : ''}
    <g fill="#9CA3AF" font-size="6">
      ${phone ? `<text x="10" y="47">${escapeXml(phone)}</text>` : ''}
      ${email ? `<text x="10" y="52">${escapeXml(email)}</text>` : ''}
    </g>
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  if (family === 'medium_employee') {
    // Dynamic brand kit recolouring with contrast compliance
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="${primaryCol}" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="${primaryCol}" />
  <line x1="3" y1="20" x2="93" y2="20" stroke="${accentCol}" stroke-width="1.5" />

  <g font-family="sans-serif" fill="${resolvedTextCol}">
    <text x="10" y="15" font-size="7" font-weight="bold">${escapeXml(companyName)}</text>
    <text x="10" y="32" font-size="10" font-weight="bold">${escapeXml(fullName)}</text>
    ${title ? `<text x="10" y="38" font-size="6.5">${escapeXml(title)}</text>` : ''}
    ${phone ? `<text x="10" y="47" font-size="6">${escapeXml(phone)}</text>` : ''}
    ${email ? `<text x="10" y="52" font-size="6">${escapeXml(email)}</text>` : ''}
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  // Default: small_business family
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FAF7F2" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="0.3" />
  <!-- Top brand bar -->
  <rect x="3" y="3" width="90" height="6" fill="${primaryCol}" />

  <g font-family="sans-serif" fill="#131213">
    <text x="10" y="18" font-size="7.5" font-weight="bold" fill="${primaryCol}">${escapeXml(companyName)}</text>
    <text x="10" y="32" font-size="10" font-weight="bold">${escapeXml(fullName)}</text>
    ${title ? `<text x="10" y="38" font-size="6.5" fill="#4B5563">${escapeXml(title)}</text>` : ''}
    <g fill="#374151" font-size="6">
      ${phone ? `<text x="10" y="47">${escapeXml(phone)}</text>` : ''}
      ${email ? `<text x="10" y="52">${escapeXml(email)}</text>` : ''}
    </g>
  </g>
  ${renderCropMarks()}
</svg>`;
}

export function renderBackSvg(params: CardArtworkParams): string {
  const { family, material, companyName, qrUrl, brandColours, brandKitOverride } = params;
  const width = CANVAS_WIDTH_MM;
  const height = CANVAS_HEIGHT_MM;

  const primaryCol = brandKitOverride?.primaryColor || brandColours?.primary || '#1B2A4A';
  const qrSizeMm = family === 'small_business' ? SMALL_BUSINESS_BACK_QR_SIZE_MM : MIN_QR_SIZE_MM;

  if (material === 'wood') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" class="wood-grain">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#D8BC94" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#E4D2B8" stroke="#8C6D46" stroke-width="0.3" />

  <!-- Center QR Card Stage -->
  <g transform="translate(${(width - qrSizeMm) / 2}, ${(height - qrSizeMm) / 2})">
    <rect x="-2" y="-2" width="${qrSizeMm + 4}" height="${qrSizeMm + 4}" rx="2" fill="#FAF7F2" stroke="#2A2521" stroke-width="0.3" />
    <rect x="0" y="0" width="${qrSizeMm}mm" height="${qrSizeMm}mm" fill="#2A2521" />
  </g>

  <g fill="#2A2521" font-family="sans-serif" text-anchor="middle">
    <text x="${width / 2}" y="12" font-size="6.5" font-weight="600">${escapeXml(companyName)}</text>
    <text x="${width / 2}" y="${height - 7}" font-size="6">Scan to save contact / &#2360;&#2306;&#2346;&#2352;&#2381;&#2325; &#2360;&#2361;&#2375;&#2332;&#2344;&#2375; &#2325;&#2375; &#2354;&#2368;&#2319; &#2360;&#2381;&#2325;&#2376;&#2344; &#2325;&#2352;&#2375;&#2306;</text>
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  if (material === 'metal') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" class="laser-engraved">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#1A1A1C" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#222226" stroke="#4A4A52" stroke-width="0.3" />

  <!-- High-contrast light QR stage -->
  <g transform="translate(${(width - qrSizeMm) / 2}, ${(height - qrSizeMm) / 2})">
    <rect x="-2" y="-2" width="${qrSizeMm + 4}" height="${qrSizeMm + 4}" rx="2" fill="#FFFFFF" />
    <rect x="0" y="0" width="${qrSizeMm}mm" height="${qrSizeMm}mm" fill="#131213" />
  </g>

  <g fill="#D1D5DB" font-family="sans-serif" text-anchor="middle">
    <text x="${width / 2}" y="11" font-size="6.5" font-weight="600">${escapeXml(companyName)}</text>
    <text x="${width / 2}" y="${height - 9}" font-size="6">Scan to save contact</text>
    <!-- Mandated QR-only notice for metal cards -->
    <text x="${width / 2}" y="${height - 5}" font-size="6" fill="#F87171" font-weight="bold">QR-only: NFC not guaranteed on metal</text>
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  if (family === 'owner_leadership') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#131213" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#131213" />

  <!-- White QR plate -->
  <g transform="translate(${(width - qrSizeMm) / 2}, ${(height - qrSizeMm) / 2})">
    <rect x="-2" y="-2" width="${qrSizeMm + 4}" height="${qrSizeMm + 4}" rx="2" fill="#FFFFFF" />
    <rect x="0" y="0" width="${qrSizeMm}mm" height="${qrSizeMm}mm" fill="#131213" />
  </g>

  <g fill="#9CA3AF" font-family="sans-serif" text-anchor="middle">
    <text x="${width / 2}" y="12" font-size="6.5" font-weight="600" letter-spacing="1" fill="#D1D5DB">${escapeXml(companyName.toUpperCase())}</text>
    <text x="${width / 2}" y="${height - 7}" font-size="6">Scan to save contact</text>
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  if (family === 'medium_employee') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="${primaryCol}" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="${primaryCol}" />

  <!-- White QR plate -->
  <g transform="translate(${(width - qrSizeMm) / 2}, ${(height - qrSizeMm) / 2})">
    <rect x="-2" y="-2" width="${qrSizeMm + 4}" height="${qrSizeMm + 4}" rx="2" fill="#FFFFFF" />
    <rect x="0" y="0" width="${qrSizeMm}mm" height="${qrSizeMm}mm" fill="#131213" />
  </g>

  <g fill="${resolveTextColor(primaryCol)}" font-family="sans-serif" text-anchor="middle">
    <text x="${width / 2}" y="12" font-size="6.5" font-weight="bold">${escapeXml(companyName)}</text>
    <text x="${width / 2}" y="${height - 7}" font-size="6">Scan to save contact / &#2360;&#2306;&#2346;&#2352;&#2381;&#2325; &#2360;&#2361;&#2375;&#2332;&#2344;&#2375; &#2325;&#2375; &#2354;&#2368;&#2319; &#2360;&#2381;&#2325;&#2376;&#2344; &#2325;&#2352;&#2375;&#2306;</text>
  </g>
  ${renderCropMarks()}
</svg>`;
  }

  // Default: small_business family (prominent 25mm QR code on back)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FAF7F2" />
  <rect x="3" y="3" width="90" height="54" rx="3" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="0.3" />

  <!-- Prominent 25mm QR code plate -->
  <g transform="translate(${(width - qrSizeMm) / 2}, ${(height - qrSizeMm) / 2})">
    <rect x="-2" y="-2" width="${qrSizeMm + 4}" height="${qrSizeMm + 4}" rx="2" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="0.3" />
    <rect x="0" y="0" width="${qrSizeMm}mm" height="${qrSizeMm}mm" fill="#131213" />
  </g>

  <g fill="#131213" font-family="sans-serif" text-anchor="middle">
    <text x="${width / 2}" y="12" font-size="7" font-weight="bold">${escapeXml(companyName)}</text>
    <text x="${width / 2}" y="${height - 7}" font-size="6" fill="#4B5563">Scan to save contact / &#2360;&#2306;&#2346;&#2352;&#2381;&#2325; &#2360;&#2361;&#2375;&#2332;&#2344;&#2375; &#2325;&#2375; &#2354;&#2368;&#2319; &#2360;&#2381;&#2325;&#2376;&#2344; &#2325;&#2352;&#2375;&#2306;</text>
  </g>
  ${renderCropMarks()}
</svg>`;
}
