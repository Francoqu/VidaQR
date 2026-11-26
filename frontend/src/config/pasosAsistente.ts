import type { AssistantStepConfig } from '../types/ficha';

export const PASOS_ASISTENTE: AssistantStepConfig[] = [
  {
    stepNumber: 1,
    totalSteps: 8,
    title: 'Nombre',
    subtitle: 'Cómo aparecerás en tu ficha médica',
    initialMessages: [
      {
        id: 's1-m1',
        sender: 'bot',
        text: 'Hola, soy tu asistente de VidaQR. ¿Cuál es tu nombre completo?',
      },
    ],
    subSteps: [
      {
        id: 's1-sub1',
        botPrompt: '¿Cuál es tu nombre completo?',
        placeholder: 'Escribe o dicta tu nombre...',
        fieldTarget: 'nombre',
        chips: [
          {
            id: 'c-nombre-demo',
            label: 'María Fernanda Torres',
            value: 'María Fernanda Torres',
          },
        ],
      },
    ],
  },
  {
    stepNumber: 2,
    totalSteps: 8,
    title: 'Tipo de sangre',
    subtitle: 'Dato crítico para transfusiones',
    initialMessages: [
      {
        id: 's2-m1',
        sender: 'bot',
        text: '¿Sabes cuál es tu tipo de sangre?',
      },
    ],
    subSteps: [
      {
        id: 's2-sub1',
        botPrompt: 'Selecciona o dicta tu tipo de sangre.',
        placeholder: 'Ej. O+, A-, No sé...',
        fieldTarget: 'tipoSangre',
        chips: [
          { id: 'c-opos', label: 'O+', value: 'O+' },
          { id: 'c-oneg', label: 'O-', value: 'O-' },
          { id: 'c-apos', label: 'A+', value: 'A+' },
          { id: 'c-aneg', label: 'A-', value: 'A-' },
          { id: 'c-bpos', label: 'B+', value: 'B+' },
          { id: 'c-bneg', label: 'B-', value: 'B-' },
          { id: 'c-abpos', label: 'AB+', value: 'AB+' },
          { id: 'c-abneg', label: 'AB-', value: 'AB-' },
          { id: 'c-sangre-nose', label: 'No sé', value: 'No sé' },
        ],
      },
    ],
  },
  {
    stepNumber: 3,
    totalSteps: 8,
    title: 'Alergias',
    subtitle: 'Reacciones a medicamentos o alimentos',
    infoNote: 'Condiciones, contacto y seguro siguen el mismo formato',
    initialMessages: [
      {
        id: 's3-m1',
        sender: 'bot',
        text: '¿Tienes alguna alergia importante a medicamentos, alimentos o picaduras?',
      },
      {
        id: 's3-m2',
        sender: 'user',
        text: 'Sí, a la penicilina',
      },
      {
        id: 's3-m3',
        sender: 'bot',
        text: 'Anotado: Penicilina. ¿Qué reacción te provoca si la tomas?',
      },
    ],
    subSteps: [
      {
        id: 's3-sub1',
        botPrompt: '¿Qué reacción te provoca si la tomas?',
        placeholder: 'Escribe o dicta tu reacción...',
        fieldTarget: 'alergias.reaccion',
        chips: [
          { id: 'c-sarpullido', label: 'Sarpullido', value: 'Sarpullido' },
          {
            id: 'c-respirar',
            label: 'Dificultad para respirar',
            variant: 'danger',
            value: 'Dificultad para respirar',
          },
          { id: 'c-alergia-nose', label: 'No sé', value: 'No sé' },
          { id: 'c-alergia-omitir', label: 'Omitir', value: 'Omitir' },
        ],
      },
    ],
  },
  {
    stepNumber: 4,
    totalSteps: 8,
    title: 'Medicamentos',
    subtitle: 'Tratamientos que tomas con frecuencia',
    infoNote: 'Condiciones, contacto y seguro siguen el mismo formato',
    initialMessages: [
      {
        id: 's4-m1',
        sender: 'bot',
        text: '¿Tomas algún medicamento todos los días o de uso frecuente?',
      },
      {
        id: 's4-m2',
        sender: 'user',
        text: 'Sí, Metformina',
      },
      {
        id: 's4-m3',
        sender: 'bot',
        text: 'Perfecto: Metformina. ¿De qué dosis es cada tableta?',
      },
    ],
    subSteps: [
      {
        id: 's4-sub1',
        botPrompt: '¿De qué dosis es cada tableta?',
        placeholder: 'Ej. 850 mg, 500 mg...',
        fieldTarget: 'medicamentos.dosis',
        chips: [
          { id: 'c-850', label: '850 mg', value: '850 mg' },
          { id: 'c-500', label: '500 mg', value: '500 mg' },
          { id: 'c-otra-dosis', label: 'Otra dosis', value: 'Otra dosis' },
        ],
      },
      {
        id: 's4-sub2',
        botPrompt: '¿Tomas otro medicamento adicional?',
        placeholder: 'Escribe otro medicamento o elige una opción...',
        fieldTarget: 'medicamentos.adicional',
        chips: [
          { id: 'c-med-si', label: 'Sí', value: 'Sí' },
          { id: 'c-med-no', label: 'No', value: 'No' },
          { id: 'c-med-omitir', label: 'Omitir', value: 'Omitir' },
        ],
      },
    ],
  },
  {
    stepNumber: 5,
    totalSteps: 8,
    title: 'Condiciones médicas',
    subtitle: 'Enfermedades crónicas o antecedentes',
    infoNote: 'Condiciones, contacto y seguro siguen el mismo formato',
    initialMessages: [
      {
        id: 's5-m1',
        sender: 'bot',
        text: '¿Tienes alguna condición médica que un paramédico deba saber? (Ej. diabetes, hipertensión, asma)',
      },
    ],
    subSteps: [
      {
        id: 's5-sub1',
        botPrompt: 'Indica tu condición médica o elige una opción.',
        placeholder: 'Ej. Diabetes tipo 2, Hipertensión...',
        fieldTarget: 'condiciones',
        chips: [
          {
            id: 'c-diabetes',
            label: 'Diabetes tipo 2',
            value: 'Diabetes tipo 2',
          },
          { id: 'c-hipertension', label: 'Hipertensión', value: 'Hipertensión' },
          { id: 'c-asma', label: 'Asma', value: 'Asma' },
          { id: 'c-ninguna', label: 'Ninguna', value: 'Ninguna' },
          { id: 'c-cond-omitir', label: 'Omitir', value: 'Omitir' },
        ],
      },
    ],
  },
  {
    stepNumber: 6,
    totalSteps: 8,
    title: 'Contacto de emergencia',
    subtitle: 'Nombre, parentesco, teléfono y aviso',
    infoNote: 'Puedes agregar hasta 3 contactos en el formulario.',
    initialMessages: [
      {
        id: 's6-m1',
        sender: 'bot',
        text: '¿A quién debemos llamar en caso de una emergencia? Incluye nombre, parentesco, teléfono y Telegram o correo para avisos.',
      },
    ],
    subSteps: [
      {
        id: 's6-sub1',
        botPrompt: 'Confirma o escribe tu contacto de emergencia.',
        placeholder: 'Ej. Carlos Torres (esposo) · +593 99 123 4567 · @carlostorres',
        fieldTarget: 'contactoEmergencia',
        chips: [
          {
            id: 'c-contacto-demo',
            label: 'Carlos Torres (esposo) · +593 99 123 4567',
            value: 'Carlos Torres (esposo) · +593 99 123 4567 · @carlostorres',
          },
          { id: 'c-contacto-omitir', label: 'Omitir', value: 'Omitir' },
        ],
      },
    ],
  },
  {
    stepNumber: 7,
    totalSteps: 8,
    title: 'Seguro médico',
    subtitle: 'Aseguradora y póliza (opcional)',
    infoNote: 'Este dato es opcional y puedes protegerlo con código.',
    initialMessages: [
      {
        id: 's7-m1',
        sender: 'bot',
        text: '¿Deseas agregar tu aseguradora y número de póliza? Este paso es opcional.',
      },
    ],
    subSteps: [
      {
        id: 's7-sub1',
        botPrompt: 'Indica tu aseguradora y póliza o elige omitir.',
        placeholder: 'Ej. Salud S.A. · Póliza 000123',
        fieldTarget: 'seguroMedico',
        chips: [
          {
            id: 'c-seguro-demo',
            label: 'Salud S.A. · Póliza 000123',
            value: 'Salud S.A. · Póliza 000123',
          },
          { id: 'c-seguro-omitir', label: 'Omitir', value: 'Omitir' },
        ],
      },
    ],
  },
  {
    stepNumber: 8,
    totalSteps: 8,
    title: 'Otros datos importantes',
    subtitle: 'Dispositivos médicos, donante de órganos e instrucciones (opcional)',
    initialMessages: [
      {
        id: 's8-m1',
        sender: 'bot',
        text: '¿Tienes dispositivos médicos (ej. marcapasos, bomba de insulina), eres donante de órganos o quieres dejar instrucciones para el rescatista? (máx. 280 caracteres, opcional).',
      },
    ],
    subSteps: [
      {
        id: 's8-sub1',
        botPrompt: 'Selecciona una opción rápida, dicta o escribe tus instrucciones.',
        placeholder: 'Ej. Marcapasos, Donante: Sí, o instrucciones...',
        fieldTarget: 'condiciones',
        chips: [
          { id: 'c-disp-marcapasos', label: 'Marcapasos', value: 'Marcapasos' },
          { id: 'c-disp-bomba', label: 'Bomba de insulina', value: 'Bomba de insulina' },
          { id: 'c-donante-si', label: 'Donante: Sí', value: 'Donante: Sí' },
          { id: 'c-donante-no', label: 'Donante: No', value: 'Donante: No' },
          { id: 'c-otros-omitir', label: 'Omitir', value: 'Omitir' },
        ],
      },
    ],
  },
];
