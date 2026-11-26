/**
 * Valida una cédula de ciudadanía ecuatoriana (10 dígitos, provincia 01-24 o 30,
 * tercer dígito < 6 y algoritmo módulo 10).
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

export function enmascararCedula(cedula: string): string {
  const clean = cedula.trim();
  if (clean.length !== 10) return '••••••••••';
  return `${clean.slice(0, 3)}••••${clean.slice(7)}`;
}

export function isoDateToDdMmAaaa(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso.trim();
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function ddMmAaaaToIsoDate(ddmm: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ddmm.trim());
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function calcularEdadDesdeDdMmAaaa(ddmm: string): number {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ddmm.trim());
  if (!match) return 0;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);
  const hoy = new Date();
  let edad = hoy.getUTCFullYear() - anio;
  const aunNoCumple =
    hoy.getUTCMonth() + 1 < mes ||
    (hoy.getUTCMonth() + 1 === mes && hoy.getUTCDate() < dia);
  if (aunNoCumple) edad -= 1;
  return Math.max(0, edad);
}
