import { describe, expect, it } from 'vitest';
import {
  calcularIndiceCiegoCedula,
  enmascararCedula,
  validarCedulaEcuatoriana,
} from './cedula.js';

describe('Validación de cédula ecuatoriana (módulo 10)', () => {
  it('acepta cédulas ecuatorianas válidas (incluyendo provincia 30)', () => {
    expect(validarCedulaEcuatoriana('1726361957')).toBe(true);
    expect(validarCedulaEcuatoriana('0926687856')).toBe(true);
    expect(validarCedulaEcuatoriana('3012345678')).toBe(true);
  });

  it('rechaza cédulas con longitud o caracteres inválidos', () => {
    expect(validarCedulaEcuatoriana('')).toBe(false);
    expect(validarCedulaEcuatoriana('172636195')).toBe(false);
    expect(validarCedulaEcuatoriana('17263619570')).toBe(false);
    expect(validarCedulaEcuatoriana('172636195A')).toBe(false);
  });

  it('rechaza provincias fuera de 01-24 y 30', () => {
    expect(validarCedulaEcuatoriana('0026361957')).toBe(false);
    expect(validarCedulaEcuatoriana('2526361957')).toBe(false);
    expect(validarCedulaEcuatoriana('2926361957')).toBe(false);
  });

  it('rechaza tercer dígito >= 6', () => {
    expect(validarCedulaEcuatoriana('1766361951')).toBe(false);
    expect(validarCedulaEcuatoriana('1796361958')).toBe(false);
  });

  it('rechaza dígito verificador incorrecto', () => {
    expect(validarCedulaEcuatoriana('1726361958')).toBe(false);
    expect(validarCedulaEcuatoriana('1726361950')).toBe(false);
  });

  it('enmascara la cédula dejando los primeros 3 y últimos 3 dígitos', () => {
    expect(enmascararCedula('1726361957')).toBe('172••••957');
  });

  it('genera índice ciego determinista HMAC-SHA256 de 64 caracteres hex', () => {
    const h1 = calcularIndiceCiegoCedula('1726361957', 'clave-secreta-test');
    const h2 = calcularIndiceCiegoCedula('1726361957', 'clave-secreta-test');
    const h3 = calcularIndiceCiegoCedula('0926687856', 'clave-secreta-test');
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
