import { beforeEach, describe, expect, it } from 'vitest';
import { useFichaStore } from '../store/useFichaStore';
import { AsistentePage } from '../pages/AsistentePage';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';

describe('creación de perfiles familiares', () => {
  beforeEach(() => {
    useFichaStore.setState({
      perfiles: useFichaStore.getState().perfiles.slice(0, 1),
      perfilActivoId: 'perfil-principal',
      ficha: structuredClone(useFichaStore.getState().perfiles[0]!.ficha),
      qrs: structuredClone(useFichaStore.getState().perfiles[0]!.qrs),
    });
  });

  it('inicia una persona nueva sin datos médicos ni QR antes de confirmar', () => {
    const created = useFichaStore.getState().addPerfil({
      nombre: 'Perfil vacío',
      parentescoTitular: 'Hija',
    });

    expect(created).not.toBeNull();
    expect(created?.ficha.tipoSangre).toBe('');
    expect(created?.ficha.alergias).toEqual([]);
    expect(created?.ficha.medicamentos).toEqual([]);
    expect(created?.qrs).toEqual([]);
  });

  it('muestra el resumen vacío al abrir el asistente para otra persona', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { value: () => {}, configurable: true });
    render(<MemoryRouter initialEntries={['/asistente?nuevo=1&paso=1']}><AsistentePage /></MemoryRouter>);
    const summary = await screen.findByLabelText('Tu ficha hasta ahora');
    expect(summary).toHaveTextContent('No declarado');
    expect(summary).not.toHaveTextContent('María Fernanda Torres');
    expect(screen.getByRole('button', { name: 'Generar QR' })).toBeDisabled();
  });

  it('genera exactamente un QR al confirmar la ficha nueva', async () => {
    const created = useFichaStore.getState().addPerfil({
      nombre: 'Perfil por confirmar',
      parentescoTitular: 'Hijo',
    });
    expect(created?.qrs).toEqual([]);
    await expect(useFichaStore.getState().confirmAndSaveFicha(created?.id)).resolves.toBe(true);
    expect(useFichaStore.getState().qrs).toHaveLength(1);
  });
});
