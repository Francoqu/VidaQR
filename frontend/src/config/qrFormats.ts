import type { StickerTemplateId } from './stickerTemplates';

export type QrUseId = 'casco' | 'cartera' | 'fondo' | 'auto' | 'moto' | 'personalizado';

export interface QrUseFormat {
  id: QrUseId;
  label: string;
  size: string;
  templateId?: StickerTemplateId;
  minimumMm?: { width: number; height: number };
  material: string;
  printable: boolean;
}

export const QR_USE_FORMATS: QrUseFormat[] = [
  { id: 'casco', label: 'Casco', size: '3 × 3 cm mínimo', templateId: 'casco', minimumMm: { width: 30, height: 30 }, material: 'Adhesivo estándar, en una zona plana.', printable: true },
  { id: 'cartera', label: 'Cartera', size: '8,56 × 5,4 cm', templateId: 'billetera', minimumMm: { width: 85.6, height: 54 }, material: 'Tarjeta PVC con QR al frente y datos opcionales al reverso.', printable: true },
  { id: 'fondo', label: 'Fondo de pantalla', size: '1080 × 1920 px', material: 'Imagen vertical para la pantalla del celular.', printable: false },
  { id: 'auto', label: 'Auto', size: '4 × 4 cm mínimo', templateId: 'parabrisas', minimumMm: { width: 40, height: 40 }, material: 'Adhesivo para vidrio con NTAG213.', printable: true },
  { id: 'moto', label: 'Moto', size: '3 × 3 cm mínimo', templateId: 'casco', minimumMm: { width: 30, height: 30 }, material: 'Adhesivo NFC anti-metal.', printable: true },
  { id: 'personalizado', label: 'Personalizado', size: 'Elige ancho y alto en cm', minimumMm: { width: 30, height: 30 }, material: 'Adhesivo compatible con la superficie elegida.', printable: true },
];

export function getMinimumWarning(use: QrUseId, widthCm: number, heightCm: number): string | null {
  const format = QR_USE_FORMATS.find((item) => item.id === use);
  if (!format?.minimumMm) return null;
  const minWidth = format.minimumMm.width / 10;
  const minHeight = format.minimumMm.height / 10;
  if (widthCm >= minWidth && heightCm >= minHeight) return null;
  return `El tamaño queda bajo el mínimo recomendado de ${minWidth} × ${minHeight} cm. El QR podría ser difícil de escanear.`;
}
