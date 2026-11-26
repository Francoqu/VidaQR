const DB_NAME = 'vidaqr-offline-owner';
const STORE_NAME = 'encrypted-copy';
const COPY_KEY = 'owner';

export interface OwnerOfflineCopy {
  qr: Array<{ shortUrl: string; fullUrl: string }>;
  camposCriticos: {
    tipoSangre: string;
    alergiasGraves: Array<{ nombre: string; reaccion?: string }>;
    medicamentosCriticos: Array<{ nombre: string; dosis?: string }>;
    condiciones: string[];
    contactoEmergencia: { nombre: string; parentesco: string; telefono: string };
  };
}

interface EncryptedRecord {
  salt: ArrayBuffer;
  iv: ArrayBuffer;
  ciphertext: ArrayBuffer;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt.buffer, iterations: 310_000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function saveEncryptedOwnerCopy(copy: OwnerOfflineCopy, passphrase: string): Promise<void> {
  if (passphrase.trim().length < 10) throw new Error('Usa una frase de al menos 10 caracteres.');
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const key = await deriveKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(copy))
  );
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ salt: salt.buffer, iv: iv.buffer, ciphertext }, COPY_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function readEncryptedOwnerCopy(passphrase: string): Promise<OwnerOfflineCopy | null> {
  const db = await openDb();
  const record = await new Promise<EncryptedRecord | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(COPY_KEY);
    request.onsuccess = () => resolve(request.result as EncryptedRecord | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  if (!record) return null;
  const key = await deriveKey(passphrase, new Uint8Array(record.salt));
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(record.iv) }, key, record.ciphertext
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as OwnerOfflineCopy;
}

export async function hasEncryptedOwnerCopy(): Promise<boolean> {
  const db = await openDb();
  const record = await new Promise<boolean>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).count(COPY_KEY);
    request.onsuccess = () => resolve(request.result > 0);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return record;
}

export async function deleteEncryptedOwnerCopy(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}
