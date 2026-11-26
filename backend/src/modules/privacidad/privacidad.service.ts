import { query, withTransaction } from '../../db/pool.js';
import {
  assertPerfilOwnership,
  ensureFichaForPerfil,
  getActivePerfilId,
} from '../perfiles/perfiles.service.js';

export type CampoPrivacidadKey =
  | 'tipoSangre'
  | 'alergias'
  | 'medicamentos'
  | 'condiciones'
  | 'contactoEmergencia'
  | 'seguroMedico'
  | 'dispositivosMedicos'
  | 'donanteOrganos'
  | 'instruccionesRescatista'
  | 'cedula'
  | 'foto'
  | 'edad'
  | 'fechaNacimiento';

export interface CampoPrivacidadConfig {
  key: CampoPrivacidadKey;
  titulo: string;
  visible: boolean;
  soloConCodigo: boolean;
}

export type ConfigPrivacidad = Record<CampoPrivacidadKey, CampoPrivacidadConfig>;

interface PrivacidadRow {
  ficha_id: string;
  tipo_sangre_visible: boolean;
  alergias_visible: boolean;
  medicamentos_visible: boolean;
  condiciones_visible: boolean;
  contacto_emergencia_visible: boolean;
  seguro_medico_visible: boolean;
  seguro_solo_con_codigo: boolean;
  dispositivos_medicos_visible: boolean;
  donante_organos_visible: boolean;
  instrucciones_rescatista_visible: boolean;
  cedula_visible?: boolean;
  foto_visible?: boolean;
  edad_visible?: boolean;
  fecha_nacimiento_visible?: boolean;
}

function rowToConfig(row: PrivacidadRow): ConfigPrivacidad {
  return {
    tipoSangre: {
      key: 'tipoSangre',
      titulo: 'Tipo de sangre',
      visible: row.tipo_sangre_visible,
      soloConCodigo: !row.tipo_sangre_visible,
    },
    alergias: {
      key: 'alergias',
      titulo: 'Alergias',
      visible: row.alergias_visible,
      soloConCodigo: !row.alergias_visible,
    },
    medicamentos: {
      key: 'medicamentos',
      titulo: 'Medicamentos',
      visible: row.medicamentos_visible,
      soloConCodigo: !row.medicamentos_visible,
    },
    condiciones: {
      key: 'condiciones',
      titulo: 'Condiciones médicas',
      visible: row.condiciones_visible,
      soloConCodigo: !row.condiciones_visible,
    },
    contactoEmergencia: {
      key: 'contactoEmergencia',
      titulo: 'Contacto de emergencia',
      visible: row.contacto_emergencia_visible,
      soloConCodigo: !row.contacto_emergencia_visible,
    },
    seguroMedico: {
      key: 'seguroMedico',
      titulo: 'Seguro médico',
      visible: row.seguro_medico_visible,
      soloConCodigo: row.seguro_solo_con_codigo || !row.seguro_medico_visible,
    },
    dispositivosMedicos: {
      key: 'dispositivosMedicos',
      titulo: 'Dispositivos médicos',
      visible: row.dispositivos_medicos_visible,
      soloConCodigo: !row.dispositivos_medicos_visible,
    },
    donanteOrganos: {
      key: 'donanteOrganos',
      titulo: 'Donante de órganos',
      visible: row.donante_organos_visible,
      soloConCodigo: !row.donante_organos_visible,
    },
    instruccionesRescatista: {
      key: 'instruccionesRescatista',
      titulo: 'Instrucciones para el rescatista',
      visible: row.instrucciones_rescatista_visible,
      soloConCodigo: !row.instrucciones_rescatista_visible,
    },
    cedula: {
      key: 'cedula',
      titulo: 'Cédula',
      visible: Boolean(row.cedula_visible),
      soloConCodigo: !Boolean(row.cedula_visible),
    },
    foto: {
      key: 'foto',
      titulo: 'Foto',
      visible: Boolean(row.foto_visible),
      soloConCodigo: !Boolean(row.foto_visible),
    },
    edad: {
      key: 'edad',
      titulo: 'Edad',
      visible: Boolean(row.edad_visible),
      soloConCodigo: !Boolean(row.edad_visible),
    },
    fechaNacimiento: {
      key: 'fechaNacimiento',
      titulo: 'Fecha de nacimiento',
      visible: Boolean(row.fecha_nacimiento_visible),
      soloConCodigo: !Boolean(row.fecha_nacimiento_visible),
    },
  };
}

export async function getPrivacidad(
  usuarioId: string,
  perfilIdInput?: string
): Promise<ConfigPrivacidad> {
  const perfilId = perfilIdInput ?? (await getActivePerfilId(usuarioId));
  await assertPerfilOwnership(perfilId, usuarioId);

  const fichaId = await withTransaction(async (client) => {
    const pRes = await client.query<{ nombre: string }>(
      `SELECT nombre FROM perfiles WHERE id = $1`,
      [perfilId]
    );
    return ensureFichaForPerfil(client, perfilId, pRes.rows[0]!.nombre);
  });

  const res = await query<PrivacidadRow>(
    `SELECT * FROM config_privacidad WHERE ficha_id = $1`,
    [fichaId]
  );
  return rowToConfig(res.rows[0]!);
}

export async function updatePrivacidad(
  usuarioId: string,
  input: Partial<Record<CampoPrivacidadKey, { visible: boolean; soloConCodigo?: boolean }>>,
  perfilIdInput?: string
): Promise<ConfigPrivacidad> {
  const perfilId = perfilIdInput ?? (await getActivePerfilId(usuarioId));
  await assertPerfilOwnership(perfilId, usuarioId);

  const current = await getPrivacidad(usuarioId, perfilId);
  const fichaRes = await query<{ id: string }>(
    `SELECT id FROM fichas WHERE perfil_id = $1`,
    [perfilId]
  );
  const fichaId = fichaRes.rows[0]!.id;

  const next = {
    tipoSangre: input.tipoSangre?.visible ?? current.tipoSangre.visible,
    alergias: input.alergias?.visible ?? current.alergias.visible,
    medicamentos: input.medicamentos?.visible ?? current.medicamentos.visible,
    condiciones: input.condiciones?.visible ?? current.condiciones.visible,
    contactoEmergencia:
      input.contactoEmergencia?.visible ?? current.contactoEmergencia.visible,
    seguroMedico: input.seguroMedico?.visible ?? current.seguroMedico.visible,
    seguroSoloConCodigo:
      input.seguroMedico?.soloConCodigo ?? current.seguroMedico.soloConCodigo,
    dispositivosMedicos:
      input.dispositivosMedicos?.visible ?? current.dispositivosMedicos.visible,
    donanteOrganos:
      input.donanteOrganos?.visible ?? current.donanteOrganos.visible,
    instruccionesRescatista:
      input.instruccionesRescatista?.visible ??
      current.instruccionesRescatista.visible,
    cedula: input.cedula?.visible ?? current.cedula.visible,
    foto: input.foto?.visible ?? current.foto.visible,
    edad: input.edad?.visible ?? current.edad.visible,
    fechaNacimiento:
      input.fechaNacimiento?.visible ?? current.fechaNacimiento.visible,
  };

  const res = await query<PrivacidadRow>(
    `UPDATE config_privacidad
     SET tipo_sangre_visible = $1,
         alergias_visible = $2,
         medicamentos_visible = $3,
         condiciones_visible = $4,
         contacto_emergencia_visible = $5,
         seguro_medico_visible = $6,
         seguro_solo_con_codigo = $7,
         dispositivos_medicos_visible = $8,
         donante_organos_visible = $9,
         instrucciones_rescatista_visible = $10,
         cedula_visible = $11,
         foto_visible = $12,
         edad_visible = $13,
         fecha_nacimiento_visible = $14,
         actualizado_en = now()
     WHERE ficha_id = $15
     RETURNING *`,
    [
      next.tipoSangre,
      next.alergias,
      next.medicamentos,
      next.condiciones,
      next.contactoEmergencia,
      next.seguroMedico,
      next.seguroSoloConCodigo,
      next.dispositivosMedicos,
      next.donanteOrganos,
      next.instruccionesRescatista,
      next.cedula,
      next.foto,
      next.edad,
      next.fechaNacimiento,
      fichaId,
    ]
  );

  return rowToConfig(res.rows[0]!);
}
