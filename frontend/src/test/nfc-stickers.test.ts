import { describe, expect, it } from 'vitest';
import { createNfcUrl, getNfcUrlLength, getNfcRecommendation } from '../utils/nfc';
import {
  getStickerMinimumSize,
  isStickerBelowMinimum,
} from '../config/stickerTemplates';

describe('NFC VidaQR', () => {
  it('genera el enlace exacto con m=n y conserva los demás parámetros', () => {
    expect(createNfcUrl('https://vida.qr/e/Abc123?lang=es')).toBe(
      'https://vida.qr/e/Abc123?lang=es&m=n'
    );
  });

  it('mide bytes UTF-8 y detecta enlaces que superan 137 bytes', () => {
    const fits = getNfcUrlLength('https://vida.qr/e/Abc123?m=n');
    expect(fits.bytes).toBe(28);
    expect(fits.fits).toBe(true);
    expect(getNfcUrlLength(`https://vida.qr/e/${'a'.repeat(120)}?m=n`).fits).toBe(
      false
    );
  });

  it('recomienda etiqueta según ubicación y desactiva NFC para celular', () => {
    expect(getNfcRecommendation('auto').label).toMatch(/vidrio.*NTAG213/i);
    expect(getNfcRecommendation('moto').label).toMatch(/anti-metal/i);
    expect(getNfcRecommendation('casco').label).toMatch(/adhesiva estándar/i);
    expect(getNfcRecommendation('billetera').label).toMatch(/PVC.*NTAG213.*QR/i);
    expect(getNfcRecommendation('celular').enabled).toBe(false);
  });
});

describe('Tamaños mínimos de adhesivo', () => {
  it.each([
    ['auto', 40, 40],
    ['moto', 30, 30],
    ['casco', 30, 30],
  ] as const)('%s tiene mínimo %sx%s mm', (tipo, width, height) => {
    expect(getStickerMinimumSize(tipo)).toEqual({ widthMm: width, heightMm: height });
  });

  it('avisa si el tamaño final se reduce bajo el mínimo', () => {
    expect(isStickerBelowMinimum('auto', 39, 40)).toBe(true);
    expect(isStickerBelowMinimum('auto', 40, 40)).toBe(false);
  });
});
