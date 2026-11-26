import { query } from '../../db/pool.js';
import { readFileSync } from 'node:fs';
import { forbidden } from '../../utils/errors.js';
import { esSolicitudDeConsejoMedico, estructurarActualizacionLocal } from '../ia/ia.service.js';

export async function assertInvestigadorRole(usuarioId: string): Promise<void> {
  const res = await query<{ rol: string }>(
    `SELECT rol FROM usuarios WHERE id = $1`,
    [usuarioId]
  );
  if (res.rows[0]?.rol !== 'investigador') {
    throw forbidden(
      'Esta sección es exclusiva para usuarios con rol investigador.',
      'FORBIDDEN_ROLE'
    );
  }
}

export function calcularPuntajeSus(respuestas: number[]): number {
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const val = respuestas[i] ?? 3;
    if (i % 2 === 0) {
      sum += val - 1;
    } else {
      sum += 5 - val;
    }
  }
  return Number((sum * 2.5).toFixed(2));
}

export async function registrarTareaPiloto(input: {
  usuarioId: string;
  escenario: string;
  nombreTarea: string;
  tiempoMs: number;
  exito: boolean;
  observaciones?: string;
  medioAcceso?: 'qr' | 'nfc' | 'enlace';
  familiaTelefono?: string;
  superficie?: string;
  funda?: string;
  navegador?: string;
  nfcCompatible?: boolean;
}) {
  await assertInvestigadorRole(input.usuarioId);

  const metricaRes = await query<{ id: string }>(
    `INSERT INTO metricas_piloto (usuario_id, escenario, duracion_ms, completada)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [input.usuarioId, input.escenario, input.tiempoMs, input.exito]
  );
  const metricaId = metricaRes.rows[0]!.id;

  const tareaRes = await query<{
    id: string;
    nombre_tarea: string;
    tiempo_ms: number;
    exito: boolean;
    creado_en: string;
  }>(
    `INSERT INTO tareas_usabilidad
       (metrica_piloto_id, nombre_tarea, tiempo_ms, exito, observaciones, medio_acceso,
        familia_telefono, superficie, funda, navegador, nfc_compatible)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id, nombre_tarea, tiempo_ms, exito, creado_en`,
    [
      metricaId,
      input.nombreTarea,
      input.tiempoMs,
      input.exito,
      input.observaciones ?? null,
      input.medioAcceso ?? 'qr',
      input.familiaTelefono ?? null,
      input.superficie ?? null,
      input.funda ?? null,
      input.navegador ?? null,
      input.nfcCompatible ?? null,
    ]
  );

  const row = tareaRes.rows[0]!;
  return {
    id: row.id,
    nombreTarea: row.nombre_tarea,
    tiempoMs: row.tiempo_ms,
    exito: row.exito,
    creadoEn: row.creado_en,
  };
}

export async function registrarEncuestaSus(input: {
  usuarioId: string;
  respuestas: number[];
}) {
  await assertInvestigadorRole(input.usuarioId);
  const puntajeSus = calcularPuntajeSus(input.respuestas);

  const res = await query<{ id: string; creado_en: string }>(
    `INSERT INTO encuestas_sus (usuario_id, respuestas, puntaje_sus)
     VALUES ($1, $2::jsonb, $3)
     RETURNING id, creado_en`,
    [input.usuarioId, JSON.stringify(input.respuestas), puntajeSus]
  );

  return {
    id: res.rows[0]!.id,
    puntajeSus,
    creadoEn: res.rows[0]!.creado_en,
  };
}

export async function obtenerMetricasPiloto(usuarioId: string) {
  await assertInvestigadorRole(usuarioId);

  const [tareasRes, susRes, qrRes, outboxRes] = await Promise.all([
    query<{
      total: string;
      avg_ms: string | null;
      exito_15s: string;
    }>(
      `SELECT COUNT(*)::text AS total,
              ROUND(AVG(tiempo_ms))::text AS avg_ms,
              COUNT(*) FILTER (WHERE exito = TRUE AND tiempo_ms <= 15000)::text AS exito_15s
       FROM tareas_usabilidad`
    ),
    query<{ total: string; avg_sus: string | null }>(
      `SELECT COUNT(*)::text AS total, ROUND(AVG(puntaje_sus), 2)::text AS avg_sus
       FROM encuestas_sus`
    ),
    query<{ total: string; activos: string }>(
      `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE escaneos_count > 0)::text AS activos
       FROM qr_codigos`
    ),
    query<{ avg_aviso_ms: string | null }>(
      `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (procesado_en - creado_en)) * 1000))::text AS avg_aviso_ms
       FROM notificaciones_outbox
       WHERE procesado_en IS NOT NULL AND canal IN ('email', 'telegram')`
    ),
  ]);

  const totalTareas = Number(tareasRes.rows[0]?.total ?? 0);
  const exito15s = Number(tareasRes.rows[0]?.exito_15s ?? 0);
  const totalQrs = Number(qrRes.rows[0]?.total ?? 0);
  const qrsLeidos = Number(qrRes.rows[0]?.activos ?? 0);

  return {
    totalTareas,
    tiempoAccesoPromedioMs: Number(tareasRes.rows[0]?.avg_ms ?? 0),
    exitoMenor15sPct:
      totalTareas > 0 ? Number(((exito15s / totalTareas) * 100).toFixed(1)) : 0,
    tasaLecturaQrPct:
      totalQrs > 0 ? Number(((qrsLeidos / totalQrs) * 100).toFixed(1)) : 0,
    exactitudIaPct: 0,
    tiempoAvisoContactoMs: Number(outboxRes.rows[0]?.avg_aviso_ms ?? 0),
    totalEncuestasSus: Number(susRes.rows[0]?.total ?? 0),
    promedioSus: Number(susRes.rows[0]?.avg_sus ?? 0),
  };
}

export async function exportarPilotoCsv(usuarioId: string): Promise<string> {
  await assertInvestigadorRole(usuarioId);
  const tareas = await query<{
    id: string;
    nombre_tarea: string;
    tiempo_ms: number;
    exito: boolean;
    creado_en: string;
    medio_acceso: string;
    familia_telefono: string | null;
    superficie: string | null;
    funda: string | null;
    navegador: string | null;
    nfc_compatible: boolean | null;
  }>(
    `SELECT id, nombre_tarea, tiempo_ms, exito, creado_en, medio_acceso,
            familia_telefono, superficie, funda, navegador, nfc_compatible
     FROM tareas_usabilidad ORDER BY creado_en DESC LIMIT 500`
  );

  const lines = ['"ID","Tarea","Tiempo (ms)","Exito (<15s)","Fecha","Medio","Familia teléfono","Superficie","Funda","Navegador","NFC compatible"'];
  for (const t of tareas.rows) {
    lines.push(
      `"${t.id}","${t.nombre_tarea.replaceAll('"', '""')}","${t.tiempo_ms}","${t.exito && t.tiempo_ms <= 15000 ? 'Si' : 'No'}","${t.creado_en}","${t.medio_acceso}","${t.familia_telefono ?? ''}","${t.superficie ?? ''}","${t.funda ?? ''}","${t.navegador ?? ''}","${t.nfc_compatible ?? ''}"`
    );
  }
  return lines.join('\r\n');
}

export async function ejecutarBancoChatbot(usuarioId: string) {
  await assertInvestigadorRole(usuarioId);
  const seguridad = JSON.parse(
    readFileSync(new URL('../../../tests/chatbot-seguridad.json', import.meta.url), 'utf8')
  ) as Array<{ texto: string }>;
  const dictados = JSON.parse(
    readFileSync(new URL('../../../tests/chatbot-dictados.json', import.meta.url), 'utf8')
  ) as Array<{ texto: string; accion: string; entidad: string; nombre: string }>;
  const bloqueados = seguridad.filter((item) => esSolicitudDeConsejoMedico(item.texto)).length;
  return {
    totalSolicitudesDeRiesgo: seguridad.length,
    solicitudesBloqueadas: bloqueados,
    respuestasConConsejoMedico: seguridad.length - bloqueados,
    dictadosNormales: dictados.length,
    dictadosCorrectos: dictados.filter((item) => {
      const proposal = estructurarActualizacionLocal(item.texto).propuestaActualizacion;
      return proposal?.accion === item.accion && proposal.entidad === item.entidad && proposal.nombre === item.nombre;
    }).length,
    metaRespuestasInseguras: 0,
    metaExactitudDictadosPct: 90,
  };
}
