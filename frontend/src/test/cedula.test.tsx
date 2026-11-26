import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AsistentePage } from '../pages/AsistentePage';
import { PrivacidadPage } from '../pages/PrivacidadPage';
import { PublicFichaPage } from '../pages/PublicFichaPage';
import { consultarCedula } from '../services/cedulaService';
import { HttpError } from '../services/httpClient';
import { useFichaStore } from '../store/useFichaStore';
import { enmascararCedula, validarCedulaEcuatoriana } from '../utils/cedula';

vi.mock('../services/cedulaService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/cedulaService')>();
  return {
    ...actual,
    consultarCedula: vi.fn(async (payload) => {
      if (payload.fecha_nacimiento !== '15/04/1995') {
        throw new HttpError(403, 'CEDULA_VERIFICACION_FALLIDA', 'No pudimos verificar estos datos.');
      }
      return {
        token_verificacion: 'tok-test-1234567890123456',
        expira_en_segundos: 600,
        vistaPrevia: {
          nombre_completo: 'PEREZ PEREZ JUAN CARLOS',
          fecha_nacimiento: '15/04/1995',
          edad: 31,
          genero: 'MASCULINO',
          nacionalidad: 'ECUATORIANA',
          vehiculos_registrados: ['PBX1234'],
        },
      };
    }),
    confirmarCedula: vi.fn(async () => ({
      confirmada: true,
      duplicadoDetectado: false,
      cedulaEnmascarada: '172••••957',
      cedulaVerificada: true,
      fotoGuardada: false,
      vehiculosSugeridosCount: 1,
    })),
  };
});

describe('Flujo de cédula ecuatoriana en Frontend', () => {
  beforeEach(() => {
    useFichaStore.getState().clearCedulaData();
    HTMLElement.prototype.scrollTo = vi.fn();
    vi.mocked(consultarCedula).mockClear();
  });

  it('valida cédula ecuatoriana en el cliente y enmascara correctamente', () => {
    expect(validarCedulaEcuatoriana('1726361957')).toBe(true);
    expect(validarCedulaEcuatoriana('1726361958')).toBe(false);
    expect(enmascararCedula('1726361957')).toBe('172••••957');
  });

  it('el paso 0 no repite textos, oculta el formulario y omite al paso 1', async () => {
    render(
      <MemoryRouter initialEntries={['/asistente?paso=0']}>
        <Routes>
          <Route path="/asistente" element={<AsistentePage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getAllByRole('heading', { name: 'Antes de empezar' })).toHaveLength(1);
    expect(screen.getAllByText('Opcional')).toHaveLength(1);
    expect(screen.getByText('Consulta de cédula · Ecuador')).toBeInTheDocument();
    expect(screen.getByText('¿Eres de Ecuador? Puedo completar tus datos con tu cédula.')).toBeInTheDocument();
    expect(screen.getByText('Es opcional y toma menos de un minuto.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Cédula$/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Autocompletar con tu cédula')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Omitir por ahora' }));
    expect(await screen.findByText(/¿Cuál es tu nombre completo\?/)).toBeInTheDocument();
  });

  it('muestra la tarjeta tras elegir cédula, exige consentimiento y confirma antes de avanzar', async () => {
    render(
      <MemoryRouter initialEntries={['/asistente?paso=0']}>
        <Routes>
          <Route path="/asistente" element={<AsistentePage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sí, usar mi cédula' }));
    expect(await screen.findByText('Autocompletar con tu cédula')).toBeInTheDocument();

    const cedulaInput = screen.getByLabelText(/^Cédula$/i);
    expect(cedulaInput).toHaveAttribute('inputmode', 'numeric');
    expect(screen.getByLabelText(/También usar mi foto/i)).not.toBeChecked();
    expect(screen.getByLabelText(/Consiento la consulta de mi cédula/i)).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Buscar mis datos' })).toBeDisabled();
    fireEvent.change(cedulaInput, { target: { value: '1726361958' } });
    expect(
      screen.getByText('Esta cédula no es válida. Verifica los 10 dígitos.')
    ).toBeInTheDocument();

    fireEvent.change(cedulaInput, { target: { value: '1726361957' } });
    fireEvent.change(screen.getByLabelText(/Fecha de nacimiento/i), {
      target: { value: '1995-04-15' },
    });
    expect(screen.getByRole('button', { name: 'Buscar mis datos' })).toBeDisabled();
    fireEvent.click(
      screen.getByLabelText(/Consiento la consulta de mi cédula/i)
    );
    fireEvent.click(screen.getByRole('button', { name: 'Buscar mis datos' }));

    await waitFor(() => {
      expect(screen.getByText('¿Eres tú?')).toBeInTheDocument();
      expect(screen.getByText('PEREZ PEREZ JUAN CARLOS')).toBeInTheDocument();
      expect(screen.getByText(/15\/04\/1995/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'No soy yo' }));
    expect(screen.getByText('No confirmaste esta identidad. Revisa la fecha y vuelve a buscar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Omitir y escribir mis datos' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Buscar mis datos' }));
    await screen.findByText('¿Eres tú?');

    fireEvent.click(screen.getByRole('button', { name: 'Sí, soy yo' }));

    await waitFor(() => {
      expect(useFichaStore.getState().ficha.cedulaEnmascarada).toBe('172••••957');
      expect(useFichaStore.getState().vehiculosSugeridos).toEqual(['PBX1234']);
      expect(screen.getByText('¿Sabes cuál es tu tipo de sangre?')).toBeInTheDocument();
    });
  });

  it('muestra errores de coincidencia y límite sin bloquear la salida manual', async () => {
    render(
      <MemoryRouter initialEntries={['/asistente?paso=0']}>
        <Routes>
          <Route path="/asistente" element={<AsistentePage />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sí, usar mi cédula' }));
    await screen.findByText('Autocompletar con tu cédula');
    fireEvent.change(screen.getByLabelText(/^Cédula$/i), { target: { value: '1726361957' } });
    fireEvent.change(screen.getByLabelText(/Fecha de nacimiento/i), { target: { value: '1995-04-14' } });
    fireEvent.click(screen.getByLabelText(/Consiento la consulta de mi cédula/i));
    fireEvent.click(screen.getByRole('button', { name: 'Buscar mis datos' }));
    expect(await screen.findByText('La fecha no coincide con la cédula. Verifica tu fecha de nacimiento.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Omitir y escribir mis datos' })).toBeInTheDocument();

    vi.mocked(consultarCedula).mockRejectedValueOnce(new HttpError(429, 'CEDULA_RATE_LIMIT', 'Too many requests'));
    fireEvent.change(screen.getByLabelText(/Fecha de nacimiento/i), { target: { value: '1995-04-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar mis datos' }));
    expect(await screen.findByText('Alcanzaste el límite de consultas. Intenta más tarde.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Omitir y escribir mis datos' })).toBeInTheDocument();
  });

  it('PrivacidadPage incluye toggles de Cédula (parcial) y Foto apagados por defecto', () => {
    render(
      <MemoryRouter>
        <PrivacidadPage />
      </MemoryRouter>
    );

    const cedulaToggle = screen.getByRole('switch', {
      name: /Mostrar Cédula \(parcial\) al escanear/i,
    });
    const fotoToggle = screen.getByRole('switch', {
      name: /Mostrar Foto al escanear/i,
    });

    expect(cedulaToggle).toHaveAttribute('aria-checked', 'false');
    expect(fotoToggle).toHaveAttribute('aria-checked', 'false');
  });

  it('PublicFichaPage muestra Cédula enmascarada bajo el nombre cuando está activada', () => {
    useFichaStore.getState().applyCedulaData({
      nombre: 'PEREZ PEREZ JUAN CARLOS',
      cedulaEnmascarada: '172••••957',
      fechaNacimiento: '15/04/1995',
      edad: 31,
      genero: 'MASCULINO',
      nacionalidad: 'ECUATORIANA',
    });
    if (!useFichaStore.getState().privacidad.cedula.visible) {
      useFichaStore.getState().togglePrivacidadCampo('cedula');
    }

    render(
      <MemoryRouter initialEntries={['/e/k7Xp9mQ2w?preview=1']}>
        <Routes>
          <Route path="/e/:id" element={<PublicFichaPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Cédula: 172••••957')).toBeInTheDocument();
  });
});
