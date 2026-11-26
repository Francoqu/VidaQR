import type {
  AccesoHistorial,
  FichaMedica,
  PrivacidadConfig,
  QrInfo,
} from '../types/ficha';

export const MOCK_FICHA: FichaMedica = {
  id: 'k7Xp9mQ2w',
  nombre: 'María Fernanda Torres',
  tipoSangre: 'O+',
  alergias: [
    {
      nombre: 'Penicilina',
      reaccion: 'dificultad para respirar',
      gravedad: 'grave',
      grave: true,
    },
  ],
  medicamentos: [
    {
      nombre: 'Metformina',
      dosis: '850 mg',
      frecuencia: 'todos los días',
    },
  ],
  condiciones: ['Diabetes tipo 2'],
  contactoEmergencia: {
    id: 'cnt-1',
    nombre: 'Carlos Torres',
    parentesco: 'esposo',
    telefono: '+593 99 123 4567',
    canalTipo: 'telegram',
    telegramOCorreo: '@carlostorres',
    canalEstado: 'vinculado',
    consentimientoEstado: 'aceptado',
    codigoAcceso: {
      codigo: 'VQ7K4M9P',
      caducidad: '30d',
      creadoEn: 'Hace 2 días',
      ultimoUso: 'Hoy, 14:22',
      revocado: false,
    },
  },
  contactosEmergencia: [
    {
      id: 'cnt-1',
      nombre: 'Carlos Torres',
      parentesco: 'esposo',
      telefono: '+593 99 123 4567',
      canalTipo: 'telegram',
      telegramOCorreo: '@carlostorres',
      canalEstado: 'vinculado',
      consentimientoEstado: 'aceptado',
      codigoAcceso: {
        codigo: 'VQ7K4M9P',
        caducidad: '30d',
        creadoEn: 'Hace 2 días',
        ultimoUso: 'Hoy, 14:22',
        revocado: false,
      },
    },
  ],
  seguroMedico: {
    aseguradora: 'Salud S.A.',
    poliza: '000123',
    declarado: false,
    codigoAcceso: '4829',
  },
  actualizadaEn: 'Actualizada hoy',
  proximaRevisionEnMeses: 6,
};

export const MOCK_PRIVACIDAD: PrivacidadConfig = {
  tipoSangre: {
    key: 'tipoSangre',
    titulo: 'Tipo de sangre',
    subtitulo: 'O+',
    visible: true,
  },
  alergias: {
    key: 'alergias',
    titulo: 'Alergias',
    subtitulo: 'Penicilina (grave)',
    visible: true,
  },
  medicamentos: {
    key: 'medicamentos',
    titulo: 'Medicamentos',
    subtitulo: 'Metformina 850 mg',
    visible: true,
  },
  condiciones: {
    key: 'condiciones',
    titulo: 'Condiciones',
    subtitulo: 'Diabetes tipo 2',
    visible: true,
  },
  contactoEmergencia: {
    key: 'contactoEmergencia',
    titulo: 'Contacto de emergencia',
    subtitulo: 'Carlos Torres · botón de llamada',
    visible: true,
  },
  seguroMedico: {
    key: 'seguroMedico',
    titulo: 'Seguro médico',
    subtitulo: 'Salud S.A. · Póliza 000123',
    visible: false,
    soloConCodigo: true,
  },
  cedula: {
    key: 'cedula',
    titulo: 'Cédula (parcial)',
    subtitulo: 'Oculta en ficha pública',
    visible: false,
    soloConCodigo: true,
  },
  foto: {
    key: 'foto',
    titulo: 'Foto',
    subtitulo: 'Oculta en ficha pública',
    visible: false,
    soloConCodigo: true,
  },
};

export const MOCK_QR_INFO: QrInfo = {
  id: 'qr-demo-1',
  token: 'k7Xp9mQ2wR8tYvN4cB6zL1',
  shortUrl: 'vida.qr/k7Xp9mQ2w',
  fullUrl: `${typeof window !== 'undefined' ? window.location.origin : 'https://vida.qr'}/e/k7Xp9mQ2w`,
  tipo: 'billetera',
  etiqueta: 'Billetera principal',
  activo: true,
  escaneosCount: 3,
  mostrarSangreEnAdhesivo: false,
  mostrarAlergiaEnAdhesivo: false,
  generadoEn: 'Hoy',
  desactivadoEn: null,
};

export const MOCK_QRS: QrInfo[] = [
  MOCK_QR_INFO,
  {
    id: 'qr-demo-2',
    token: 'mP4nK8xQ2wR7tYvN9cB3zA',
    shortUrl: 'vida.qr/mP4nK8xQ2',
    fullUrl: `${typeof window !== 'undefined' ? window.location.origin : 'https://vida.qr'}/e/mP4nK8xQ2`,
    tipo: 'casco',
    etiqueta: 'Casco rojo',
    activo: true,
    escaneosCount: 1,
    mostrarSangreEnAdhesivo: true,
    mostrarAlergiaEnAdhesivo: true,
    generadoEn: 'Hace 3 días',
    desactivadoEn: null,
  },
];

export const MOCK_HISTORIAL: AccesoHistorial[] = [
  {
    id: 'acc-1',
    fecha: 'Hoy',
    hora: '14:22',
    ubicacionAproximada: 'Av. Amazonas y Naciones Unidas, Quito',
    dispositivo: 'iPhone · Safari',
    estadoEntrega: 'entregado',
  },
  {
    id: 'acc-2',
    fecha: '18 nov 2026',
    hora: '09:05',
    ubicacionAproximada: 'Vía a Samborondón Km 4, Guayas',
    dispositivo: 'Android · Chrome',
    estadoEntrega: 'enviado',
  },
  {
    id: 'acc-3',
    fecha: '02 nov 2026',
    hora: '19:41',
    ubicacionAproximada: 'Av. Ordóñez Lasso, Cuenca',
    dispositivo: 'Prueba propia · VidaQR',
    estadoEntrega: 'entregado',
  },
];
