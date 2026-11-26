export type PublicLang = 'es' | 'en';

export interface PublicUiLabels {
  emergenciaMedica: string;
  alergiaGrave: string;
  alergia: string;
  tipoSangre: string;
  condiciones: string;
  medicamentos: string;
  dispositivosMedicos: string;
  donanteOrganos: string;
  instruccionesRescatista: string;
  llamarA: string;
  resumenRapido: string;
  ultimaActualizacion: string;
  avisoDatosDeclarados: string;
}

const UI_LABELS: Record<PublicLang, PublicUiLabels> = {
  es: {
    emergenciaMedica: 'EMERGENCIA MÉDICA',
    alergiaGrave: 'ALERGIA GRAVE',
    alergia: 'Alergia',
    tipoSangre: 'Tipo de sangre',
    condiciones: 'Condiciones importantes',
    medicamentos: 'Medicamentos habituales',
    dispositivosMedicos: 'Dispositivos médicos',
    donanteOrganos: 'Donante de órganos',
    instruccionesRescatista: 'Instrucciones para el rescatista',
    llamarA: 'Llamar a',
    resumenRapido: 'Resumen rápido',
    ultimaActualizacion: 'Última actualización',
    avisoDatosDeclarados:
      'Datos declarados por el usuario; no verificados por personal médico',
  },
  en: {
    emergenciaMedica: 'MEDICAL EMERGENCY',
    alergiaGrave: 'SEVERE ALLERGY',
    alergia: 'Allergy',
    tipoSangre: 'Blood type',
    condiciones: 'Medical conditions',
    medicamentos: 'Regular medications',
    dispositivosMedicos: 'Medical devices',
    donanteOrganos: 'Organ donor',
    instruccionesRescatista: 'Rescuer instructions',
    llamarA: 'Call',
    resumenRapido: 'Quick summary',
    ultimaActualizacion: 'Last updated',
    avisoDatosDeclarados:
      'User-declared data; not verified by medical personnel',
  },
};

const MEDICAL_DICT_EN: Record<string, string> = {
  // Sangre / estados
  'no sé': 'Unknown',
  'no declarado': 'Not declared',
  si: 'Yes',
  sí: 'Yes',
  no: 'No',
  no_declarado: 'Not declared',
  // Gravedad
  leve: 'mild',
  moderada: 'moderate',
  grave: 'severe',
  // Condiciones comunes
  'diabetes tipo 2': 'Type 2 Diabetes',
  'diabetes tipo 1': 'Type 1 Diabetes',
  diabetes: 'Diabetes',
  hipertensión: 'Hypertension',
  asma: 'Asthma',
  epilepsia: 'Epilepsy',
  hipotiroidismo: 'Hypothyroidism',
  // Alergias y medicamentos comunes
  penicilina: 'Penicillin',
  amoxicilina: 'Amoxicillin',
  sulfas: 'Sulfa drugs',
  ibuprofeno: 'Ibuprofen',
  aspirina: 'Aspirin',
  látex: 'Latex',
  mariscos: 'Shellfish',
  maní: 'Peanuts',
  metformina: 'Metformin',
  insulina: 'Insulin',
  losartán: 'Losartan',
  omeprazol: 'Omeprazole',
  salbutamol: 'Salbutamol',
  enalapril: 'Enalapril',
  levotiroxina: 'Levothyroxine',
  'todos los días': 'daily',
  diario: 'daily',
  'dificultad para respirar': 'shortness of breath',
  sarpullido: 'rash',
  anafilaxia: 'anaphylaxis',
};

export function getUiLabels(lang: PublicLang): PublicUiLabels {
  return UI_LABELS[lang];
}

export function translateTerm(value: string, lang: PublicLang): string {
  if (lang === 'es') return value;
  const key = value.trim().toLowerCase();
  return MEDICAL_DICT_EN[key] ?? value;
}
