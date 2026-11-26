import { describe, expect, it } from 'vitest';
import { getMinimumWarning, QR_USE_FORMATS } from '../config/qrFormats';
import { getStickerPdfDimensions } from '../utils/qrExport';

describe('formatos de descarga de QR por persona', () => {
  it('ofrece los seis usos previstos con tamaños y material', () => {
    expect(QR_USE_FORMATS.map(({ id }) => id)).toEqual([
      'casco', 'cartera', 'fondo', 'auto', 'moto', 'personalizado',
    ]);
    expect(QR_USE_FORMATS.every(({ size, material }) => size && material)).toBe(true);
  });

  it('avisa al reducir un formato por debajo de su mínimo', () => {
    expect(getMinimumWarning('casco', 2.9, 3)).toMatch(/bajo el mínimo/i);
    expect(getMinimumWarning('moto', 3, 3)).toBeNull();
    expect(getMinimumWarning('personalizado', 2, 4)).toMatch(/3 × 3 cm/i);
  });

  it('entrega al PDF el tamaño de tarjeta de crédito y respeta dimensiones personalizadas', () => {
    expect(getStickerPdfDimensions('billetera')).toEqual({ widthMm: 85.6, heightMm: 54 });
    expect(getStickerPdfDimensions('casco', { width: 42, height: 38 })).toEqual({ widthMm: 42, heightMm: 38 });
  });
});
