import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AsistentePage } from '../pages/AsistentePage';
import { FormularioPage } from '../pages/FormularioPage';
import { estructurar } from '../services/iaService';
import { useFichaStore } from '../store/useFichaStore';

describe('Flujo avanzado: desvincular cédula, medicamentos críticos, otros datos y sin código en seguro', () => {
  beforeEach(() => {
    HTMLElement.prototype.scrollTo = () => {};
    useFichaStore.getState().setUsuario({
      id: 'usr-av',
      nombre: 'PEREZ PEREZ JUAN CARLOS',
      correo: 'juan@test.ec',
      verificado: true,
    });
  });

  it('desvincular cédula en store conserva nombre y fecha confirmados', () => {
    useFichaStore.getState().applyCedulaData({
      nombre: 'PEREZ PEREZ JUAN CARLOS',
      cedulaEnmascarada: '172••••957',
      fechaNacimiento: '15/04/1995',
      edad: 31,
      genero: 'MASCULINO',
      nacionalidad: 'ECUATORIANA',
      fotoBase64: 'data:image/png;base64,ABC',
      vehiculos: ['PBX1234'],
    });

    useFichaStore.getState().clearCedulaData();

    const ficha = useFichaStore.getState().ficha;
    expect(ficha.cedulaEnmascarada).toBeUndefined();
    expect(ficha.cedulaVerificada).toBe(false);
    expect(ficha.fotoBase64).toBeUndefined();
    expect(useFichaStore.getState().vehiculosSugeridos).toEqual([]);
    expect(ficha.nombre).toBe('PEREZ PEREZ JUAN CARLOS');
    expect(ficha.fechaNacimiento).toBe('15/04/1995');
  });

  it('IA detecta medicamento crítico y FormularioPage permite marcarlo y editar Otros datos sin código de seguro', async () => {
    const ext = await estructurar('Tomo warfarina 5 mg todos los días', 4);
    expect(ext.medicamentos?.[0]?.nombre).toBe('Warfarina');
    expect(ext.medicamentos?.[0]?.critico).toBe(true);
    expect(ext.suggestsCriticalMedication).toBe('Warfarina');

    render(
      <MemoryRouter>
        <FormularioPage />
      </MemoryRouter>
    );

    expect(screen.queryByLabelText(/código adicional/i)).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /7\. Otros datos importantes/i })
    );
    expect(screen.getByLabelText(/Dispositivos médicos/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Donante de órganos/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Instrucciones para el rescatista/i)
    ).toBeInTheDocument();
  });

  it('Asistente paso 8 muestra "Otros datos importantes" y "Paso 8 de 9"', () => {
    render(
      <MemoryRouter initialEntries={['/asistente?paso=8']}>
        <Routes>
          <Route path="/asistente" element={<AsistentePage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Paso 8 de 9/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcapasos' })).toBeInTheDocument();
  });
});
