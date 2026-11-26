import type { TipoQr } from '../types/ficha';

export const NFC_MAX_URL_BYTES = 137;

export function createNfcUrl(fullUrl: string): string {
  const url = new URL(fullUrl);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('El enlace NFC debe ser HTTP o HTTPS.');
  }
  url.searchParams.set('m', 'n');
  return url.toString();
}

export function getNfcUrlLength(url: string): { bytes: number; fits: boolean } {
  const bytes = new TextEncoder().encode(url).byteLength;
  return { bytes, fits: bytes <= NFC_MAX_URL_BYTES };
}

export interface NfcRecommendation {
  enabled: boolean;
  label: string;
}

const RECOMMENDATIONS: Record<TipoQr, NfcRecommendation> = {
  auto: { enabled: true, label: 'Etiqueta adhesiva para vidrio con NTAG213.' },
  moto: { enabled: true, label: 'Etiqueta NFC anti-metal para superficies metálicas.' },
  casco: { enabled: true, label: 'Etiqueta adhesiva estándar con NTAG213.' },
  billetera: { enabled: true, label: 'Tarjeta PVC con NTAG213 y QR impreso.' },
  celular: { enabled: false, label: 'No recomendamos NFC para el celular; usa el QR o el enlace.' },
  otro: { enabled: true, label: 'Etiqueta adhesiva estándar con NTAG213.' },
};

export function getNfcRecommendation(tipo?: TipoQr): NfcRecommendation {
  return RECOMMENDATIONS[tipo ?? 'otro'];
}

export function createLinkForMedium(fullUrl: string, medium: 'q' | 'l'): string {
  const url = new URL(fullUrl);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('El enlace debe ser HTTP o HTTPS.');
  }
  url.searchParams.set('m', medium);
  return url.toString();
}
