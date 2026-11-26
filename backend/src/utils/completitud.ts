interface FichaParaCompletitud {
  nombre: string;
  tipoSangre: string;
  alergias: Array<{ nombre: string }>;
  medicamentos: Array<{ nombre: string }>;
  condiciones: string[];
  contactoEmergencia?: { nombre?: string; telefono?: string } | null;
  seguroMedico: { declarado: boolean; aseguradora: string };
  dispositivosMedicos: Array<{ nombre: string }>;
  donanteOrganos: 'si' | 'no' | 'no_declarado';
  instruccionesRescatista: string;
}

const NO_DECLARADO = new Set(['', 'no declarado', 'no especificado', 'desconocido']);
const declarado = (value?: string | null) => !NO_DECLARADO.has((value ?? '').trim().toLocaleLowerCase());
const incluyeRespuestaNegativa = (values: Array<{ nombre: string }>, respuestas: string[]) =>
  values.length > 0 && values.every((item) => respuestas.includes(item.nombre.trim().toLocaleLowerCase()));

export interface CampoFaltante {
  campo: string;
  etiqueta: string;
  paso: number;
}

export function calcularCompletitud(ficha: FichaParaCompletitud): {
  porcentajeCompletado: number;
  faltantes: CampoFaltante[];
} {
  const checks: Array<{ campo: string; etiqueta: string; paso: number; peso: number; completo: boolean }> = [
    { campo: 'nombre', etiqueta: 'Nombre completo', paso: 1, peso: 10, completo: declarado(ficha.nombre) },
    { campo: 'tipoSangre', etiqueta: 'Tipo de sangre', paso: 2, peso: 15, completo: declarado(ficha.tipoSangre) },
    { campo: 'alergias', etiqueta: 'Alergias', paso: 3, peso: 15, completo: ficha.alergias.length > 0 },
    { campo: 'medicamentos', etiqueta: 'Medicamentos', paso: 4, peso: 10, completo: ficha.medicamentos.length > 0 },
    { campo: 'condiciones', etiqueta: 'Condiciones', paso: 5, peso: 10, completo: ficha.condiciones.length > 0 },
    { campo: 'contactoEmergencia', etiqueta: 'Contacto de emergencia', paso: 6, peso: 25, completo: Boolean(ficha.contactoEmergencia?.nombre?.trim() && ficha.contactoEmergencia.telefono?.trim()) },
    { campo: 'seguroMedico', etiqueta: 'Seguro médico', paso: 7, peso: 5, completo: ficha.seguroMedico.declarado || declarado(ficha.seguroMedico.aseguradora) },
    { campo: 'otrosDatos', etiqueta: 'Otros datos importantes', paso: 8, peso: 10, completo: ficha.dispositivosMedicos.length > 0 || ficha.donanteOrganos !== 'no_declarado' || declarado(ficha.instruccionesRescatista) },
  ];
  const negativeAllergies = incluyeRespuestaNegativa(ficha.alergias, ['ninguna', 'no tengo alergias', 'sin alergias']);
  const negativeMedication = incluyeRespuestaNegativa(ficha.medicamentos, ['no tomo', 'ninguno', 'ninguna']);
  if (negativeAllergies) checks.find((item) => item.campo === 'alergias')!.completo = true;
  if (negativeMedication) checks.find((item) => item.campo === 'medicamentos')!.completo = true;
  return {
    porcentajeCompletado: checks.filter((item) => item.completo).reduce((total, item) => total + item.peso, 0),
    faltantes: checks.filter((item) => !item.completo).map(({ campo, etiqueta, paso }) => ({ campo, etiqueta, paso })),
  };
}
