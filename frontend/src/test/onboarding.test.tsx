import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RedirectorInicial } from '../components/RedirectorInicial';
import { InicioPage } from '../pages/InicioPage';
import * as estadoService from '../services/estadoService';
import { useFichaStore } from '../store/useFichaStore';

describe('Máquina de estados, almacenamiento sin PII/PHI y cambios sin publicar', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('RedirectorInicial enruta según cada estado de cuenta', async () => {
    const casos: Array<{
      estado: estadoService.EstadoCuenta;
      borradorPaso: number;
      expectedText: string;
    }> = [
      { estado: 'sin_verificar', borradorPaso: 0, expectedText: 'DEST:VERIFICAR' },
      { estado: 'verificada', borradorPaso: 0, expectedText: 'DEST:ASISTENTE' },
      { estado: 'borrador', borradorPaso: 4, expectedText: 'DEST:ASISTENTE' },
      { estado: 'confirmada', borradorPaso: 0, expectedText: 'DEST:INICIO' },
    ];

    for (const caso of casos) {
      vi.spyOn(estadoService, 'getEstadoCuenta').mockResolvedValue({
        estado: caso.estado,
        verificado: caso.estado !== 'sin_verificar',
        tieneBorrador: caso.estado === 'borrador',
        borradorPaso: caso.borradorPaso,
        fichaConfirmada: caso.estado === 'confirmada',
        tieneCambiosSinPublicar: false,
        tieneQrActivo: false,
        tieneContactoVinculado: false,
      });

      useFichaStore.getState().setUsuario({
        id: 'usr-1',
        nombre: 'Ana Pérez',
        correo: 'ana@test.ec',
        verificado: caso.estado !== 'sin_verificar',
      });

      const { unmount } = render(
        <MemoryRouter initialEntries={['/redirector']}>
          <Routes>
            <Route path="/redirector" element={<RedirectorInicial />} />
            <Route path="/verificar-correo" element={<div>DEST:VERIFICAR</div>} />
            <Route path="/asistente" element={<div>DEST:ASISTENTE</div>} />
            <Route path="/inicio" element={<div>DEST:INICIO</div>} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(caso.expectedText)).toBeInTheDocument();
      });
      unmount();
    }
  });

  it('no guarda datos de salud ni cédula en localStorage/sessionStorage y purga vidaqr_draft_v1_*', async () => {
    window.localStorage.setItem(
      'vidaqr_draft_v1_usr-1',
      JSON.stringify({ ficha: { nombre: 'Legado', tipoSangre: 'O+' } })
    );

    useFichaStore.getState().setUsuario({
      id: 'usr-1',
      nombre: 'Ana Pérez',
      correo: 'ana@test.ec',
      verificado: true,
    });
    useFichaStore.getState().updateFichaField('tipoSangre', 'AB-');
    useFichaStore.getState().addAlergia({
      nombre: 'Penicilina',
      gravedad: 'grave',
      grave: true,
    });
    useFichaStore.getState().applyCedulaData({
      cedulaEnmascarada: '172••••957',
      fechaNacimiento: '15/04/1995',
      edad: 31,
      genero: 'MASCULINO',
      nacionalidad: 'ECUATORIANA',
    });
    useFichaStore.getState().setTextoGrande(true);

    await waitFor(() => {
      expect(window.localStorage.getItem('vidaqr_draft_v1_usr-1')).toBeNull();
    });

    const allLocal = JSON.stringify(window.localStorage);
    const allSession = JSON.stringify(window.sessionStorage);
    expect(allLocal).not.toContain('Penicilina');
    expect(allLocal).not.toContain('AB-');
    expect(allLocal).not.toContain('172••••957');
    expect(allSession).not.toContain('Penicilina');
    expect(window.localStorage.getItem('vidaqr_prefs_v1')).toContain('"textoGrande":true');
  });

  it('muestra "Tienes cambios sin publicar" al editar una ficha ya confirmada', () => {
    useFichaStore.getState().setUsuario(
      { id: 'usr-2', nombre: 'Luis', correo: 'luis@test.ec', verificado: true },
      { hasSavedFicha: true }
    );
    useFichaStore.getState().updateFichaField('tipoSangre', 'A+');

    expect(useFichaStore.getState().tieneCambiosSinPublicar).toBe(true);

    render(
      <MemoryRouter>
        <InicioPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Tienes cambios sin publicar/i)).toBeInTheDocument();
  });
});
