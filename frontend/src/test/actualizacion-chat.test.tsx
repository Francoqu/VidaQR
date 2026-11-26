import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AsistentePage } from '../pages/AsistentePage';
import * as iaService from '../services/iaService';
import { useFichaStore } from '../store/useFichaStore';
import { MOCK_FICHA } from '../mocks/fichaMock';

describe('Asistente en modo actualización', () => {
  beforeEach(() => {
    HTMLElement.prototype.scrollTo = () => {};
    vi.restoreAllMocks();
    useFichaStore.setState({
      ficha: {
        ...structuredClone(MOCK_FICHA),
        medicamentos: [{ nombre: 'Metformina', dosis: '850 mg', frecuencia: 'diario' }],
      },
      fichaConfirmada: true,
      tieneCambiosSinPublicar: false,
    });
  });

  it('muestra Antes → Después sin modificar la ficha hasta confirmar', async () => {
    vi.spyOn(iaService, 'estructurar').mockResolvedValue({
      reply: 'Preparé un cambio de medicamento para que lo revises.',
      requiereConfirmacion: true,
      propuestaActualizacion: {
        accion: 'quitar',
        entidad: 'medicamento',
        nombre: 'Metformina',
        antes: 'Metformina',
      },
    });
    render(
      <MemoryRouter initialEntries={['/asistente?modo=actualizacion']}>
        <Routes>
          <Route path="/asistente" element={<AsistentePage />} />
          <Route path="/inicio" element={<p>Inicio</p>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('Respuesta para el asistente'), {
      target: { value: 'ya no tomo metformina' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));

    expect(await screen.findByRole('region', { name: 'Propuesta de cambio' })).toBeInTheDocument();
    expect(screen.getByText('Metformina')).toBeInTheDocument();
    expect(useFichaStore.getState().ficha.medicamentos).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cambio' }));
    await waitFor(() => expect(useFichaStore.getState().ficha.medicamentos).toHaveLength(0));
    expect(useFichaStore.getState().tieneCambiosSinPublicar).toBe(true);
    expect(await screen.findByText('Inicio')).toBeInTheDocument();
  });

  it('cancela y elimina el texto de la pantalla sin guardar cambios', async () => {
    vi.spyOn(iaService, 'estructurar').mockResolvedValue({
      reply: 'Preparé una alergia para que la revises.',
      propuestaActualizacion: { accion: 'agregar', entidad: 'alergia', nombre: 'Aspirina' },
    });
    render(
      <MemoryRouter initialEntries={['/asistente?modo=actualizacion']}>
        <Routes>
          <Route path="/asistente" element={<AsistentePage />} />
          <Route path="/inicio" element={<p>Inicio</p>} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText('Respuesta para el asistente'), {
      target: { value: 'agrega alergia a la aspirina' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
    await screen.findByRole('region', { name: 'Propuesta de cambio' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(useFichaStore.getState().ficha.alergias).toEqual(MOCK_FICHA.alergias);
    expect(await screen.findByText('Inicio')).toBeInTheDocument();
  });
});
