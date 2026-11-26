export type GravedadAlergia = 'leve' | 'moderada' | 'grave';

export interface Alergia {
  nombre: string;
  reaccion?: string;
  gravedad: GravedadAlergia;
  grave: boolean;
}

export interface Medicamento {
  nombre: string;
  dosis?: string;
  frecuencia?: string;
  critico?: boolean;
}

export interface Condicion {
  nombre: string;
  notas?: string;
}

export type CaducidadCodigo = '7d' | '30d' | 'sin_caducidad';

export interface CodigoAccesoContacto {
  codigo: string;
  caducidad: CaducidadCodigo;
  creadoEn: string;
  ultimoUso?: string;
  revocado: boolean;
}

export interface ContactoEmergencia {
  id?: string;
  nombre: string;
  parentesco: string;
  telefono: string;
  canalTipo?: 'telegram' | 'correo';
  telegramOCorreo?: string;
  canalEstado?: 'pendiente' | 'vinculado';
  consentimientoEstado?: 'pendiente' | 'aceptado';
  codigoAcceso?: CodigoAccesoContacto;
}

export interface Seguro {
  aseguradora: string;
  poliza: string;
  declarado: boolean;
  codigoAcceso?: string;
}

export interface Ficha {
  id: string;
  nombre: string;
  cedulaEnmascarada?: string;
  documentoExtranjero?: string;
  cedulaVerificada?: boolean;
  cedulaVerificadaEn?: string;
  fechaNacimiento?: string;
  edad?: number;
  genero?: string;
  nacionalidad?: string;
  fotoBase64?: string;
  tipoSangre: string;
  alergias: Alergia[];
  medicamentos: Medicamento[];
  condiciones: string[];
  contactoEmergencia: ContactoEmergencia;
  contactosEmergencia: ContactoEmergencia[];
  seguroMedico: Seguro;
  dispositivosMedicos?: Array<{ nombre: string; tipo?: string; ubicacion?: string }>;
  donanteOrganos?: 'si' | 'no' | 'no_declarado';
  instruccionesRescatista?: string;
  actualizadaEn: string;
  proximaRevisionEnMeses: number;
}

export type CampoPrivacidadKey =
  | 'tipoSangre'
  | 'alergias'
  | 'medicamentos'
  | 'condiciones'
  | 'contactoEmergencia'
  | 'seguroMedico'
  | 'cedula'
  | 'foto';

export interface CampoPrivacidadConfig {
  key: CampoPrivacidadKey;
  titulo: string;
  subtitulo: string;
  visible: boolean;
  soloConCodigo?: boolean;
}

export type ConfigPrivacidad = Record<CampoPrivacidadKey, CampoPrivacidadConfig>;

export type TipoQr =
  | 'auto'
  | 'moto'
  | 'casco'
  | 'billetera'
  | 'celular'
  | 'otro';

export interface QrCodigo {
  id: string;
  token?: string;
  shortUrl: string;
  fullUrl: string;
  tipo?: TipoQr;
  etiqueta?: string;
  activo: boolean;
  escaneosCount?: number;
  mostrarSangreEnAdhesivo?: boolean;
  mostrarAlergiaEnAdhesivo?: boolean;
  generadoEn: string;
  desactivadoEn?: string | null;
}

export type EstadoEntregaAviso = 'en_cola' | 'enviado' | 'entregado' | 'fallido';

export interface RegistroAcceso {
  id: string;
  fecha: string;
  hora: string;
  ubicacionAproximada: string;
  dispositivo: string;
  medio?: 'qr' | 'nfc' | 'enlace';
  estadoEntrega?: EstadoEntregaAviso;
}

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  verificado: boolean;
  rol?: 'usuario' | 'investigador';
  twoFactorEnabled?: boolean;
}

export interface PerfilFamilia {
  id: string;
  nombre: string;
  esPrincipal: boolean;
  parentescoTitular: string;
  ficha: Ficha;
  qrs: QrCodigo[];
  privacidad: ConfigPrivacidad;
}

export interface SesionActiva {
  id: string;
  dispositivo: string;
  ultimoUsoEn: string;
  esActual: boolean;
}

export type ModoAntispam = 'agrupar' | 'silenciar' | 'limitar';

export interface AjustesUsuario {
  notificarEscaneo: boolean;
  recordatorioRevisionMeses: 3 | 6 | 12;
  idioma: 'es-EC';
  modoAntispam?: ModoAntispam;
  textoGrande?: boolean;
  altoContraste?: boolean;
}

/* Aliases para compatibilidad con componentes existentes */
export type AlergiaItem = Alergia;
export type MedicamentoItem = Medicamento;
export type SeguroMedico = Seguro;
export type FichaMedica = Ficha;
export type PrivacidadConfig = ConfigPrivacidad;
export type QrInfo = QrCodigo;
export type AccesoHistorial = RegistroAcceso;

export type ChipVariant = 'normal' | 'danger' | 'grave';

export interface QuickReplyChipOption {
  id: string;
  label: string;
  variant?: ChipVariant;
  value: string;
}

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp?: string;
}

export interface AssistantSubStep {
  id: string;
  botPrompt: string;
  placeholder: string;
  chips: QuickReplyChipOption[];
  fieldTarget: string;
}

export interface AssistantStepConfig {
  stepNumber: number;
  totalSteps: number;
  title: string;
  subtitle: string;
  infoNote?: string;
  initialMessages: ChatMessage[];
  subSteps: AssistantSubStep[];
}
