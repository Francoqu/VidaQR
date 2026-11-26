import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PASOS_ASISTENTE } from '../config/pasosAsistente';
import { MOCK_FICHA } from '../mocks/fichaMock';
import { BienvenidaPage } from '../pages/BienvenidaPage';
import { Landing } from '../pages/Landing';
import { PrivacidadPage } from '../pages/PrivacidadPage';
import { PublicFichaPage } from '../pages/PublicFichaPage';
import { login, register, verifyEmailCode } from '../services/authService';
import { verifySeguroCode } from '../services/fichaService';
import {
  estructurar,
  generarResumenPriorizado,
} from '../services/iaService';
import { useFichaStore } from '../store/useFichaStore';
import { sanitizeText } from '../utils/sanitize';

describe('Máquina de pasos e IA simulada', () => {
  it('configura ocho pasos de ficha y deja la privacidad fuera del asistente', () => {
    expect(PASOS_ASISTENTE).toHaveLength(8);
    expect(PASOS_ASISTENTE.some((step) => step.title === 'Privacidad')).toBe(false);
    expect(PASOS_ASISTENTE[1].subSteps[0].chips.length).toBe(9); // 8 tipos + No sé
    expect(PASOS_ASISTENTE[2].title).toBe('Alergias');
    expect(PASOS_ASISTENTE[3].title).toBe('Medicamentos');
  });

  it('normaliza medicamentos y extrae múltiples entidades en un mensaje', async () => {
    const res = await estructurar(
      'soy alérgico a la penicilina y tomo metformina 850 mg',
      4
    );
    expect(res.alergias?.[0].nombre).toBe('Penicilina');
    expect(res.medicamentos?.[0].nombre).toBe('Metformina');
    expect(res.medicamentos?.[0].dosis).toBe('850 mg');
  });

  it('marca alergia GRAVE ante dificultad para respirar', async () => {
    const res = await estructurar('Dificultad para respirar', 3);
    expect(res.alergias?.[0].grave).toBe(true);
    expect(res.alergias?.[0].gravedad).toBe('grave');
  });

  it('genera resumen priorizado en orden de criticidad', async () => {
    const resumen = await generarResumenPriorizado(MOCK_FICHA);
    expect(resumen.map((r) => r.categoria)).toEqual([
      'alergias_graves',
      'sangre',
      'condiciones',
      'medicamentos',
      'contacto',
    ]);
  });
});

describe('Validaciones, códigos de acceso y seguridad', () => {
  it('sanitiza entradas HTML y caracteres de control', () => {
    expect(sanitizeText('<script>alert(1)</script>  Hola   Ecuador ')).toBe(
      'alert(1) Hola Ecuador'
    );
  });

  it('valida códigos correcto, incorrecto, vencido y revocado', async () => {
    expect((await verifySeguroCode('k7Xp9mQ2w', '4829')).status).toBe('valid');
    expect((await verifySeguroCode('k7Xp9mQ2w', 'EXP123')).status).toBe(
      'expired'
    );
    expect((await verifySeguroCode('k7Xp9mQ2w', 'REV123')).status).toBe(
      'revoked'
    );
    expect((await verifySeguroCode('k7Xp9mQ2w', '0000')).status).toBe(
      'invalid'
    );
  });

  it('maneja errores de authService (demo, duplicado, código y red)', async () => {
    const user = await login('maria@demo.com', 'Demo1234');
    expect(user.correo).toBe('maria@demo.com');

    await expect(
      register('María', 'maria@demo.com', 'Demo1234')
    ).rejects.toThrow(/ya está registrado/i);

    await expect(
      verifyEmailCode('maria@demo.com', '999999')
    ).rejects.toThrow(/incorrecto/i);

    await expect(
      login('maria@demo.com', 'Demo1234', { forceError: true })
    ).rejects.toThrow(/Sin conexión/i);
  });

  it('genera códigos legibles sin caracteres confusos y actualiza privacidad', () => {
    const store = useFichaStore.getState();
    store.generateContactoCode(0, '7d');
    const code =
      useFichaStore.getState().ficha.contactosEmergencia[0].codigoAcceso
        ?.codigo ?? '';
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);

    const prev = useFichaStore.getState().privacidad.medicamentos.visible;
    store.togglePrivacidadCampo('medicamentos');
    expect(useFichaStore.getState().privacidad.medicamentos.visible).toBe(
      !prev
    );
  });
});

describe('Accesibilidad WCAG con axe-core', () => {
  it('BienvenidaPage no tiene violaciones críticas en axe', async () => {
    const { container } = render(
      <MemoryRouter>
        <BienvenidaPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /aceptar y comenzar/i })).toBeDisabled();
    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.filter((v) => v.impact === 'critical')).toHaveLength(0);
  });

  it('PrivacidadPage pasa axe sin errores críticos', async () => {
    const { container: c1 } = render(
      <MemoryRouter>
        <PrivacidadPage />
      </MemoryRouter>
    );
    const r1 = await axe.run(c1, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(r1.violations.filter((v) => v.impact === 'critical')).toHaveLength(0);

  });

  it('Landing (/) renderiza Hero, secciones y pasa axe sin errores críticos', async () => {
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );
    expect(
      screen.queryByText(/Sin app y sin cuenta para quien escanea/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /Crear mi ficha/i }).length
    ).toBeGreaterThanOrEqual(1);
    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(
      results.violations.filter((v) => v.impact === 'critical')
    ).toHaveLength(0);
  }, 15000);

  it('Landing muestra "Ir a mi panel" y oculta "Ingresar" cuando hay sesión activa', () => {
    useFichaStore.getState().setUsuario({
      id: 'usr-1',
      nombre: 'María',
      correo: 'maria@demo.com',
      verificado: true,
    });
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );
    expect(screen.getAllByRole('link', { name: /Ir a mi panel/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('link', { name: 'Ingresar' })).not.toBeInTheDocument();
    useFichaStore.getState().logoutSession();
  });

  it('PublicFichaPage renderiza en modo vista previa sin errores críticos', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/e/k7Xp9mQ2w?preview=1']}>
        <Routes>
          <Route path="/e/:id" element={<PublicFichaPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText(/EMERGENCIA MÉDICA/i)).toBeInTheDocument();
    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.filter((v) => v.impact === 'critical')).toHaveLength(0);
  });
});
