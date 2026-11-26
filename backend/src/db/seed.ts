import path from 'node:path';
import { fileURLToPath } from 'node:url';
import argon2 from 'argon2';
import { encryptField, encryptJsonField, hashIp, sha256Hex } from '../utils/crypto.js';
import { closePool, withTransaction } from './pool.js';

const __filename = fileURLToPath(import.meta.url);

export async function runSeed(): Promise<void> {
  const demoEmail = 'maria@demo.com';
  const passwordHash = await argon2.hash('Demo1234', {
    type: argon2.argon2id,
  });

  await withTransaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      'SELECT id FROM usuarios WHERE LOWER(correo) = LOWER($1)',
      [demoEmail]
    );
    if (existing.rowCount && existing.rowCount > 0) {
      return;
    }

    const userRes = await client.query<{ id: string }>(
      `INSERT INTO usuarios (nombre, correo, password_hash, verificado)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      ['María Fernanda Torres', demoEmail, passwordHash]
    );
    const usuarioId = userRes.rows[0]!.id;

    await client.query(
      `INSERT INTO consentimientos (usuario_id, version_aviso, aceptado, ip_hash)
       VALUES ($1, $2, TRUE, $3)`,
      [usuarioId, 'v1.0-EC-2026', hashIp('127.0.0.1')]
    );

    await client.query(
      `INSERT INTO ajustes_usuario (usuario_id, notificar_escaneo, recordatorio_revision_meses, idioma)
       VALUES ($1, TRUE, 6, 'es-EC')`,
      [usuarioId]
    );

    const perfilRes = await client.query<{ id: string }>(
      `INSERT INTO perfiles (usuario_id, nombre, es_principal, parentesco_titular)
       VALUES ($1, $2, TRUE, 'Titular')
       RETURNING id`,
      [usuarioId, 'María Fernanda Torres']
    );
    const perfilId = perfilRes.rows[0]!.id;

    const fichaRes = await client.query<{ id: string }>(
      `INSERT INTO fichas (
        perfil_id,
        tipo_sangre_cifrado,
        alergias_cifrado,
        medicamentos_cifrado,
        condiciones_cifrado,
        seguro_aseguradora_cifrado,
        seguro_poliza_cifrado,
        seguro_declarado,
        proxima_revision_meses
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, 6)
      RETURNING id`,
      [
        perfilId,
        encryptField('O+'),
        encryptJsonField([
          {
            nombre: 'Penicilina',
            reaccion: 'dificultad para respirar',
            gravedad: 'grave',
            grave: true,
          },
        ]),
        encryptJsonField([
          {
            nombre: 'Metformina',
            dosis: '850 mg',
            frecuencia: 'todos los días',
          },
        ]),
        encryptJsonField(['Diabetes tipo 2']),
        encryptField('Salud S.A.'),
        encryptField('000123'),
      ]
    );
    const fichaId = fichaRes.rows[0]!.id;

    await client.query(
      `INSERT INTO config_privacidad (ficha_id) VALUES ($1)`,
      [fichaId]
    );

    const contactoRes = await client.query<{ id: string }>(
      `INSERT INTO contactos_emergencia (
        ficha_id, orden_prioridad, nombre, parentesco, telefono_cifrado,
        canal_tipo, canal_destino_cifrado, canal_estado, consentimiento_estado
      ) VALUES ($1, 1, $2, $3, $4, 'telegram', $5, 'vinculado', 'aceptado')
      RETURNING id`,
      [
        fichaId,
        'Carlos Torres',
        'esposo',
        encryptField('+593 99 123 4567'),
        encryptField('@carlostorres'),
      ]
    );
    const contactoId = contactoRes.rows[0]!.id;

    await client.query(
      `INSERT INTO codigos_acceso (ficha_id, contacto_id, codigo_hash, codigo_mascarado, caducidad)
       VALUES ($1, $2, $3, 'VQ7K****', '30d')`,
      [fichaId, contactoId, sha256Hex('VQ7K4M9P')]
    );

    await client.query(
      `INSERT INTO qr_codigos (perfil_id, codigo_corto, etiqueta, tipo, activo)
       VALUES
         ($1, 'k7Xp9mQ2wR8tYvN4cB6zL1', 'Billetera principal', 'billetera', TRUE),
         ($1, 'mP4nK8xQ2wR7tYvN9cB3zA2', 'Casco rojo', 'casco', TRUE)`,
      [perfilId]
    );
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runSeed()
    .then(async () => {
      console.log('Seed completado correctamente (usuario demo: maria@demo.com).');
      await closePool();
    })
    .catch(async (err) => {
      console.error('Error al ejecutar seed:', err);
      await closePool();
      process.exit(1);
    });
}
