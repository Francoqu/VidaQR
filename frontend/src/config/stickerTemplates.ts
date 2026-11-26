export type StickerTemplateId =
  | 'parabrisas'
  | 'casco'
  | 'billetera'
  | 'celular';

export interface StickerTemplateMeta {
  id: StickerTemplateId;
  label: string;
  widthMm: number;
  heightMm: number;
  qrMm: number;
  tooSmallWarning?: string;
}

export const MINIMUM_STICKER_SIZES_MM = {
  auto: { widthMm: 40, heightMm: 40 },
  moto: { widthMm: 30, heightMm: 30 },
  casco: { widthMm: 30, heightMm: 30 },
} as const;

export function getStickerMinimumSize(tipo: 'auto' | 'moto' | 'casco') {
  return MINIMUM_STICKER_SIZES_MM[tipo];
}

export function isStickerBelowMinimum(
  tipo: 'auto' | 'moto' | 'casco',
  widthMm: number,
  heightMm: number
): boolean {
  const minimum = getStickerMinimumSize(tipo);
  return widthMm < minimum.widthMm || heightMm < minimum.heightMm;
}

export function scaleStickerTemplate<T extends StickerTemplateMeta>(template: T, scalePercent: number): T {
  const scale = Math.max(50, Math.min(100, scalePercent)) / 100;
  return {
    ...template,
    widthMm: Number((template.widthMm * scale).toFixed(1)),
    heightMm: Number((template.heightMm * scale).toFixed(1)),
    qrMm: Number((template.qrMm * scale).toFixed(1)),
  };
}

export const STICKER_TEMPLATES: Record<StickerTemplateId, StickerTemplateMeta> = {
  parabrisas: {
    id: 'parabrisas',
    label: 'Auto · adhesivo para vidrio (95×120 mm)',
    widthMm: 95,
    heightMm: 120,
    qrMm: 58,
  },
  casco: {
    id: 'casco',
    label: 'Casco (pequeño · 42×54 mm)',
    widthMm: 42,
    heightMm: 54,
    qrMm: 24,
    tooSmallWarning:
      'Tamaño reducido (QR de 24 mm): colócalo en una zona plana y visible; puede requerir acercar más la cámara.',
  },
  billetera: {
    id: 'billetera',
    label: 'Billetera (tamaño tarjeta · 85.6×54 mm)',
    widthMm: 85.6,
    heightMm: 54,
    qrMm: 34,
  },
  celular: {
    id: 'celular',
    label: 'Celular (parte trasera · 60×76 mm)',
    widthMm: 60,
    heightMm: 76,
    qrMm: 38,
  },
};
