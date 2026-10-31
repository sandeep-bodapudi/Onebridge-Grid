import { describe, it, expect } from 'vitest';
import { generateOfflineQrSvg } from './qr-offline-generator.js';

describe('Offline QR Generator (F24 PWA)', () => {
  it('generates valid SVG markup in under 300ms', async () => {
    const url = 'https://grid.onebridge.in/c/acme/alice';
    const start = performance.now();
    const svg = await generateOfflineQrSvg(url);
    const duration = performance.now() - start;

    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox=');
    expect(svg).toContain('</svg>');
    expect(duration).toBeLessThan(300);
  });

  it('applies custom brand colors to the generated SVG', async () => {
    const url = 'https://grid.onebridge.in/c/acme/bob';
    const svg = await generateOfflineQrSvg(url, {
      darkColor: '#003366',
      lightColor: '#FAF7F2',
    });

    expect(svg).toContain('#003366');
    expect(svg).toContain('#FAF7F2');
  });

  it('throws an error on empty or invalid text', async () => {
    await expect(generateOfflineQrSvg('')).rejects.toThrow('QR generation requires a non-empty string payload');
    await expect(generateOfflineQrSvg('   ')).rejects.toThrow('QR generation requires a non-empty string payload');
  });
});
