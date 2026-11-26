/**
 * Proyección estricta en memoria de la respuesta del proveedor externo de cédula.
 * SOLO se extraen: nombre_completo, fecha_nacimiento, edad, genero, nacionalidad,
 * vehiculos_registrados y (únicamente si incluirFoto=true) foto_base64.
 * TODO lo demás (judicial, SUPA, SRI, ANT, cónyuge, firma, RUC, módulos, etc.)
 * se descarta en memoria y jamás se persiste, loguea ni envía al frontend.
 */

export interface DatosIdentidadBasica {
  nombre: string;
  edad: number;
}

export interface DatosCedulaMinimizados {
  nombre_completo: string;
  fecha_nacimiento: string;
  edad: number;
  genero: string;
  nacionalidad: string;
  vehiculos_registrados: string[];
  foto_base64?: string;
}

interface RespuestaProveedorRaw {
  status?: unknown;
  data?: {
    cedula?: unknown;
    resumen?: {
      nombre_completo?: unknown;
      fecha_nacimiento?: unknown;
      genero?: unknown;
      nacionalidad?: unknown;
      vehiculos_registrados?: unknown;
      foto_base64?: unknown;
    };
  };
}

const MENSAJE_RESPUESTA_INVALIDA =
  'La respuesta del proveedor no contiene datos básicos válidos.';

export function parseFechaNacimientoDdMmAaaa(valor: unknown): {
  fecha: Date;
  normalizada: string;
} {
  if (typeof valor !== 'string') throw new Error(MENSAJE_RESPUESTA_INVALIDA);

  const trimmed = valor.trim();
  const coincidencia = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!coincidencia) throw new Error(MENSAJE_RESPUESTA_INVALIDA);

  const dia = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const anio = Number(coincidencia[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));

  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    throw new Error(MENSAJE_RESPUESTA_INVALIDA);
  }

  return { fecha, normalizada: trimmed };
}

export function calcularEdadDesdeFecha(
  fechaNacimiento: Date,
  fechaReferencia: Date = new Date()
): number {
  let edad =
    fechaReferencia.getUTCFullYear() - fechaNacimiento.getUTCFullYear();
  const aunNoCumple =
    fechaReferencia.getUTCMonth() < fechaNacimiento.getUTCMonth() ||
    (fechaReferencia.getUTCMonth() === fechaNacimiento.getUTCMonth() &&
      fechaReferencia.getUTCDate() < fechaNacimiento.getUTCDate());

  if (aunNoCumple) edad -= 1;
  return edad;
}

function normalizarVehiculos(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const placas = new Set<string>();
  for (const item of raw) {
    let placaRaw = '';
    if (typeof item === 'string') {
      placaRaw = item;
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      if (typeof obj.placa === 'string') placaRaw = obj.placa;
      else if (typeof obj.numero_placa === 'string') placaRaw = obj.numero_placa;
    }
    const clean = placaRaw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (clean.length >= 5 && clean.length <= 12) {
      placas.add(clean);
    }
  }
  return Array.from(placas);
}

/**
 * Mapea y filtra estrictamente la respuesta cruda del proveedor externo.
 */
export function mapearRespuestaCedulaProveedor(
  respuesta: unknown,
  opciones: { incluirFoto?: boolean; fechaReferencia?: Date } = {}
): DatosCedulaMinimizados {
  const { incluirFoto = false, fechaReferencia = new Date() } = opciones;
  const proveedor = respuesta as RespuestaProveedorRaw | null;
  const resumen = proveedor?.data?.resumen;

  const nombreCompleto =
    typeof resumen?.nombre_completo === 'string'
      ? resumen.nombre_completo.trim()
      : '';

  if (
    !nombreCompleto ||
    nombreCompleto.length > 120 ||
    Number.isNaN(fechaReferencia.getTime())
  ) {
    throw new Error(MENSAJE_RESPUESTA_INVALIDA);
  }

  const { fecha, normalizada } = parseFechaNacimientoDdMmAaaa(
    resumen?.fecha_nacimiento
  );
  const edad = calcularEdadDesdeFecha(fecha, fechaReferencia);
  if (edad < 0 || edad > 130) {
    throw new Error(MENSAJE_RESPUESTA_INVALIDA);
  }

  const genero =
    typeof resumen?.genero === 'string' && resumen.genero.trim()
      ? resumen.genero.trim().slice(0, 40)
      : 'No declarado';

  const nacionalidad =
    typeof resumen?.nacionalidad === 'string' && resumen.nacionalidad.trim()
      ? resumen.nacionalidad.trim().slice(0, 60)
      : 'ECUATORIANA';

  const vehiculos_registrados = normalizarVehiculos(
    resumen?.vehiculos_registrados
  );

  const resultado: DatosCedulaMinimizados = {
    nombre_completo: nombreCompleto,
    fecha_nacimiento: normalizada,
    edad,
    genero,
    nacionalidad,
    vehiculos_registrados,
  };

  if (
    incluirFoto &&
    typeof resumen?.foto_base64 === 'string' &&
    resumen.foto_base64.trim().length > 0
  ) {
    resultado.foto_base64 = resumen.foto_base64.trim();
  }

  return resultado;
}

/**
 * Proyección mínima heredada para compatibilidad (solo nombre y edad).
 */
export function mapearConsultaCedula(
  respuesta: unknown,
  fechaReferencia: Date = new Date()
): DatosIdentidadBasica {
  const mapped = mapearRespuestaCedulaProveedor(respuesta, {
    incluirFoto: false,
    fechaReferencia,
  });
  return { nombre: mapped.nombre_completo, edad: mapped.edad };
}
