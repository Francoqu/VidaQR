import { create } from 'zustand';
import {
  MOCK_FICHA,
  MOCK_HISTORIAL,
  MOCK_PRIVACIDAD,
  MOCK_QRS,
  MOCK_QR_INFO,
} from '../mocks/fichaMock';
import {
  confirmFichaAtomic,
  generateQr,
  getFicha,
  getHistorialAccesos,
  getPrivacidad,
  regenerateQr,
  updatePrivacidad,
} from '../services/fichaService';
import {
  migrateAndPurgeLegacyDrafts,
  saveBorradorServidor,
} from '../services/estadoService';
import { apiRequest, USE_MOCKS } from '../services/httpClient';
import {
  generarResumenPriorizado,
  type ResumenPriorizadoItem,
} from '../services/iaService';
import {
  createQr,
  deactivateQr,
  deleteQr,
  listQrs,
  updateQr,
} from '../services/qrService';
import type {
  AccesoHistorial,
  Alergia,
  CaducidadCodigo,
  CampoPrivacidadKey,
  ContactoEmergencia,
  FichaMedica,
  Medicamento,
  PerfilFamilia,
  PrivacidadConfig,
  QrInfo,
  SesionActiva,
  TipoQr,
  Usuario,
} from '../types/ficha';
import { deleteEncryptedOwnerCopy } from '../utils/offlineCopy';

function generateReadableCode(length = 8): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export const PRIVACY_NOTICE_VERSION = 'v1.0-EC-2026';
const PREFS_STORAGE_KEY = 'vidaqr_prefs_v1';

interface UiPrefs {
  idioma: 'es-EC' | 'en';
  textoGrande: boolean;
  altoContraste: boolean;
}

function loadUiPrefs(): UiPrefs {
  if (typeof window === 'undefined') {
    return { idioma: 'es-EC', textoGrande: false, altoContraste: false };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { idioma: 'es-EC', textoGrande: false, altoContraste: false };
    const parsed = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      idioma: parsed.idioma === 'en' ? 'en' : 'es-EC',
      textoGrande: Boolean(parsed.textoGrande),
      altoContraste: Boolean(parsed.altoContraste),
    };
  } catch {
    return { idioma: 'es-EC', textoGrande: false, altoContraste: false };
  }
}

function saveUiPrefs(prefs: UiPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ConsentRecord {
  accepted: boolean;
  acceptedAt: string | null;
  version: string;
}

interface PersistedDraft {
  ficha?: FichaMedica;
  privacidad?: PrivacidadConfig;
  qrs?: QrInfo[];
  historial?: AccesoHistorial[];
  fichaConfirmada?: boolean;
  draftStepNumber?: number;
  consentRecord?: ConsentRecord;
}

export function createEmptyFicha(nombre = ''): FichaMedica {
  return {
    id: `ficha-${Date.now().toString(36)}`,
    nombre,
    tipoSangre: '',
    alergias: [],
    medicamentos: [],
    condiciones: [],
    contactoEmergencia: {
      nombre: '',
      parentesco: '',
      telefono: '',
    },
    contactosEmergencia: [],
    seguroMedico: {
      aseguradora: '',
      poliza: '',
      declarado: false,
    },
    actualizadaEn: 'Sin guardar',
    proximaRevisionEnMeses: 6,
  };
}

function createDefaultPrivacidad(): PrivacidadConfig {
  return {
    tipoSangre: {
      key: 'tipoSangre',
      titulo: 'Tipo de sangre',
      subtitulo: 'No declarado',
      visible: true,
    },
    alergias: {
      key: 'alergias',
      titulo: 'Alergias',
      subtitulo: 'Ninguna declarada',
      visible: true,
    },
    medicamentos: {
      key: 'medicamentos',
      titulo: 'Medicamentos',
      subtitulo: 'Ninguno declarado',
      visible: false,
    },
    condiciones: {
      key: 'condiciones',
      titulo: 'Condiciones',
      subtitulo: 'Ninguna declarada',
      visible: true,
    },
    contactoEmergencia: {
      key: 'contactoEmergencia',
      titulo: 'Contacto de emergencia',
      subtitulo: 'Sin contacto',
      visible: true,
    },
    seguroMedico: {
      key: 'seguroMedico',
      titulo: 'Seguro médico',
      subtitulo: 'No declarado',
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
}

function saveDraft(draft: PersistedDraft, _usuarioId?: string): void {
  // No se persisten datos de salud, cédula ni borradores en localStorage/sessionStorage.
  // Si el usuario está autenticado contra backend real, el borrador cifrado se guarda en servidor.
  if (!USE_MOCKS && draft.ficha) {
    void saveBorradorServidor(
      draft.draftStepNumber ?? 1,
      draft.ficha as unknown as Record<string, unknown>
    ).catch(() => {});
  }
}

const initialDraft: PersistedDraft = {};
const initialPrefs = loadUiPrefs();

interface FichaState {
  consentChecked: boolean;
  consentRecord: ConsentRecord;
  usuario: Usuario | null;
  ficha: FichaMedica;
  draftStepNumber: number;
  privacidad: PrivacidadConfig;
  qrInfo: QrInfo;
  qrs: QrInfo[];
  selectedQrId: string;
  perfiles: PerfilFamilia[];
  perfilActivoId: string;
  sesionesActivas: SesionActiva[];
  qrImpreso: boolean;
  textoGrande: boolean;
  altoContraste: boolean;
  resumenPriorizado: ResumenPriorizadoItem[];
  historial: AccesoHistorial[];
  vehiculosSugeridos: string[];
  fichaConfirmada: boolean;
  tieneCambiosSinPublicar: boolean;
  isSaving: boolean;
  error: string | null;

  setVehiculosSugeridos: (placas: string[]) => void;
  applyCedulaData: (data: {
    nombre?: string;
    cedulaEnmascarada: string;
    fechaNacimiento: string;
    edad: number;
    genero: string;
    nacionalidad: string;
    fotoBase64?: string;
    vehiculos?: string[];
  }) => void;
  clearCedulaData: () => void;

  setConsentChecked: (checked: boolean) => void;
  acceptExplicitConsent: () => void;
  setUsuario: (usuario: Usuario | null, options?: { hasSavedFicha?: boolean }) => void;
  markEmailVerified: () => void;
  logoutSession: () => void;
  setDraftStepNumber: (step: number) => void;
  updateFichaField: <K extends keyof FichaMedica>(
    key: K,
    value: FichaMedica[K]
  ) => void;
  addAlergia: (alergia: Alergia) => void;
  removeAlergia: (index: number) => void;
  addMedicamento: (med: Medicamento) => void;
  removeMedicamento: (index: number) => void;
  addCondicion: (condicion: string) => void;
  removeCondicion: (index: number) => void;
  addContacto: (contacto: ContactoEmergencia) => void;
  updateContacto: (index: number, contacto: ContactoEmergencia) => void;
  removeContacto: (index: number) => void;
  reorderContacto: (fromIndex: number, toIndex: number) => void;
  generateContactoCode: (index: number, caducidad: CaducidadCodigo) => void;
  revokeContactoCode: (index: number) => void;
  simulateContactoAceptacion: (index: number) => void;
  togglePrivacidadCampo: (key: CampoPrivacidadKey) => void;
  persistPrivacidad: () => Promise<void>;
  confirmAndSaveFicha: (perfilId?: string) => Promise<boolean>;
  selectQr: (qrId: string) => void;
  addUserQr: (input: {
    tipo: TipoQr;
    etiqueta: string;
    placa?: string;
    mostrarSangreEnAdhesivo?: boolean;
    mostrarAlergiaEnAdhesivo?: boolean;
  }) => Promise<QrInfo | null>;
  updateUserQr: (
    qrId: string,
    input: {
      etiqueta?: string;
      tipo?: TipoQr;
      mostrarSangreEnAdhesivo?: boolean;
      mostrarAlergiaEnAdhesivo?: boolean;
    }
  ) => Promise<void>;
  deleteUserQr: (qrId: string) => Promise<void>;
  regenerateUserQr: (qrId?: string) => Promise<void>;
  deactivateUserQr: (qrId?: string) => Promise<void>;
  switchPerfil: (perfilId: string) => void;
  addPerfil: (input: { nombre: string; parentescoTitular: string }) => PerfilFamilia | null;
  createProfileDraft: (input: { nombre: string; parentescoTitular?: string }) => Promise<string | null>;
  removePerfilLocal: (perfilId: string) => void;
  marcarQrImpreso: () => void;
  cerrarSesionActiva: (sesionId: string) => void;
  cerrarOtrasSesiones: () => void;
  setTwoFactorEnabled: (enabled: boolean) => void;
  setTextoGrande: (enabled: boolean) => void;
  setAltoContraste: (enabled: boolean) => void;
  clearError: () => void;
}

export const useFichaStore = create<FichaState>((set, get) => ({
  consentChecked: initialDraft.consentRecord?.accepted ?? false,
  consentRecord: initialDraft.consentRecord ?? {
    accepted: false,
    acceptedAt: null,
    version: PRIVACY_NOTICE_VERSION,
  },
  usuario: null,
  ficha: initialDraft.ficha ?? structuredClone(MOCK_FICHA),
  draftStepNumber: initialDraft.draftStepNumber ?? 3,
  privacidad: structuredClone(MOCK_PRIVACIDAD),
  qrInfo: structuredClone(MOCK_QR_INFO),
  qrs: structuredClone(MOCK_QRS),
  selectedQrId: MOCK_QR_INFO.id,
  perfiles: [
    {
      id: 'perfil-principal',
      nombre: initialDraft.ficha?.nombre ?? MOCK_FICHA.nombre,
      esPrincipal: true,
      parentescoTitular: 'Titular',
      ficha: initialDraft.ficha ?? structuredClone(MOCK_FICHA),
      qrs: structuredClone(MOCK_QRS),
      privacidad: structuredClone(MOCK_PRIVACIDAD),
    },
  ],
  perfilActivoId: 'perfil-principal',
  sesionesActivas: [
    {
      id: 'ses-actual',
      dispositivo: 'Este navegador · VidaQR Web',
      ultimoUsoEn: 'Ahora',
      esActual: true,
    },
    {
      id: 'ses-movil',
      dispositivo: 'Android · Chrome',
      ultimoUsoEn: 'Hace 2 días',
      esActual: false,
    },
  ],
  qrImpreso: false,
  textoGrande: initialPrefs.textoGrande,
  altoContraste: initialPrefs.altoContraste,
  resumenPriorizado: [],
  historial: structuredClone(MOCK_HISTORIAL),
  vehiculosSugeridos: [],
  fichaConfirmada: false,
  tieneCambiosSinPublicar: false,
  isSaving: false,
  error: null,

  setVehiculosSugeridos: (placas) => set({ vehiculosSugeridos: placas }),

  applyCedulaData: (data) =>
    set((state) => {
      const nextFicha: FichaMedica = {
        ...state.ficha,
        ...(data.nombre ? { nombre: data.nombre } : {}),
        cedulaEnmascarada: data.cedulaEnmascarada,
        cedulaVerificada: true,
        cedulaVerificadaEn: new Date().toLocaleDateString('es-EC'),
        fechaNacimiento: data.fechaNacimiento,
        edad: data.edad,
        genero: data.genero,
        nacionalidad: data.nacionalidad,
        ...(data.fotoBase64 ? { fotoBase64: data.fotoBase64 } : {}),
      };
      saveDraft(
        {
          ficha: nextFicha,
          privacidad: state.privacidad,
          qrs: state.qrs,
          historial: state.historial,
          fichaConfirmada: state.fichaConfirmada,
          draftStepNumber: state.draftStepNumber,
          consentRecord: state.consentRecord,
        },
        state.usuario?.id
      );
      return {
        ficha: nextFicha,
        vehiculosSugeridos: data.vehiculos ?? state.vehiculosSugeridos,
      };
    }),

  clearCedulaData: () =>
    set((state) => {
      // Al desvincular se borran cédula, foto, bandera de verificación y placas sugeridas.
      // El nombre y la fecha ya confirmados quedan como datos editables.
      const nextFicha: FichaMedica = {
        ...state.ficha,
        cedulaEnmascarada: undefined,
        cedulaVerificada: false,
        cedulaVerificadaEn: undefined,
        fotoBase64: undefined,
      };
      saveDraft(
        {
          ficha: nextFicha,
          privacidad: state.privacidad,
          qrs: state.qrs,
          historial: state.historial,
          fichaConfirmada: state.fichaConfirmada,
          draftStepNumber: state.draftStepNumber,
          consentRecord: state.consentRecord,
        },
        state.usuario?.id
      );
      return {
        ficha: nextFicha,
        vehiculosSugeridos: [],
        privacidad: {
          ...state.privacidad,
          cedula: { ...state.privacidad.cedula, visible: false },
          foto: { ...state.privacidad.foto, visible: false },
        },
      };
    }),

  setConsentChecked: (checked) => set({ consentChecked: checked }),

  acceptExplicitConsent: () => {
    const consentRecord: ConsentRecord = {
      accepted: true,
      acceptedAt: new Date().toISOString(),
      version: PRIVACY_NOTICE_VERSION,
    };
    set({ consentChecked: true, consentRecord });
    saveDraft({
      ficha: get().ficha,
      draftStepNumber: get().draftStepNumber,
      consentRecord,
    });
  },

  setUsuario: (usuario, options) => {
    if (!usuario) {
      set({
        usuario: null,
        fichaConfirmada: false,
        ficha: createEmptyFicha(),
        privacidad: createDefaultPrivacidad(),
        qrs: [],
        historial: [],
        vehiculosSugeridos: [],
      });
      return;
    }

    void migrateAndPurgeLegacyDrafts();

    const isDemoUser = usuario.correo.toLowerCase() === 'maria@demo.com';

    const nextFicha = isDemoUser
      ? structuredClone(MOCK_FICHA)
      : createEmptyFicha(usuario.nombre);

    const nextPrivacidad = isDemoUser
      ? structuredClone(MOCK_PRIVACIDAD)
      : createDefaultPrivacidad();

    const nextQrs = isDemoUser ? structuredClone(MOCK_QRS) : [];
    const nextHistorial = isDemoUser ? structuredClone(MOCK_HISTORIAL) : [];

    set({
      usuario,
      fichaConfirmada: options?.hasSavedFicha ?? isDemoUser,
      tieneCambiosSinPublicar: false,
      ficha: {
        ...nextFicha,
        nombre: nextFicha.nombre || usuario.nombre,
      },
      privacidad: nextPrivacidad,
      qrs: nextQrs,
      selectedQrId: nextQrs[0]?.id ?? '',
      qrInfo: nextQrs[0] ?? structuredClone(MOCK_QR_INFO),
      historial: nextHistorial,
      vehiculosSugeridos: [],
    });

    if (!USE_MOCKS) {
      void Promise.allSettled([
        getFicha(),
        getPrivacidad(),
        listQrs(),
        getHistorialAccesos(),
      ]).then(([fRes, pRes, qRes, hRes]) => {
        set((state) => {
          if (state.usuario?.id !== usuario.id) return state;
          const fetchedFicha =
            fRes.status === 'fulfilled' ? fRes.value : state.ficha;
          const fetchedPriv =
            pRes.status === 'fulfilled' ? pRes.value : state.privacidad;
          const fetchedQrs =
            qRes.status === 'fulfilled' ? qRes.value : state.qrs;
          const fetchedHist =
            hRes.status === 'fulfilled' ? hRes.value : state.historial;
          return {
            ficha: fetchedFicha,
            privacidad: fetchedPriv,
            qrs: fetchedQrs,
            selectedQrId: fetchedQrs[0]?.id ?? state.selectedQrId,
            qrInfo: fetchedQrs[0] ?? state.qrInfo,
            historial: fetchedHist,
          };
        });
      });
    }
  },

  markEmailVerified: () =>
    set((state) => ({
      usuario: state.usuario ? { ...state.usuario, verificado: true } : null,
    })),

  logoutSession: () => {
    void deleteEncryptedOwnerCopy().catch(() => {});
    set({
      usuario: null,
      fichaConfirmada: false,
      ficha: createEmptyFicha(),
      privacidad: createDefaultPrivacidad(),
      qrs: [],
      historial: [],
      vehiculosSugeridos: [],
    });
  },

  setDraftStepNumber: (step) => {
    set({ draftStepNumber: step });
    saveDraft(
      {
        ficha: get().ficha,
        privacidad: get().privacidad,
        qrs: get().qrs,
        historial: get().historial,
        fichaConfirmada: get().fichaConfirmada,
        draftStepNumber: step,
        consentRecord: get().consentRecord,
      },
      get().usuario?.id
    );
  },

  updateFichaField: (key, value) => {
    set((state) => {
      const nextFicha = { ...state.ficha, [key]: value };
      if (key === 'contactosEmergencia' && nextFicha.contactosEmergencia[0]) {
        nextFicha.contactoEmergencia = nextFicha.contactosEmergencia[0];
      }
      saveDraft(
        {
          ficha: nextFicha,
          privacidad: state.privacidad,
          qrs: state.qrs,
          historial: state.historial,
          fichaConfirmada: state.fichaConfirmada,
          draftStepNumber: state.draftStepNumber,
          consentRecord: state.consentRecord,
        },
        state.usuario?.id
      );
      return {
        ficha: nextFicha,
        perfiles: state.perfiles.map((perfil) => perfil.id === state.perfilActivoId
          ? { ...perfil, ficha: nextFicha }
          : perfil),
        tieneCambiosSinPublicar: state.fichaConfirmada ? true : state.tieneCambiosSinPublicar,
      };
    });
  },

  addAlergia: (alergia) => {
    const current = get().ficha.alergias;
    const exists = current.some(
      (a) => a.nombre.toLowerCase() === alergia.nombre.toLowerCase()
    );
    const next = exists
      ? current.map((a) =>
        a.nombre.toLowerCase() === alergia.nombre.toLowerCase()
          ? { ...a, ...alergia }
          : a
      )
      : [...current, alergia];
    get().updateFichaField('alergias', next);
  },

  removeAlergia: (index) => {
    const next = get().ficha.alergias.filter((_, idx) => idx !== index);
    get().updateFichaField('alergias', next);
  },

  addMedicamento: (med) => {
    const current = get().ficha.medicamentos;
    const exists = current.some(
      (m) => m.nombre.toLowerCase() === med.nombre.toLowerCase()
    );
    const next = exists
      ? current.map((m) =>
        m.nombre.toLowerCase() === med.nombre.toLowerCase()
          ? { ...m, ...med }
          : m
      )
      : [...current, med];
    get().updateFichaField('medicamentos', next);
  },

  removeMedicamento: (index) => {
    const next = get().ficha.medicamentos.filter((_, idx) => idx !== index);
    get().updateFichaField('medicamentos', next);
  },

  addCondicion: (condicion) => {
    const current = get().ficha.condiciones;
    if (current.some((c) => c.toLowerCase() === condicion.toLowerCase())) return;
    get().updateFichaField('condiciones', [...current, condicion]);
  },

  removeCondicion: (index) => {
    const next = get().ficha.condiciones.filter((_, idx) => idx !== index);
    get().updateFichaField('condiciones', next);
  },

  addContacto: (contacto) => {
    const current = get().ficha.contactosEmergencia;
    if (current.length >= 3) return;
    const next = [
      ...current,
      {
        ...contacto,
        id: contacto.id ?? `cnt-${Date.now()}`,
        canalEstado: contacto.canalEstado ?? 'pendiente',
        consentimientoEstado: contacto.consentimientoEstado ?? 'pendiente',
      },
    ];
    get().updateFichaField('contactosEmergencia', next);
  },

  updateContacto: (index, contacto) => {
    const next = get().ficha.contactosEmergencia.map((c, idx) =>
      idx === index ? { ...c, ...contacto } : c
    );
    get().updateFichaField('contactosEmergencia', next);
  },

  removeContacto: (index) => {
    const next = get().ficha.contactosEmergencia.filter(
      (_, idx) => idx !== index
    );
    get().updateFichaField('contactosEmergencia', next);
  },

  reorderContacto: (fromIndex, toIndex) => {
    const list = [...get().ficha.contactosEmergencia];
    if (
      toIndex < 0 ||
      toIndex >= list.length ||
      fromIndex < 0 ||
      fromIndex >= list.length
    ) {
      return;
    }
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    get().updateFichaField('contactosEmergencia', list);
  },

  generateContactoCode: (index, caducidad) => {
    const next = get().ficha.contactosEmergencia.map((c, idx) =>
      idx === index
        ? {
            ...c,
            codigoAcceso: {
              codigo: generateReadableCode(8),
              caducidad,
              creadoEn: 'Hoy',
              ultimoUso: 'Nunca usado',
              revocado: false,
            },
          }
        : c
    );
    get().updateFichaField('contactosEmergencia', next);
  },

  revokeContactoCode: (index) => {
    const next = get().ficha.contactosEmergencia.map((c, idx) =>
      idx === index && c.codigoAcceso
        ? {
            ...c,
            codigoAcceso: {
              ...c.codigoAcceso,
              revocado: true,
            },
          }
        : c
    );
    get().updateFichaField('contactosEmergencia', next);
  },

  simulateContactoAceptacion: (index) => {
    const next = get().ficha.contactosEmergencia.map((c, idx) =>
      idx === index
        ? {
            ...c,
            canalEstado: 'vinculado' as const,
            consentimientoEstado: 'aceptado' as const,
          }
        : c
    );
    get().updateFichaField('contactosEmergencia', next);
  },

  togglePrivacidadCampo: (key) =>
    set((state) => ({
      privacidad: {
        ...state.privacidad,
        [key]: {
          ...state.privacidad[key],
          visible: !state.privacidad[key].visible,
        },
      },
    })),

  persistPrivacidad: async () => {
    set({ isSaving: true, error: null });
    try {
      const updated = await updatePrivacidad(get().privacidad);
      set({ privacidad: updated, isSaving: false });
    } catch {
      set({
        error:
          'No pudimos guardar tus preferencias de privacidad. Intenta de nuevo.',
        isSaving: false,
      });
    }
  },

  confirmAndSaveFicha: async (perfilId) => {
    set({ isSaving: true, error: null });
    try {
      const currentFicha = get().ficha;
      const resumen = await generarResumenPriorizado(currentFicha);
      const saved = await confirmFichaAtomic(currentFicha, { perfilId });

      let nextQrs = get().qrs;
      if (!USE_MOCKS) {
        nextQrs = await listQrs({ perfilId }).catch(() => nextQrs);
      }
      if (nextQrs.length === 0) {
        const firstQr = await createQr({
          tipo: 'billetera',
          etiqueta: 'Billetera principal',
        }).catch(() => generateQr(saved.id));
        nextQrs = [firstQr];
      }
      const primaryQr = nextQrs[0]!;

      set((state) => ({
        ficha: saved,
        qrs: nextQrs,
        selectedQrId: primaryQr.id,
        qrInfo: primaryQr,
        perfiles: state.perfiles.map((perfil) => perfil.id === state.perfilActivoId
          ? { ...perfil, nombre: saved.nombre, ficha: saved, qrs: nextQrs }
          : perfil),
        resumenPriorizado: resumen,
        fichaConfirmada: true,
        tieneCambiosSinPublicar: false,
        isSaving: false,
      }));
      return true;
    } catch {
      set({
        error:
          'No pudimos confirmar tu ficha médica. Revisa tu conexión e intenta nuevamente.',
        isSaving: false,
      });
      return false;
    }
  },

  selectQr: (qrId) => {
    const found = get().qrs.find((q) => q.id === qrId);
    if (found) {
      set({ selectedQrId: qrId, qrInfo: found });
    }
  },

  addUserQr: async (input) => {
    if (get().qrs.length >= 8) {
      set({ error: 'Puedes tener hasta 8 códigos QR por perfil.' });
      return null;
    }
    set({ isSaving: true, error: null });
    try {
      const created = await createQr(input);
      set((state) => ({
        qrs: [created, ...state.qrs],
        selectedQrId: created.id,
        qrInfo: created,
        isSaving: false,
      }));
      return created;
    } catch {
      set({
        error: 'No pudimos crear el código QR. Intenta nuevamente.',
        isSaving: false,
      });
      return null;
    }
  },

  updateUserQr: async (qrId, input) => {
    set({ isSaving: true, error: null });
    try {
      await updateQr(qrId, input);
      set((state) => {
        const nextQrs = state.qrs.map((q) =>
          q.id === qrId ? { ...q, ...input } : q
        );
        const nextSelected =
          state.selectedQrId === qrId
            ? nextQrs.find((q) => q.id === qrId) ?? state.qrInfo
            : state.qrInfo;
        return {
          qrs: nextQrs,
          qrInfo: nextSelected,
          isSaving: false,
        };
      });
    } catch {
      set({
        error: 'No pudimos actualizar el código QR.',
        isSaving: false,
      });
    }
  },

  deleteUserQr: async (qrId) => {
    set({ isSaving: true, error: null });
    try {
      await deleteQr(qrId);
      set((state) => {
        const nextQrs = state.qrs.filter((q) => q.id !== qrId);
        const fallback = nextQrs[0] ?? state.qrInfo;
        return {
          qrs: nextQrs,
          selectedQrId:
            state.selectedQrId === qrId ? fallback.id : state.selectedQrId,
          qrInfo: state.selectedQrId === qrId ? fallback : state.qrInfo,
          isSaving: false,
        };
      });
    } catch {
      set({
        error: 'No pudimos eliminar el código QR.',
        isSaving: false,
      });
    }
  },

  regenerateUserQr: async (qrId) => {
    set({ isSaving: true, error: null });
    try {
      const targetId = qrId ?? get().selectedQrId;
      const oldQr =
        get().qrs.find((q) => q.id === targetId) ?? get().qrInfo;
      const newQr = await regenerateQr(oldQr);
      const now = new Date();
      const hora = now.toLocaleTimeString('es-EC', {
        hour: '2-digit',
        minute: '2-digit',
      });
      set((state) => {
        const nextQrs = [
          newQr,
          ...state.qrs.map((q) =>
            q.id === oldQr.id ? { ...q, activo: false, desactivadoEn: 'Hoy' } : q
          ),
        ];
        return {
          qrs: nextQrs,
          selectedQrId: newQr.id,
          qrInfo: newQr,
          ficha: {
            ...state.ficha,
            id: newQr.token ?? newQr.id,
          },
          historial: [
            {
              id: `deact-${Date.now()}`,
              fecha: 'Hoy',
              hora,
              ubicacionAproximada: `QR anterior desactivado (${oldQr.shortUrl})`,
              dispositivo: 'Titular · VidaQR',
            },
            ...state.historial,
          ],
          isSaving: false,
        };
      });
    } catch {
      set({
        error: 'No pudimos regenerar el código QR. Intenta nuevamente.',
        isSaving: false,
      });
    }
  },

  deactivateUserQr: async (qrId) => {
    set({ isSaving: true, error: null });
    try {
      const targetId = qrId ?? get().selectedQrId;
      const oldQr =
        get().qrs.find((q) => q.id === targetId) ?? get().qrInfo;
      await deactivateQr(oldQr.id);
      const now = new Date();
      const hora = now.toLocaleTimeString('es-EC', {
        hour: '2-digit',
        minute: '2-digit',
      });
      set((state) => {
        const nextQrs = state.qrs.map((q) =>
          q.id === oldQr.id ? { ...q, activo: false, desactivadoEn: 'Hoy' } : q
        );
        const updatedSelected =
          nextQrs.find((q) => q.id === state.selectedQrId) ?? state.qrInfo;
        return {
          qrs: nextQrs,
          qrInfo: updatedSelected,
          historial: [
            {
              id: `deact-${Date.now()}`,
              fecha: 'Hoy',
              hora,
              ubicacionAproximada: `QR desactivado (${oldQr.shortUrl})`,
              dispositivo: 'Titular · VidaQR',
            },
            ...state.historial,
          ],
          isSaving: false,
        };
      });
    } catch {
      set({
        error: 'No pudimos desactivar el código QR. Intenta nuevamente.',
        isSaving: false,
      });
    }
  },

  switchPerfil: (perfilId) => {
    const state = get();
    // Guardar cambios del perfil actual antes de cambiar
    const savedPerfiles = state.perfiles.map((p) =>
      p.id === state.perfilActivoId
        ? { ...p, ficha: state.ficha, qrs: state.qrs, privacidad: state.privacidad }
        : p
    );
    const target = savedPerfiles.find((p) => p.id === perfilId);
    if (!target) return;
    const firstQr = target.qrs[0] ?? state.qrInfo;
    set({
      perfiles: savedPerfiles,
      perfilActivoId: target.id,
      ficha: target.ficha,
      qrs: target.qrs,
      selectedQrId: firstQr.id,
      qrInfo: firstQr,
      privacidad: target.privacidad,
    });
  },

  addPerfil: ({ nombre, parentescoTitular }) => {
    const state = get();
    if (state.perfiles.length >= 5) {
      set({ error: 'Puedes administrar hasta 5 perfiles en tu cuenta.' });
      return null;
    }
    const newId = `perfil-${Date.now()}`;
    const newFicha = createEmptyFicha(nombre.trim());
    const newPerfil: PerfilFamilia = {
      id: newId,
      nombre: nombre.trim(),
      esPrincipal: false,
      parentescoTitular: parentescoTitular.trim() || 'Familiar',
      ficha: newFicha,
      qrs: [],
      privacidad: structuredClone(MOCK_PRIVACIDAD),
    };
    set({
      perfiles: [...state.perfiles, newPerfil],
      perfilActivoId: newId,
      ficha: newFicha,
      qrs: [],
      selectedQrId: '',
      privacidad: newPerfil.privacidad,
      fichaConfirmada: false,
      tieneCambiosSinPublicar: false,
    });
    return newPerfil;
  },

  createProfileDraft: async ({ nombre, parentescoTitular = 'Familiar' }) => {
    if (USE_MOCKS) {
      return get().addPerfil({ nombre, parentescoTitular })?.id ?? null;
    }
    set({ isSaving: true, error: null });
    try {
      const result = await apiRequest<{ perfil: { id: string; nombre: string; parentescoTitular: string } }>('/perfiles', {
        method: 'POST',
        body: JSON.stringify({ nombre, parentescoTitular }),
      });
      const perfilId = result.perfil.id;
      await apiRequest(`/perfiles/${encodeURIComponent(perfilId)}/activar`, { method: 'POST' });
      const [ficha, qrs] = await Promise.all([
        getFicha({ perfilId }),
        listQrs({ perfilId }),
      ]);
      const perfil: PerfilFamilia = {
        id: perfilId,
        nombre: result.perfil.nombre,
        esPrincipal: false,
        parentescoTitular: result.perfil.parentescoTitular,
        ficha,
        qrs,
        privacidad: createDefaultPrivacidad(),
      };
      set((state) => ({
        perfiles: [...state.perfiles.filter((item) => item.id !== perfilId), perfil],
        perfilActivoId: perfilId,
        ficha,
        qrs,
        selectedQrId: qrs[0]?.id ?? '',
        qrInfo: qrs[0] ?? state.qrInfo,
        privacidad: perfil.privacidad,
        fichaConfirmada: false,
        tieneCambiosSinPublicar: false,
        isSaving: false,
      }));
      return perfilId;
    } catch {
      set({ isSaving: false, error: 'No pudimos crear una ficha nueva. Revisa el límite de cinco personas e intenta otra vez.' });
      return null;
    }
  },

  removePerfilLocal: (perfilId) => {
    const state = get();
    const perfiles = state.perfiles.filter((perfil) => perfil.id !== perfilId);
    const active = state.perfilActivoId === perfilId ? perfiles[0] : perfiles.find((perfil) => perfil.id === state.perfilActivoId);
    set({
      perfiles,
      ...(active ? {
        perfilActivoId: active.id,
        ficha: active.ficha,
        qrs: active.qrs,
        selectedQrId: active.qrs[0]?.id ?? '',
        qrInfo: active.qrs[0] ?? state.qrInfo,
        privacidad: active.privacidad,
      } : { perfilActivoId: '', qrs: [], selectedQrId: '' }),
    });
  },

  marcarQrImpreso: () => set({ qrImpreso: true }),

  cerrarSesionActiva: (sesionId) =>
    set((state) => ({
      sesionesActivas: state.sesionesActivas.filter((s) => s.id !== sesionId),
    })),

  cerrarOtrasSesiones: () =>
    set((state) => ({
      sesionesActivas: state.sesionesActivas.filter((s) => s.esActual),
    })),

  setTwoFactorEnabled: (enabled) =>
    set((state) => ({
      usuario: state.usuario
        ? { ...state.usuario, twoFactorEnabled: enabled }
        : null,
    })),

  setTextoGrande: (enabled) => {
    set({ textoGrande: enabled });
    saveUiPrefs({
      idioma: 'es-EC',
      textoGrande: enabled,
      altoContraste: get().altoContraste,
    });
  },
  setAltoContraste: (enabled) => {
    set({ altoContraste: enabled });
    saveUiPrefs({
      idioma: 'es-EC',
      textoGrande: get().textoGrande,
      altoContraste: enabled,
    });
  },

  clearError: () => set({ error: null }),
}));
