import { hmacSha256Hex } from './crypto.js';

/**
 * Valida una cédula de ciudadanía ecuatoriana mediante reglas estructurales
 * (10 dígitos, provincia 01-24 o 30, tercer dígito < 6) y algoritmo módulo 10.
 */
export function validarCedulaEcuatoriana(raw: string): boolean {
  const cedula = raw.trim();
  if (!/^\d{10}$/.test(cedula)) return false;

  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) {
    return false;
  }

  const tercerDigito = Number(cedula.charAt(2));
  if (tercerDigito >= 6) return false;

  let suma = 0;
  for (let i = 0; i < 9; i += 1) {
    let digito = Number(cedula.charAt(i));
    if (i % 2 === 0) {
      digito *= 2;
      if (digito >= 10) digito -= 9;
    }
    suma += digito;
  }

  const verificadorEsperado = (10 - (suma % 10)) % 10;
  return verificadorEsperado === Number(cedula.charAt(9));
}

/**
 * Enmascara la cédula dejando visibles los primeros 3 y últimos 3 dígitos (ej. 172••••957).
 */
export function enmascararCedula(cedula: string): string {
  const clean = cedula.trim();
  if (clean.length !== 10) return '••••••••••';
  return `${clean.slice(0, 3)}••••${clean.slice(7)}`;
}

/**
 * Calcula un índice ciego HMAC-SHA256 determinista para detectar duplicados sin exponer la cédula.
 */
export function calcularIndiceCiegoCedula(cedula: string, secretKey: string): string {
  return hmacSha256Hex(cedula.trim(), secretKey);
}
