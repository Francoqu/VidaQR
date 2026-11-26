import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { InicioPage } from '../pages/InicioPage';
import { MiQrPage } from '../pages/MiQrPage';
import { PrivacidadPage } from '../pages/PrivacidadPage';
import { useFichaStore } from '../store/useFichaStore';

describe('Privacidad por defecto, MiQr e Inicio con alerta sin contactos', () => {
  beforeEach(() => {
    useFichaStore.getState().setUsuario({
      id: 'usr-priv',
      nombre: 'Ana Test',
      correo: 'ana@test.ec',
      verificado: true,
    });
  });

  it('PrivacidadPage tiene valores por defecto seguros y textos fijos requeridos', () => {
    render(
      <MemoryRouter>
        <PrivacidadPage />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('switch', { name: /Mostrar Tipo de sangre/i })
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('switch', { name: /Mostrar Alergias/i })
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('switch', { name: /Mostrar Medicamentos/i })
    ).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByRole('switch', { name: /Mostrar Seguro médico/i })
    ).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByText('Lo activado lo verá cualquier persona con un celular.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/El número del contacto se descubre al marcar/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText('¿Quieres dar un código a tus contactos?')
    ).toBeInTheDocument();
  });

  it('InicioPage muestra alerta roja cuando ningún contacto está vinculado y selector de perfil', () => {
    render(
      <MemoryRouter>
        <InicioPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Sin esto, nadie recibe el aviso')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Vincular Telegram paso a paso/i })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Seleccionar perfil de familia')
    ).toBeInTheDocument();
  });

  it('MiQrPage muestra guía "Imprime → pega → prueba" y enlace "Ver vista previa"', () => {
    useFichaStore.getState().setUsuario({
      id: 'usr-demo-1',
      nombre: 'María Fernanda Torres',
      correo: 'maria@demo.com',
      verificado: true,
    });

    render(
      <MemoryRouter>
        <MiQrPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Imprime → pega → prueba')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Ver vista previa' })
    ).toBeInTheDocument();
  });
});
