import { describe, expect, it } from 'vitest';
import { decryptField, encryptField } from './crypto.js';

describe('Cifrado AES-256-GCM por campo', () => {
  it('cifra con IV único y descifra correctamente', () => {
    const texto = 'Alergia grave a la Penicilina · O+';
    const c1 = encryptField(texto);
    const c2 = encryptField(texto);

    expect(c1).not.toBe(c2);
    expect(c1.split(':')).toHaveLength(3);
    expect(decryptField(c1)).toBe(texto);
    expect(decryptField(c2)).toBe(texto);
  });

  it('falla si el ciphertext es alterado', () => {
    const c1 = encryptField('Dato sensible');
    const [iv, tag, data] = c1.split(':');
    const tampered = `${iv}:${tag}:${data!.slice(0, -2)}AA`;
    expect(() => decryptField(tampered)).toThrow();
  });
});
