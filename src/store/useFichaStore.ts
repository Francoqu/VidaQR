import { create } from 'zustand';
import {
  MOCK_FICHA,
  MOCK_HISTORIAL,
  MOCK_PRIVACIDAD,
  MOCK_QR_INFO,
} from '../mocks/fichaMock';
import {
  generateQr,
  regenerateQr,
  saveFicha,
  updatePrivacidad,
} from '../services/fichaService';
import {
  generarResumenPriorizado,
  type ResumenPriorizadoItem,
} from '../services/iaService';
import { deactivateQr } from '../services/qrService';
import type {
  AccesoHistorial,
  Alergia,
  CaducidadCodigo,
  CampoPrivacidadKey,
  ContactoEmergencia,
  FichaMedica,
  Medicamento,
  PrivacidadConfig,
  QrInfo,
  Usuario,
} from '../types/ficha';

function generateReadableCode(length = 8): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export const PRIVACY_NOTICE_VERSION = 'v1.0-EC-2026';
const DRAFT_STORAGE_KEY = 'vidaqr_draft_v1';

export interface ConsentRecord {
  accepted: boolean;
  acceptedAt: string | null;
  version: string;
}

interface PersistedDraft {
  ficha?: FichaMedica;
  draftStepNumber?: number;
  consentRecord?: ConsentRecord;
}

function loadDraft(): PersistedDraft {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PersistedDraft;
  } catch {
    return {};
  }
}

function saveDraft(draft: PersistedDraft): void {
  if (typeof window === 'undefined') return;
  try {
    // Nunca guardar códigos de acceso sensibles en localStorage
    const sanitizedFicha = draft.ficha
      ? {
        ...draft.ficha,
        seguroMedico: {
          ...draft.ficha.seguroMedico,
          codigoAcceso: undefined,
        },
        contactosEmergencia: draft.ficha.contactosEmergencia.map((c) => ({
          ...c,
          codigoAcceso: undefined,
        })),
      }
      : undefined;
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ ...draft, ficha: sanitizedFicha })
    );
  } catch {
    // Ignore storage quota errors
  }
}

const initialDraft = loadDraft();

interface FichaState {
  consentChecked: boolean;
  consentRecord: ConsentRecord;
  usuario: Usuario | null;
  ficha: FichaMedica;
  draftStepNumber: number;
  privacidad: PrivacidadConfig;
  qrInfo: QrInfo;
  resumenPriorizado: ResumenPriorizadoItem[];
  historial: AccesoHistorial[];
  fichaConfirmada: boolean;
  isSaving: boolean;
  error: string | null;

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
  confirmAndSaveFicha: () => Promise<boolean>;
  regenerateUserQr: () => Promise<void>;
  deactivateUserQr: () => Promise<void>;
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
  resumenPriorizado: [],
  historial: structuredClone(MOCK_HISTORIAL),
  fichaConfirmada: false,
  isSaving: false,
  error: null,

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

  setUsuario: (usuario, options) =>
    set((state) => ({
      usuario,
      fichaConfirmada:
        options?.hasSavedFicha !== undefined
          ? options.hasSavedFicha
          : state.fichaConfirmada,
      ficha: usuario
        ? { ...state.ficha, nombre: usuario.nombre }
        : state.ficha,
    })),

  markEmailVerified: () =>
    set((state) => ({
      usuario: state.usuario ? { ...state.usuario, verificado: true } : null,
    })),

  logoutSession: () =>
    set({
      usuario: null,
      fichaConfirmada: false,
    }),

  setDraftStepNumber: (step) => {
    set({ draftStepNumber: step });
    saveDraft({
      ficha: get().ficha,
      draftStepNumber: step,
      consentRecord: get().consentRecord,
    });
  },

  updateFichaField: (key, value) => {
    set((state) => {
      const nextFicha = { ...state.ficha, [key]: value };
      if (key === 'contactosEmergencia' && nextFicha.contactosEmergencia[0]) {
        nextFicha.contactoEmergencia = nextFicha.contactosEmergencia[0];
      }
      saveDraft({
        ficha: nextFicha,
        draftStepNumber: state.draftStepNumber,
        consentRecord: state.consentRecord,
      });
      return { ficha: nextFicha };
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

  confirmAndSaveFicha: async () => {
    set({ isSaving: true, error: null });
    try {
      const currentFicha = get().ficha;
      const resumen = await generarResumenPriorizado(currentFicha);
      const saved = await saveFicha(currentFicha);
      const qr = await generateQr(saved.id);
      set({
        ficha: saved,
        qrInfo: qr,
        resumenPriorizado: resumen,
        fichaConfirmada: true,
        isSaving: false,
      });
      return true;
    } catch {
      set({
        error:
          'No pudimos guardar tu ficha médica. Revisa tu conexión e intenta de nuevo.',
        isSaving: false,
      });
      return false;
    }
  },

  regenerateUserQr: async () => {
    set({ isSaving: true, error: null });
    try {
      const oldShort = get().qrInfo.shortUrl;
      const newQr = await regenerateQr();
      const now = new Date();
      const hora = now.toLocaleTimeString('es-EC', {
        hour: '2-digit',
        minute: '2-digit',
      });
      set((state) => ({
        qrInfo: newQr,
        ficha: {
          ...state.ficha,
          id: newQr.id,
        },
        historial: [
          {
            id: `deact-${Date.now()}`,
            fecha: 'Hoy',
            hora,
            ubicacionAproximada: `QR anterior desactivado (${oldShort})`,
            dispositivo: 'Titular · VidaQR',
          },
          ...state.historial,
        ],
        isSaving: false,
      }));
    } catch {
      set({
        error: 'No pudimos regenerar el código QR. Intenta nuevamente.',
        isSaving: false,
      });
    }
  },

  deactivateUserQr: async () => {
    set({ isSaving: true, error: null });
    try {
      const oldQr = get().qrInfo;
      await deactivateQr(oldQr.id);
      const now = new Date();
      const hora = now.toLocaleTimeString('es-EC', {
        hour: '2-digit',
        minute: '2-digit',
      });
      set((state) => ({
        qrInfo: { ...state.qrInfo, activo: false },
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
      }));
    } catch {
      set({
        error: 'No pudimos desactivar el código QR. Intenta nuevamente.',
        isSaving: false,
      });
    }
  },

  clearError: () => set({ error: null }),
}));
