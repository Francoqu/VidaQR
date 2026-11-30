import type {
  Alergia,
  ContactoEmergencia,
  Ficha,
  Medicamento,
  Seguro,
} from '../types/ficha';
import { sanitizeText } from '../utils/sanitize';
import { apiRequest, USE_MOCKS } from './httpClient';
import { simulateNetwork } from './serviceUtils';

export interface ResumenPriorizadoItem {
  categoria: 'alergias_graves' | 'sangre' | 'condiciones' | 'medicamentos' | 'contacto';
  etiqueta: string;
  valor: string;
  critico: boolean;
}

export async function generarResumenPriorizado(
  ficha: Ficha,
  options?: { forceError?: boolean }
): Promise<ResumenPriorizadoItem[]> {
  if (!USE_MOCKS && !options?.forceError) {
    const res = await apiRequest<{ resumen: ResumenPriorizadoItem[] }>(
      '/ia/resumen',
      {
        method: 'POST',
        body: JSON.stringify({
          tipoSangre: ficha.tipoSangre,
          alergias: ficha.alergias,
          condiciones: ficha.condiciones,
          medicamentos: ficha.medicamentos,
          contactoEmergencia: ficha.contactoEmergencia,
        }),
      }
    );
    return res.resumen;
  }

  await simulateNetwork({
    minMs: 250,
    maxMs: 450,
    forceError: options?.forceError,
  });

  const items: ResumenPriorizadoItem[] = [];

  const alergiasGraves = ficha.alergias.filter((a) => a.grave);
  if (alergiasGraves.length > 0) {
    items.push({
      categoria: 'alergias_graves',
      etiqueta: 'Alergias graves',
      valor: alergiasGraves
        .map((a) => `${a.nombre}${a.reaccion ? ` (${a.reaccion})` : ''}`)
        .join(', '),
      critico: true,
    });
  }

  if (ficha.tipoSangre) {
    items.push({
      categoria: 'sangre',
      etiqueta: 'Tipo de sangre',
      valor: ficha.tipoSangre,
      critico: true,
    });
  }

  if (ficha.condiciones.length > 0) {
    items.push({
      categoria: 'condiciones',
      etiqueta: 'Condiciones médicas',
      valor: ficha.condiciones.join(', '),
      critico: false,
    });
  }

  if (ficha.medicamentos.length > 0) {
    items.push({
      categoria: 'medicamentos',
      etiqueta: 'Medicamentos',
      valor: ficha.medicamentos
        .map((m) => `${m.nombre}${m.dosis ? ` ${m.dosis}` : ''}`)
        .join(', '),
      critico: false,
    });
  }

  const contacto = ficha.contactosEmergencia[0] ?? ficha.contactoEmergencia;
  if (contacto?.nombre) {
    items.push({
      categoria: 'contacto',
      etiqueta: 'Contacto de emergencia',
      valor: `${contacto.nombre} (${contacto.parentesco}) · ${contacto.telefono}`,
      critico: false,
    });
  }

  return items;
}

export interface StructuredExtraction {
  reply: string;
  requiereConfirmacion?: boolean;
  propuestaActualizacion?: {
    accion: 'agregar' | 'quitar' | 'cambiar';
    entidad: 'alergia' | 'medicamento' | 'contacto';
    nombre: string;
    antes?: string;
    despues?: string;
    reaccion?: string;
    dosis?: string;
    frecuencia?: string;
    parentesco?: string;
    telefono?: string;
  };
  preguntaAclaracion?: string;
  nombre?: string;
  tipoSangre?: string;
  alergias?: Alergia[];
  medicamentos?: Medicamento[];
  condiciones?: string[];
  contacto?: ContactoEmergencia;
  seguro?: Partial<Seguro>;
  dispositivosMedicos?: Array<{ nombre: string; tipo?: string; ubicacion?: string }>;
  donanteOrganos?: 'si' | 'no' | 'no_declarado';
  instruccionesRescatista?: string;
  asksReactionForMedicationAllergy?: string;
  suggestsCriticalMedication?: string;
}

const MEDICAMENTOS_CRITICOS = new Set([
  'Insulina',
  'Warfarina',
  'Clopidogrel',
  'Apixaban',
  'Rivaroxaban',
  'Levetiracetam',
  'Carbamazepina',
  'Fenitoína',
  'Nitroglicerina',
  'Epinefrina',
]);

const MEDICAMENTOS_COMUNES: Record<string, string> = {
  metformina: 'Metformina',
  losartan: 'Losartán',
  losartán: 'Losartán',
  omeprazol: 'Omeprazol',
  ibuprofeno: 'Ibuprofeno',
  paracetamol: 'Paracetamol',
  insulina: 'Insulina',
  warfarina: 'Warfarina',
  anticoagulante: 'Warfarina',
  clopidogrel: 'Clopidogrel',
  apixaban: 'Apixaban',
  rivaroxaban: 'Rivaroxaban',
  levetiracetam: 'Levetiracetam',
  carbamazepina: 'Carbamazepina',
  fenitoina: 'Fenitoína',
  fenitoína: 'Fenitoína',
  antiepileptico: 'Levetiracetam',
  antiepiléptico: 'Levetiracetam',
  nitroglicerina: 'Nitroglicerina',
  epinefrina: 'Epinefrina',
  salbutamol: 'Salbutamol',
  enalapril: 'Enalapril',
  atorvastatina: 'Atorvastatina',
  levotiroxina: 'Levotiroxina',
  aspirina: 'Aspirina',
  amoxicilina: 'Amoxicilina',
};

const ALERGIAS_COMUNES: Record<string, { nombre: string; esMedicamento: boolean }> = {
  penicilina: { nombre: 'Penicilina', esMedicamento: true },
  amoxicilina: { nombre: 'Amoxicilina', esMedicamento: true },
  sulfas: { nombre: 'Sulfas', esMedicamento: true },
  ibuprofeno: { nombre: 'Ibuprofeno', esMedicamento: true },
  aspirina: { nombre: 'Aspirina', esMedicamento: true },
  aines: { nombre: 'AINES', esMedicamento: true },
  latex: { nombre: 'Látex', esMedicamento: false },
  látex: { nombre: 'Látex', esMedicamento: false },
  mariscos: { nombre: 'Mariscos', esMedicamento: false },
  mani: { nombre: 'Maní', esMedicamento: false },
  maní: { nombre: 'Maní', esMedicamento: false },
  polen: { nombre: 'Polen', esMedicamento: false },
};

const CONDICIONES_COMUNES: Record<string, string> = {
  diabetes: 'Diabetes tipo 2',
  hipertension: 'Hipertensión',
  hipertensión: 'Hipertensión',
  asma: 'Asma',
  epilepsia: 'Epilepsia',
  hipotiroidismo: 'Hipotiroidismo',
};

const SEVERE_KEYWORDS = [
  'respirar',
  'anafilaxia',
  'garganta',
  'ahogo',
  'edema',
  'grave',
];

function isSevereReaction(text: string): boolean {
  const lower = text.toLowerCase();
  return SEVERE_KEYWORDS.some((kw) => lower.includes(kw));
}

export async function estructurar(
  texto: string,
  paso: number,
  options?: {
    forceError?: boolean;
    modo?: 'captura' | 'actualizacion';
    contexto?: { alergiasActuales?: string[]; medicamentosActuales?: string[] };
  }
): Promise<StructuredExtraction> {
  if (!USE_MOCKS && !options?.forceError) {
    return apiRequest<StructuredExtraction>('/ia/estructurar', {
      method: 'POST',
      body: JSON.stringify({
        texto,
        paso,
        modo: options?.modo ?? 'captura',
        ...(options?.contexto ? { contexto: options.contexto } : {}),
      }),
    });
  }

  await simulateNetwork({
    minMs: 300,
    maxMs: 650,
    forceError: options?.forceError,
    errorMessage: 'El asistente de IA no pudo responder en este momento.',
  });

  const clean = sanitizeText(texto, 300);
  const lower = clean.toLowerCase();

  if (options?.modo === 'actualizacion') {
    const allergy = clean.match(/(?:agrega|añade|anota|incluye|pon)\s+(?:la\s+)?alergia\s+a\s+(?:la\s+)?(.+)/i);
    if (allergy) {
      const name = allergy[1]!.trim().replace(/[.!?]+$/, '');
      const normalized = ALERGIAS_COMUNES[name.toLowerCase()]?.nombre ?? name;
      return {
        reply: 'Preparé una alergia para que la revises.',
        requiereConfirmacion: true,
        propuestaActualizacion: { accion: 'agregar', entidad: 'alergia', nombre: normalized, despues: normalized },
      };
    }

    const removed = clean.match(/(?:ya no tomo|ya no uso|dejé de tomar|dejé de usar)\s+(.+)/i);
    if (removed) {
      const name = removed[1]!.trim().replace(/[.!?]+$/, '');
      const normalized = MEDICAMENTOS_COMUNES[name.toLowerCase()];
      if (normalized) {
        return {
          reply: 'Preparé un cambio de medicamento para que lo revises.',
          requiereConfirmacion: true,
          propuestaActualizacion: { accion: 'quitar', entidad: 'medicamento', nombre: normalized, antes: normalized },
        };
      }
      const suggestion = Object.values(MEDICAMENTOS_COMUNES).find((value) =>
        value.toLowerCase().startsWith(name.toLowerCase().slice(0, 5))
      );
      const question = suggestion
        ? `¿Quisiste decir ${suggestion}?`
        : '¿Cuál es el nombre exacto del medicamento?';
      return { reply: question, preguntaAclaracion: question };
    }

    if (/cambi[eé] de contacto/i.test(clean)) {
      const question = '¿Cuál es el nombre y teléfono del nuevo contacto?';
      return { reply: question, preguntaAclaracion: question };
    }
    return { reply: 'No identifiqué un cambio claro. Dime qué dato quieres agregar, quitar o cambiar.', preguntaAclaracion: '¿Qué dato quieres agregar, quitar o cambiar?' };
  }

  if (clean === 'Omitir' || clean === 'No' || clean === 'Ninguna') {
    return { reply: 'Entendido, seguimos con el siguiente dato.' };
  }

  const result: StructuredExtraction = {
    reply: `Anotado: ${clean}.`,
  };

  // 1. Detección multi-entidad de alergias en cualquier mensaje
  const alergiasDetectadas: Alergia[] = [];
  for (const [key, meta] of Object.entries(ALERGIAS_COMUNES)) {
    if (lower.includes(key)) {
      const grave = isSevereReaction(lower);
      alergiasDetectadas.push({
        nombre: meta.nombre,
        gravedad: grave ? 'grave' : 'moderada',
        grave,
        reaccion: grave ? 'dificultad para respirar' : undefined,
      });
      if (meta.esMedicamento && !grave && paso !== 3) {
        result.asksReactionForMedicationAllergy = meta.nombre;
      }
    }
  }
  if (alergiasDetectadas.length > 0) {
    result.alergias = alergiasDetectadas;
  }

  // 2. Detección multi-entidad de medicamentos ("tomo metformina" -> Metformina)
  const medsDetectados: Medicamento[] = [];
  const doseMatch = clean.match(/(\d+\s*(?:mg|ml|mcg|ui))/i);
  for (const [key, normalized] of Object.entries(MEDICAMENTOS_COMUNES)) {
    // Evitar confundir alergia a un medicamento con consumo habitual
    const isAllergyMention = lower.includes(`alérgic`) && lower.indexOf(key) < lower.indexOf('tomo');
    if (lower.includes(key) && !isAllergyMention) {
      const esCriticoSugerido = MEDICAMENTOS_CRITICOS.has(normalized);
      medsDetectados.push({
        nombre: normalized,
        dosis: doseMatch ? doseMatch[1] : undefined,
        frecuencia: 'todos los días',
        critico: esCriticoSugerido,
      });
      if (esCriticoSugerido) {
        result.suggestsCriticalMedication = normalized;
      }
    }
  }
  if (medsDetectados.length > 0) {
    result.medicamentos = medsDetectados;
  }

  // 3. Reglas específicas según el paso actual
  if (paso === 1) {
    result.nombre = clean;
    result.reply = `Mucho gusto, ${clean}.`;
  } else if (paso === 2) {
    const bloodMatch = clean.toUpperCase().match(/\b(AB|A|B|O)[+-]\b/);
    result.tipoSangre = bloodMatch ? bloodMatch[0] : clean;
    result.reply = `Tipo de sangre registrado: ${result.tipoSangre}.`;
  } else if (paso === 3) {
    const grave = isSevereReaction(lower);
    if (!result.alergias) {
      result.alergias = [
        {
          nombre: 'Penicilina',
          reaccion: clean.toLowerCase(),
          gravedad: grave ? 'grave' : 'moderada',
          grave,
        },
      ];
    }
    result.reply = grave
      ? `Marcado como alergia GRAVE (${clean}).`
      : `Reacción registrada: ${clean}.`;
  } else if (paso === 4) {
    if (!result.medicamentos && doseMatch) {
      result.medicamentos = [
        {
          nombre: 'Metformina',
          dosis: doseMatch[1],
          frecuencia: 'todos los días',
        },
      ];
    }
  } else if (paso === 5) {
    const conds: string[] = [];
    for (const [key, normalized] of Object.entries(CONDICIONES_COMUNES)) {
      if (lower.includes(key)) conds.push(normalized);
    }
    result.condiciones = conds.length > 0 ? conds : [clean];
  } else if (paso === 6) {
    const phoneMatch = clean.match(/(\+?\d[\d\s-]{7,15}\d)/);
    const tgOrMail = clean.match(/(@\w+|[^\s]+@[^\s]+\.[^\s]+)/);
    const relMatch = clean.match(/\(([^)]+)\)/);
    const namePart = clean.split('(')[0].split('·')[0].trim();
    result.contacto = {
      nombre: namePart || 'Carlos Torres',
      parentesco: relMatch ? relMatch[1] : 'familiar',
      telefono: phoneMatch ? phoneMatch[1].trim() : '+593 99 123 4567',
      telegramOCorreo: tgOrMail ? tgOrMail[1] : undefined,
    };
  } else if (paso === 7) {
    const polizaMatch = clean.match(/p[oó]liza\s*([a-zA-Z0-9-]+)/i);
    const aseg = clean.split('·')[0].trim();
    result.seguro = {
      aseguradora: aseg || 'Salud S.A.',
      poliza: polizaMatch ? polizaMatch[1] : '000123',
      declarado: true,
    };
  }

  return result;
}
