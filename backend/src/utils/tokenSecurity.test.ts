import { describe, expect, it } from 'vitest';
import { generateQrToken } from '../modules/qr/qr.service.js';

describe('Seguridad de tokens QR (adivinación y entropía)', () => {
  it('genera 1000 tokens únicos >= 128 bits en base64url, no secuenciales y con alta entropía', () => {
    const tokens = new Set<string>();
    const charFreq = new Map<string, number>();

    for (let i = 0; i < 1000; i += 1) {
      const t = generateQrToken();
      expect(t.length).toBeGreaterThanOrEqual(22); // 16 bytes = 128 bits
      expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
      tokens.add(t);

      for (const ch of t) {
        charFreq.set(ch, (charFreq.get(ch) ?? 0) + 1);
      }
    }

    expect(tokens.size).toBe(1000);
    // Distribución amplia sobre el alfabeto base64url (64 símbolos)
    expect(charFreq.size).toBeGreaterThanOrEqual(55);
  });
});
