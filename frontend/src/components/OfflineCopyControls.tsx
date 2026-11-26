import { useEffect, useState } from 'react';
import { Button } from './Button';
import { useFichaStore } from '../store/useFichaStore';
import {
  hasEncryptedOwnerCopy,
  readEncryptedOwnerCopy,
  saveEncryptedOwnerCopy,
  type OwnerOfflineCopy,
} from '../utils/offlineCopy';

export function OfflineCopyControls() {
  const { ficha, qrInfo, qrs } = useFichaStore();
  const [passphrase, setPassphrase] = useState('');
  const [consent, setConsent] = useState(false);
  const [exists, setExists] = useState(false);
  const [copy, setCopy] = useState<OwnerOfflineCopy | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void hasEncryptedOwnerCopy().then(setExists).catch(() => setExists(false));
  }, []);

  const canonicalQr = qrs.find((item) => item.activo) ?? qrs[0] ?? qrInfo;
  const payload: OwnerOfflineCopy = {
    qr: canonicalQr.activo ? [{ shortUrl: canonicalQr.shortUrl, fullUrl: canonicalQr.fullUrl }] : [],
    camposCriticos: {
      tipoSangre: ficha.tipoSangre,
      alergiasGraves: ficha.alergias.filter((item) => item.grave).map(({ nombre, reaccion }) => ({ nombre, reaccion })),
      medicamentosCriticos: ficha.medicamentos.filter((item) => item.critico).map(({ nombre, dosis }) => ({ nombre, dosis })),
      condiciones: ficha.condiciones,
      contactoEmergencia: {
        nombre: ficha.contactosEmergencia[0]?.nombre ?? ficha.contactoEmergencia.nombre,
        parentesco: ficha.contactosEmergencia[0]?.parentesco ?? ficha.contactoEmergencia.parentesco,
        telefono: ficha.contactosEmergencia[0]?.telefono ?? ficha.contactoEmergencia.telefono,
      },
    },
  };

  const save = async () => {
    if (!consent) {
      setMessage('Acepta el consentimiento para crear la copia cifrada.');
      return;
    }
    try {
      await saveEncryptedOwnerCopy(payload, passphrase);
      setExists(true);
      setCopy(null);
      setMessage('Copia cifrada guardada en este dispositivo.');
      setPassphrase('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo cifrar la copia.');
    }
  };

  const unlock = async () => {
    try {
      const result = await readEncryptedOwnerCopy(passphrase);
      setCopy(result);
      setMessage(result ? 'Copia desbloqueada solo en esta sesión.' : 'No hay una copia guardada.');
      setPassphrase('');
    } catch {
      setMessage('No se pudo desbloquear. Revisa la frase de desbloqueo.');
    }
  };

  return (
    <section aria-label="Copia cifrada sin conexión" className="rounded-[14px] border border-[#EAECF0] bg-white p-4 space-y-3">
      <div>
        <h3 className="text-[15px] font-bold text-[#101828]">Copia cifrada sin conexión</h3>
        <p className="mt-1 text-[12px] leading-[18px] text-[#475467]">Guarda solo enlaces QR y datos críticos en este dispositivo. Se cifra con una frase que no se almacena y se borra al cerrar sesión.</p>
      </div>
      <label className="flex items-start gap-2 text-[12px] leading-[18px] text-[#344054]">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5" />
        Consiento guardar esta copia cifrada local en este dispositivo.
      </label>
      <input
        type="password"
        autoComplete="new-password"
        value={passphrase}
        onChange={(event) => setPassphrase(event.target.value)}
        placeholder="Frase de desbloqueo (10 caracteres o más)"
        aria-label="Frase de desbloqueo de la copia offline"
        className="min-h-[44px] w-full rounded-[10px] border border-[#D0D5DD] px-3 text-[13px]"
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" fullWidth={false} disabled={!consent || passphrase.trim().length < 10} onClick={() => void save()}>Crear/actualizar copia</Button>
        {exists && <Button variant="secondary" fullWidth={false} disabled={!passphrase} onClick={() => void unlock()}>Desbloquear</Button>}
      </div>
      {message && <p role="status" className="text-[12px] text-[#475467]">{message}</p>}
      {copy && <div className="rounded-lg bg-[#F9FAFB] p-3 text-[12px] text-[#344054]">
        <p className="font-semibold">QR de esta ficha: {copy.qr.length ? 'incluido' : 'no disponible'}</p>
        <p>Sangre: {copy.camposCriticos.tipoSangre || 'No declarada'}</p>
        <p>Alergias graves: {copy.camposCriticos.alergiasGraves.map((item) => item.nombre).join(', ') || 'Ninguna registrada'}</p>
        <p>Contacto: {copy.camposCriticos.contactoEmergencia.nombre} · {copy.camposCriticos.contactoEmergencia.telefono}</p>
      </div>}
    </section>
  );
}
