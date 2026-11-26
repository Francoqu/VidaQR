import argon2 from 'argon2';
import PDFDocument from 'pdfkit';
import { query, withTransaction } from '../../db/pool.js';
import {
  decryptField,
  decryptJsonField,
  encryptField,
  encryptJsonField,
  generateReadableCode,
} from '../../utils/crypto.js';
import { unauthorized } from '../../utils/errors.js';
import {
  assertPerfilOwnership,
  ensureFichaForPerfil,
  getActivePerfilId,
} from '../perfiles/perfiles.service.js';
import { enviarInvitacionesPendientes } from '../contactos/contactos.service.js';
import type { z } from 'zod';
import type { saveFichaSchema } from './fichas.schemas.js';

export type SaveFichaInput = z.infer<typeof saveFichaSchema>;

export interface ResumenPriorizadoItem {
  categoria:
    | 'alergias_graves'
    | 'sangre'
    | 'condiciones'
    | 'dispositivos'
    | 'medicamentos'
    | 'instrucciones'
    | 'contacto';
  etiqueta: string;
  valor: string;
  critico: boolean;
}

export interface FichaCompleta {
  id: string;
  perfilId: string;
  nombre: string;
  tipoSangre: string;
  alergias: Array<{
    nombre: string;
    reaccion?: string;
    gravedad: 'leve' | 'moderada' | 'grave';
    grave: boolean;
  }>;
  medicamentos: Array<{
    nombre: string;
    dosis?: string;
    frecuencia?: string;
  }>;
  condiciones: string[];
  seguroMedico: {
    aseguradora: string;
    poliza: string;
    declarado: boolean;
  };
  dispositivosMedicos: Array<{
    nombre: string;
    tipo?: string;
    ubicacion?: string;
    notas?: string;
  }>;
  donanteOrganos: 'si' | 'no' | 'no_declarado';
  instruccionesRescatista: string;
  idiomaPreferido: 'es-EC' | 'en';
  proximaRevisionEnMeses: 3 | 6 | 12;
  confirmada: boolean;
  confirmadaEn: string | null;
  tieneCambiosSinPublicar?: boolean;
  resumenPriorizado: ResumenPriorizadoItem[];
  actualizadaEn: string;
}

interface FichaRow {
  id: string;
  perfil_id: string;
  nombre_cifrado: string | null;
  tipo_sangre_cifrado: string | null;
  alergias_cifrado: string | null;
  medicamentos_cifrado: string | null;
  condiciones_cifrado: string | null;
  dispositivos_medicos_cifrado: string | null;
  donante_organos: 'si' | 'no' | 'no_declarado';
  instrucciones_rescatista_cifrado: string | null;
  seguro_aseguradora_cifrado: string | null;
  seguro_poliza_cifrado: string | null;
  seguro_declarado: boolean;
  idioma_preferido: 'es-EC' | 'en';
  proxima_revision_meses: 3 | 6 | 12;
  confirmada: boolean;
  confirmada_en: string | null;
  borrador_cifrado?: string | null;
  borrador_paso?: number | null;
  publicada_cifrada?: string | null;
  tiene_cambios_sin_publicar?: boolean | null;
  resumen_priorizado_cifrado: string | null;
  actualizada_en: string;
}

function decryptOrDefault(value: string | null, fallback = 'No declarado'): string {
  if (!value) return fallback;
  const dec = decryptField(value).trim();
  return dec.length > 0 ? dec : fallback;
}

function decryptJsonOrDefault<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  return decryptJsonField<T>(value);
}

function rowToFicha(row: FichaRow, perfilNombre: string): FichaCompleta {
  return {
    id: row.id,
    perfilId: row.perfil_id,
    nombre: decryptOrDefault(row.nombre_cifrado, perfilNombre || 'No declarado'),
    tipoSangre: decryptOrDefault(row.tipo_sangre_cifrado, 'No declarado'),
    alergias: decryptJsonOrDefault(row.alergias_cifrado, []),
    medicamentos: decryptJsonOrDefault(row.medicamentos_cifrado, []),
    condiciones: decryptJsonOrDefault(row.condiciones_cifrado, []),
    seguroMedico: {
      aseguradora: decryptOrDefault(row.seguro_aseguradora_cifrado, 'No declarado'),
      poliza: decryptOrDefault(row.seguro_poliza_cifrado, 'No declarado'),
      declarado: row.seguro_declarado,
    },
    dispositivosMedicos: decryptJsonOrDefault(row.dispositivos_medicos_cifrado, []),
    donanteOrganos: row.donante_organos,
    instruccionesRescatista: decryptOrDefault(
      row.instrucciones_rescatista_cifrado,
      'No declarado'
    ),
    idiomaPreferido: row.idioma_preferido,
    proximaRevisionEnMeses: row.proxima_revision_meses,
    confirmada: row.confirmada,
    confirmadaEn: row.confirmada_en,
    tieneCambiosSinPublicar: Boolean(row.tiene_cambios_sin_publicar),
    resumenPriorizado: decryptJsonOrDefault(row.resumen_priorizado_cifrado, []),
    actualizadaEn: row.actualizada_en,
  };
}

async function resolveFichaRow(
  usuarioId: string,
  perfilIdInput?: string
): Promise<{ row: FichaRow; perfilNombre: string }> {
  const perfilId = perfilIdInput ?? (await getActivePerfilId(usuarioId));
  const perfil = await assertPerfilOwnership(perfilId, usuarioId);

  const fichaId = await withTransaction((client) =>
    ensureFichaForPerfil(client, perfilId, perfil.nombre)
  );

  const res = await query<FichaRow>(`SELECT * FROM fichas WHERE id = $1`, [fichaId]);
  return { row: res.rows[0]!, perfilNombre: perfil.nombre };
}

export async function getFicha(
  usuarioId: string,
  perfilIdInput?: string
): Promise<FichaCompleta> {
  const { row, perfilNombre } = await resolveFichaRow(usuarioId, perfilIdInput);
  return rowToFicha(row, perfilNombre);
}

export async function saveFicha(
  usuarioId: string,
  input: SaveFichaInput,
  perfilIdInput?: string
): Promise<FichaCompleta> {
  const { row, perfilNombre } = await resolveFichaRow(usuarioId, perfilIdInput);

  const nombreVal = input.nombre?.trim() || perfilNombre || 'No declarado';
  const sangreVal = input.tipoSangre?.trim() || 'No declarado';
  const instruccionesVal = input.instruccionesRescatista?.trim() || 'No declarado';

  // Si la ficha ya fue confirmada, las ediciones quedan en borrador sin alterar la versión pública
  if (row.confirmada) {
    const draftPayload: SaveFichaInput = {
      ...input,
      nombre: nombreVal,
      tipoSangre: sangreVal,
      instruccionesRescatista: instruccionesVal,
    };
    const updatedDraft = await query<FichaRow>(
      `UPDATE fichas
       SET borrador_cifrado = $1,
           tiene_cambios_sin_publicar = TRUE,
           actualizada_en = now()
       WHERE id = $2
       RETURNING *`,
      [encryptJsonField(draftPayload), row.id]
    );
    const savedRow = updatedDraft.rows[0]!;
    return {
      ...rowToFicha(savedRow, perfilNombre),
      nombre: nombreVal,
      tipoSangre: sangreVal,
      alergias: input.alergias,
      medicamentos: input.medicamentos,
      condiciones: input.condiciones,
      dispositivosMedicos: input.dispositivosMedicos,
      donanteOrganos: input.donanteOrganos,
      instruccionesRescatista: instruccionesVal,
      seguroMedico: {
        aseguradora: input.seguroMedico.aseguradora || 'No declarado',
        poliza: input.seguroMedico.poliza || 'No declarado',
        declarado: input.seguroMedico.declarado,
      },
      idiomaPreferido: input.idiomaPreferido,
      proximaRevisionEnMeses: input.proximaRevisionEnMeses,
      tieneCambiosSinPublicar: true,
    };
  }

  const updated = await query<FichaRow>(
    `UPDATE fichas
     SET nombre_cifrado = $1,
         tipo_sangre_cifrado = $2,
         alergias_cifrado = $3,
         medicamentos_cifrado = $4,
         condiciones_cifrado = $5,
         dispositivos_medicos_cifrado = $6,
         donante_organos = $7,
         instrucciones_rescatista_cifrado = $8,
         seguro_aseguradora_cifrado = $9,
         seguro_poliza_cifrado = $10,
         seguro_declarado = $11,
         idioma_preferido = $12,
         proxima_revision_meses = $13,
         tiene_cambios_sin_publicar = FALSE,
         actualizada_en = now()
     WHERE id = $14
     RETURNING *`,
    [
      encryptField(nombreVal),
      encryptField(sangreVal),
      encryptJsonField(input.alergias),
      encryptJsonField(input.medicamentos),
      encryptJsonField(input.condiciones),
      encryptJsonField(input.dispositivosMedicos),
      input.donanteOrganos,
      encryptField(instruccionesVal),
      encryptField(input.seguroMedico.aseguradora || 'No declarado'),
      encryptField(input.seguroMedico.poliza || 'No declarado'),
      input.seguroMedico.declarado,
      input.idiomaPreferido,
      input.proximaRevisionEnMeses,
      row.id,
    ]
  );

  if (input.documentoExtranjero !== undefined) {
    await query(
      `UPDATE perfiles SET documento_extranjero_cifrado = $1, actualizado_en = now() WHERE id = $2`,
      [
        input.documentoExtranjero.trim()
          ? encryptField(input.documentoExtranjero.trim())
          : null,
        row.perfil_id,
      ]
    );
  }

  return rowToFicha(updated.rows[0]!, perfilNombre);
}

export async function getBorrador(
  usuarioId: string,
  perfilIdInput?: string
): Promise<{ paso: number; datos: Record<string, unknown> | null }> {
  const { row } = await resolveFichaRow(usuarioId, perfilIdInput);
  if (!row.borrador_cifrado) {
    return { paso: row.borrador_paso ?? 0, datos: null };
  }
  return {
    paso: row.borrador_paso ?? 1,
    datos: decryptJsonField<Record<string, unknown>>(row.borrador_cifrado),
  };
}

export async function saveBorrador(
  usuarioId: string,
  paso: number,
  datos: Record<string, unknown>,
  perfilIdInput?: string
): Promise<{ guardado: boolean; paso: number }> {
  const { row } = await resolveFichaRow(usuarioId, perfilIdInput);

  await query(
    `UPDATE fichas
     SET borrador_cifrado = $1,
         borrador_paso = $2,
         actualizada_en = now()
     WHERE id = $3`,
    [encryptJsonField(datos), paso, row.id]
  );

  return { guardado: true, paso };
}

export async function confirmarFicha(
  usuarioId: string,
  perfilIdInput?: string,
  input?: SaveFichaInput
): Promise<FichaCompleta> {
  const { row: initialRow, perfilNombre } = await resolveFichaRow(
    usuarioId,
    perfilIdInput
  );

  const updated = await withTransaction(async (client) => {
    let row = initialRow;
    const sourceData: SaveFichaInput | null =
      input ??
      (row.tiene_cambios_sin_publicar && row.borrador_cifrado
        ? decryptJsonField<SaveFichaInput>(row.borrador_cifrado)
        : null);

    if (sourceData) {
      const nombreVal = sourceData.nombre?.trim() || perfilNombre || 'No declarado';
      const sangreVal = sourceData.tipoSangre?.trim() || 'No declarado';
      const instruccionesVal =
        sourceData.instruccionesRescatista?.trim() || 'No declarado';
      const applied = await client.query<FichaRow>(
        `UPDATE fichas
         SET nombre_cifrado = $1,
             tipo_sangre_cifrado = $2,
             alergias_cifrado = $3,
             medicamentos_cifrado = $4,
             condiciones_cifrado = $5,
             dispositivos_medicos_cifrado = $6,
             donante_organos = $7,
             instrucciones_rescatista_cifrado = $8,
             seguro_aseguradora_cifrado = $9,
             seguro_poliza_cifrado = $10,
             seguro_declarado = $11,
             idioma_preferido = $12,
             proxima_revision_meses = $13,
             actualizada_en = now()
         WHERE id = $14
         RETURNING *`,
        [
          encryptField(nombreVal),
          encryptField(sangreVal),
          encryptJsonField(sourceData.alergias ?? []),
          encryptJsonField(sourceData.medicamentos ?? []),
          encryptJsonField(sourceData.condiciones ?? []),
          encryptJsonField(sourceData.dispositivosMedicos ?? []),
          sourceData.donanteOrganos ?? 'no_declarado',
          encryptField(instruccionesVal),
          encryptField(sourceData.seguroMedico?.aseguradora || 'No declarado'),
          encryptField(sourceData.seguroMedico?.poliza || 'No declarado'),
          Boolean(sourceData.seguroMedico?.declarado),
          sourceData.idiomaPreferido ?? 'es-EC',
          sourceData.proximaRevisionEnMeses ?? 6,
          row.id,
        ]
      );
      row = applied.rows[0]!;

      if (sourceData.documentoExtranjero !== undefined) {
        await client.query(
          `UPDATE perfiles SET documento_extranjero_cifrado = $1, actualizado_en = now() WHERE id = $2`,
          [
            sourceData.documentoExtranjero.trim()
              ? encryptField(sourceData.documentoExtranjero.trim())
              : null,
            row.perfil_id,
          ]
        );
      }
    }

    const ficha = rowToFicha(row, perfilNombre);

    const resumen: ResumenPriorizadoItem[] = [];
    const alergiasGraves = ficha.alergias.filter((a) => a.grave);
    if (alergiasGraves.length > 0) {
      resumen.push({
        categoria: 'alergias_graves',
        etiqueta: 'Alergias graves',
        valor: alergiasGraves
          .map((a) => `${a.nombre}${a.reaccion ? ` (${a.reaccion})` : ''}`)
          .join(', '),
        critico: true,
      });
    }

    if (ficha.tipoSangre !== 'No declarado') {
      resumen.push({
        categoria: 'sangre',
        etiqueta: 'Tipo de sangre',
        valor: ficha.tipoSangre,
        critico: true,
      });
    }

    if (ficha.condiciones.length > 0) {
      resumen.push({
        categoria: 'condiciones',
        etiqueta: 'Condiciones médicas',
        valor: ficha.condiciones.join(', '),
        critico: false,
      });
    }

    if (ficha.dispositivosMedicos.length > 0) {
      resumen.push({
        categoria: 'dispositivos',
        etiqueta: 'Dispositivos médicos',
        valor: ficha.dispositivosMedicos.map((d) => d.nombre).join(', '),
        critico: true,
      });
    }

    if (ficha.medicamentos.length > 0) {
      resumen.push({
        categoria: 'medicamentos',
        etiqueta: 'Medicamentos',
        valor: ficha.medicamentos
          .map((m) => `${m.nombre}${m.dosis ? ` ${m.dosis}` : ''}`)
          .join(', '),
        critico: ficha.medicamentos.some((m) => Boolean((m as { critico?: boolean }).critico)),
      });
    }

    if (ficha.instruccionesRescatista !== 'No declarado') {
      resumen.push({
        categoria: 'instrucciones',
        etiqueta: 'Instrucciones para el rescatista',
        valor: ficha.instruccionesRescatista,
        critico: true,
      });
    }

    const contactosRes = await client.query<{
      nombre: string;
      parentesco: string;
      telefono_cifrado: string;
    }>(
      `SELECT nombre, parentesco, telefono_cifrado
       FROM contactos_emergencia
       WHERE ficha_id = $1
       ORDER BY orden_prioridad ASC
       LIMIT 1`,
      [row.id]
    );
    const c0 = contactosRes.rows[0];
    if (c0) {
      resumen.push({
        categoria: 'contacto',
        etiqueta: 'Contacto de emergencia',
        valor: `${c0.nombre} (${c0.parentesco}) · ${decryptField(c0.telefono_cifrado)}`,
        critico: false,
      });
    }

    const publishedSnapshot = {
      nombre: ficha.nombre,
      tipoSangre: ficha.tipoSangre,
      alergias: ficha.alergias,
      medicamentos: ficha.medicamentos,
      condiciones: ficha.condiciones,
      dispositivosMedicos: ficha.dispositivosMedicos,
      donanteOrganos: ficha.donanteOrganos,
      instruccionesRescatista: ficha.instruccionesRescatista,
      seguroMedico: ficha.seguroMedico,
    };

    const upd = await client.query<FichaRow>(
      `UPDATE fichas
       SET confirmada = TRUE,
           confirmada_en = now(),
           actualizada_en = now(),
           tiene_cambios_sin_publicar = FALSE,
           publicada_cifrada = $1,
           resumen_priorizado_cifrado = $2
       WHERE id = $3
       RETURNING *`,
      [encryptJsonField(publishedSnapshot), encryptJsonField(resumen), row.id]
    );

    // Crear automáticamente el primer QR (tipo billetera por defecto, editable)
    const qrCheck = await client.query<{ id: string }>(
      `SELECT id FROM qr_codigos WHERE perfil_id = $1 AND activo = TRUE LIMIT 1`,
      [row.perfil_id]
    );
    if (!qrCheck.rows[0]) {
      await client.query(
        `INSERT INTO qr_codigos (perfil_id, codigo_corto, etiqueta, tipo, activo)
         VALUES ($1, $2, 'Billetera principal', 'billetera', TRUE)`,
        [row.perfil_id, generateReadableCode(9)]
      );
    }

    // Programar recordatorio de revisión
    await client.query(
      `INSERT INTO notificaciones_outbox (usuario_id, canal, estado, titulo, mensaje)
       VALUES ($1, 'in_app', 'pendiente', $2, $3)`,
      [
        usuarioId,
        'Recordatorio de revisión programado',
        `Tu revisión periódica quedó programada cada ${ficha.proximaRevisionEnMeses} meses.`,
      ]
    );

    return upd.rows[0]!;
  });

  await enviarInvitacionesPendientes(updated.id, perfilNombre).catch(() => 0);

  return rowToFicha(updated, perfilNombre);
}

export async function exportarFichaJson(
  usuarioId: string,
  perfilIdInput?: string
): Promise<Record<string, unknown>> {
  const ficha = await getFicha(usuarioId, perfilIdInput);
  const contactosRes = await query<{
    id: string;
    orden_prioridad: number;
    nombre: string;
    parentesco: string;
    telefono_cifrado: string;
    canal_tipo: string;
    canal_estado: string;
    consentimiento_estado: string;
  }>(
    `SELECT id, orden_prioridad, nombre, parentesco, telefono_cifrado, canal_tipo, canal_estado, consentimiento_estado
     FROM contactos_emergencia WHERE ficha_id = $1 ORDER BY orden_prioridad ASC`,
    [ficha.id]
  );

  return {
    exportadoEn: new Date().toISOString(),
    ficha,
    contactos: contactosRes.rows.map((c) => ({
      id: c.id,
      ordenPrioridad: c.orden_prioridad,
      nombre: c.nombre,
      parentesco: c.parentesco,
      telefono: decryptField(c.telefono_cifrado),
      canalTipo: c.canal_tipo,
      canalEstado: c.canal_estado,
      consentimientoEstado: c.consentimiento_estado,
    })),
  };
}

export async function exportarFichaPdf(
  usuarioId: string,
  perfilIdInput?: string
): Promise<Buffer> {
  const data = await exportarFichaJson(usuarioId, perfilIdInput);
  const ficha = data.ficha as FichaCompleta;
  const contactos = data.contactos as Array<{
    ordenPrioridad: number;
    nombre: string;
    parentesco: string;
    telefono: string;
  }>;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).fillColor('#B42318').text('VidaQR — Ficha Médica de Emergencia');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#475467')
      .text(`Generado: ${new Date().toLocaleDateString('es-EC')} · Estado: ${ficha.confirmada ? 'Confirmada' : 'Borrador'}`);
    doc.moveDown(1);

    doc.fontSize(14).fillColor('#101828').text(`Titular: ${ficha.nombre}`);
    doc.fontSize(12).text(`Tipo de sangre: ${ficha.tipoSangre}`);
    doc.text(`Donante de órganos: ${ficha.donanteOrganos === 'si' ? 'Sí' : ficha.donanteOrganos === 'no' ? 'No' : 'No declarado'}`);
    doc.moveDown(0.7);

    doc.fontSize(12).fillColor('#B42318').text('Alergias');
    doc.fontSize(11).fillColor('#101828');
    if (ficha.alergias.length === 0) {
      doc.text('• No declarado');
    } else {
      ficha.alergias.forEach((a) => {
        doc.text(
          `• ${a.nombre}${a.grave ? ' [GRAVE]' : ''}${a.reaccion ? ` — ${a.reaccion}` : ''}`
        );
      });
    }
    doc.moveDown(0.6);

    doc.fontSize(12).fillColor('#101828').text('Condiciones médicas');
    doc.fontSize(11).text(ficha.condiciones.length ? ficha.condiciones.join(', ') : 'No declarado');
    doc.moveDown(0.6);

    doc.fontSize(12).text('Medicamentos');
    doc.fontSize(11);
    if (ficha.medicamentos.length === 0) {
      doc.text('• No declarado');
    } else {
      ficha.medicamentos.forEach((m) => {
        doc.text(`• ${m.nombre}${m.dosis ? ` ${m.dosis}` : ''}${m.frecuencia ? ` (${m.frecuencia})` : ''}`);
      });
    }
    doc.moveDown(0.6);

    doc.fontSize(12).text('Dispositivos médicos');
    doc.fontSize(11);
    if (ficha.dispositivosMedicos.length === 0) {
      doc.text('• No declarado');
    } else {
      ficha.dispositivosMedicos.forEach((d) => {
        doc.text(`• ${d.nombre}${d.ubicacion ? ` (${d.ubicacion})` : ''}`);
      });
    }
    doc.moveDown(0.6);

    doc.fontSize(12).text('Instrucciones para el rescatista');
    doc.fontSize(11).text(ficha.instruccionesRescatista);
    doc.moveDown(0.6);

    doc.fontSize(12).text('Contactos de emergencia');
    doc.fontSize(11);
    if (contactos.length === 0) {
      doc.text('• No declarado');
    } else {
      contactos.forEach((c) => {
        doc.text(`${c.ordenPrioridad}. ${c.nombre} (${c.parentesco}) — ${c.telefono}`);
      });
    }
    doc.moveDown(0.6);

    doc.fontSize(12).text('Seguro médico');
    doc.fontSize(11).text(
      ficha.seguroMedico.declarado
        ? `${ficha.seguroMedico.aseguradora} · Póliza ${ficha.seguroMedico.poliza}`
        : 'No declarado'
    );

    doc.end();
  });
}

export async function eliminarCuentaEnCascada(
  usuarioId: string,
  password: string
): Promise<void> {
  const userRes = await query<{ password_hash: string | null }>(
    `SELECT password_hash FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  const user = userRes.rows[0];
  if (!user || !user.password_hash) {
    throw unauthorized();
  }

  const valid = await argon2.verify(user.password_hash, password);
  if (!valid) {
    throw unauthorized(
      'Contraseña incorrecta. No se eliminó la cuenta.',
      'INVALID_CREDENTIALS'
    );
  }

  await query(`DELETE FROM usuarios WHERE id = $1`, [usuarioId]);
}
