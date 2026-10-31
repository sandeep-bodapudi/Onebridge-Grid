import QRCode from 'qrcode';

export interface GenerateOfflineQrOptions {
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  margin?: number;
  darkColor?: string;
  lightColor?: string;
  width?: number;
}

export async function generateOfflineQrSvg(
  text: string,
  options: GenerateOfflineQrOptions = {}
): Promise<string> {
  const {
    errorCorrectionLevel = 'M',
    margin = 2,
    darkColor = '#1B2A4A',
    lightColor = '#FFFFFF',
    width = 280,
  } = options;

  if (!text || typeof text !== 'string' || text.trim() === '') {
    throw new Error('QR generation requires a non-empty string payload');
  }

  const svg = await QRCode.toString(text, {
    type: 'svg',
    errorCorrectionLevel,
    margin,
    width,
    color: {
      dark: darkColor,
      light: lightColor,
    },
  });

  return svg;
}
