import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AyudaPage } from '../pages/AyudaPage';
import { ContactoSoportePage } from '../pages/ContactoSoportePage';
import { InicioPage } from '../pages/InicioPage';
import { PilotoPage, calcularSusFrontend } from '../pages/PilotoPage';
import { PublicFichaPage } from '../pages/PublicFichaPage';
import { TerminosPage } from '../pages/TerminosPage';
import { MOCK_FICHA, MOCK_PRIVACIDAD } from '../mocks/fichaMock';
import { useFichaStore } from '../store/useFichaStore';

describe('Mejoras VidaQR (Onboarding, Perfiles, Bilingüe, Ayuda, Piloto)', () => {
  beforeEach(() => {
    useFichaStore.setState({
      usuario: {
        id: 'u-1',
        nombre: 'María Torres',
        correo: 'maria@demo.com',
        verificado: true,
        rol: 'usuario',
      },
      ficha: structuredClone(MOCK_FICHA),
      privacidad: structuredClone(MOCK_PRIVACIDAD),
      resumenPriorizado: [],
      qrImpreso: false,
      textoGrande: false,
      altoContraste: false,
    });
  });

  it('InicioPage muestra los códigos QR del usuario y el checklist de 4 pasos abajo', () => {
    render(
      <MemoryRouter>
        <InicioPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Tus códigos QR/i)).toBeInTheDocument();
    expect(screen.getByText(/Tu puesta a punto/i)).toBeInTheDocument();
  });

  it('permite crear perfiles de familia (máx. 5) y cambiar de perfil activo', () => {
    const store = useFichaStore.getState();
    const initialCount = store.perfiles.length;
    const created = store.addPerfil({
      nombre: 'Mateo Torres',
      parentescoTitular: 'Hijo/a menor',
    });
    expect(created).not.toBeNull();
    expect(useFichaStore.getState().perfiles.length).toBe(initialCount + 1);
    expect(useFichaStore.getState().ficha.nombre).toBe('Mateo Torres');

    useFichaStore.getState().switchPerfil('perfil-principal');
    expect(useFichaStore.getState().perfilActivoId).toBe('perfil-principal');
  });

  it('PublicFichaPage soporta vista previa, cambio de idioma ES/EN y Llamar al siguiente', () => {
    useFichaStore.getState().addContacto({
      nombre: 'Rosa Morales',
      parentesco: 'madre',
      telefono: '+593 99 888 7777',
    });

    render(
      <MemoryRouter initialEntries={['/e/k7Xp9mQ2w?preview=1']}>
        <Routes>
          <Route path="/e/:id" element={<PublicFichaPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Así lo ve un rescatista/i)).toBeInTheDocument();

    // Cambiar a inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('MEDICAL EMERGENCY')).toBeInTheDocument();
    expect(screen.getByText(/Penicillin/i)).toBeInTheDocument();

    // Llamar al siguiente contacto
    const nextBtn = screen.getByRole('button', { name: /Call next contact/i });
    fireEvent.click(nextBtn);
    expect(screen.getByText(/Call Rosa Morales/i)).toBeInTheDocument();
  });

  it('renderiza Centro de ayuda, Términos y Contacto de soporte', () => {
    render(
      <MemoryRouter>
        <AyudaPage />
        <TerminosPage />
        <ContactoSoportePage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Cómo pegar tu adhesivo VidaQR/i)).toBeInTheDocument();
    expect(screen.getByText(/Naturaleza de los datos declarados/i)).toBeInTheDocument();
    expect(screen.getAllByText(/soporte@vida\.qr/i).length).toBeGreaterThanOrEqual(1);
  });

  it('PilotoPage restringe acceso sin rol investigador y calcula SUS correctamente', () => {
    expect(calcularSusFrontend([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);

    const { rerender } = render(
      <MemoryRouter>
        <PilotoPage />
      </MemoryRouter>
    );
    expect(
      screen.getByText(/Acceso restringido a rol investigador/i)
    ).toBeInTheDocument();

    useFichaStore.setState({
      usuario: {
        id: 'u-inv',
        nombre: 'Investigador',
        correo: 'inv@vida.qr',
        verificado: true,
        rol: 'investigador',
      },
    });

    rerender(
      <MemoryRouter>
        <PilotoPage />
      </MemoryRouter>
    );
    expect(
      screen.getByText(/Cronómetro de tareas en ficha pública/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Encuesta SUS (10 preguntas · 1 a 5)')).toBeInTheDocument();
  });
});
