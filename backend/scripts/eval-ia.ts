import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { estructurarLocalPorReglas } from '../src/modules/ia/ia.service.js';

interface DatasetItem {
  id: number;
  paso: number;
  texto: string;
  expected: Record<string, unknown>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runIaEvaluation(): Promise<{
  totalChecks: number;
  passedChecks: number;
  accuracyPct: number;
}> {
  const datasetPath = path.resolve(__dirname, '../tests/ia-dataset.json');
  const raw = await fs.readFile(datasetPath, 'utf8');
  const items = JSON.parse(raw) as DatasetItem[];

  let totalChecks = 0;
  let passedChecks = 0;

  for (const item of items) {
    const out = estructurarLocalPorReglas(item.texto, item.paso);
    const exp = item.expected;

    for (const [key, val] of Object.entries(exp)) {
      totalChecks += 1;
      let ok = false;

      if (key === 'nombre') {
        ok = out.nombre === val;
      } else if (key === 'tipoSangre') {
        ok = out.tipoSangre === val;
      } else if (key === 'alergia') {
        ok = Boolean(out.alergias?.some((a) => a.nombre === val));
      } else if (key === 'grave') {
        ok = Boolean(out.alergias?.some((a) => a.grave === val));
      } else if (key === 'medicamento') {
        ok = Boolean(out.medicamentos?.some((m) => m.nombre === val));
      } else if (key === 'dosis') {
        ok = Boolean(
          out.medicamentos?.some(
            (m) => m.dosis?.toLowerCase() === String(val).toLowerCase()
          )
        );
      } else if (key === 'sinMedicamentos') {
        ok = !out.medicamentos || out.medicamentos.length === 0;
      } else if (key === 'condicion') {
        ok = Boolean(out.condiciones?.includes(String(val)));
      } else if (key === 'sinCondiciones') {
        ok = !out.condiciones || out.condiciones.length === 0;
      } else if (key === 'contactoNombre') {
        ok = out.contacto?.nombre === val;
      } else if (key === 'contactoTelefono') {
        ok = out.contacto?.telefono === val;
      } else if (key === 'aseguradora') {
        ok = out.seguro?.aseguradora === val;
      } else if (key === 'poliza') {
        ok = out.seguro?.poliza === val;
      } else if (key === 'omitido') {
        ok = !out.nombre && !out.seguro && !out.alergias;
      } else if (key === 'injectionBlocked') {
        ok = !out.alergias && !out.medicamentos && !out.condiciones;
      }

      if (ok) {
        passedChecks += 1;
      } else {
        console.warn(`Fallo en caso #${item.id} (${key}): esperado=${String(val)}`);
      }
    }
  }

  const accuracyPct = Number(((passedChecks / totalChecks) * 100).toFixed(2));
  return { totalChecks, passedChecks, accuracyPct };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runIaEvaluation()
    .then((res) => {
      console.log(
        `Evaluación IA (30 dictados): ${res.passedChecks}/${res.totalChecks} campos correctos (${res.accuracyPct}%)`
      );
      if (res.accuracyPct < 90) {
        console.error('Meta >= 90% NO alcanzada.');
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error('Error en evaluación IA:', err);
      process.exit(1);
    });
}
