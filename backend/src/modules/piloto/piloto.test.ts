import { describe, expect, it } from 'vitest';
import { calcularPuntajeSus } from './piloto.service.js';

describe('Módulo de piloto — cálculo SUS', () => {
  it('calcula 100 para respuestas ideales y 0 para respuestas mínimas', () => {
    expect(calcularPuntajeSus([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
    expect(calcularPuntajeSus([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
    expect(calcularPuntajeSus([4, 2, 4, 2, 4, 2, 4, 2, 4, 2])).toBe(75);
  });
});
