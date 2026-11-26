import { describe, expect, it } from 'vitest';
import { calcularCompletitud } from './completitud.js';

const base = {
  nombre: 'María Torres', tipoSangre: 'No declarado', alergias: [], medicamentos: [],
  condiciones: [], seguroMedico: { aseguradora: 'No declarado', poliza: 'No declarado', declarado: false },
  dispositivosMedicos: [], donanteOrganos: 'no_declarado' as const,
  instruccionesRescatista: 'No declarado',
};

describe('completitud de perfil', () => {
  it('cuenta Ninguna y No tomo como declarados, pero no cuenta No declarado', () => {
    const explicit = calcularCompletitud({ ...base, alergias: [{ nombre: 'Ninguna', gravedad: 'leve' as const, grave: false }], medicamentos: [{ nombre: 'No tomo' }] });
    const missing = calcularCompletitud(base);
    expect(explicit.porcentajeCompletado).toBeGreaterThan(missing.porcentajeCompletado);
    expect(explicit.faltantes.some((item) => item.campo === 'alergias')).toBe(false);
    expect(missing.faltantes.some((item) => item.campo === 'tipoSangre')).toBe(true);
  });

  it('devuelve faltantes con el paso del asistente', () => {
    const result = calcularCompletitud(base);
    expect(result.faltantes.find((item) => item.campo === 'contactoEmergencia')?.paso).toBe(6);
  });
});
