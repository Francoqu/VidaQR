import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { QrPerfilPage } from '../pages/QrPerfilPage';
import { useFichaStore } from '../store/useFichaStore';

function renderQrPage() {
  return render(<MemoryRouter initialEntries={['/qr/perfil-principal']}><Routes><Route path="/qr/:perfilId" element={<QrPerfilPage />} /></Routes></MemoryRouter>);
}

describe('pantalla final del QR por perfil', () => {
  beforeEach(() => {
    useFichaStore.setState({ perfilActivoId: 'perfil-principal' });
  });

  it('actualiza la vista previa al cambiar entre casco, cartera y fondo', async () => {
    renderQrPage();
    await screen.findByRole('heading', { name: /vista previa/i });
    const svg = document.getElementById('vidaqr-profile-svg');
    expect(svg).toHaveAttribute('width', '192');

    fireEvent.click(screen.getByRole('radio', { name: /cartera/i }));
    await waitFor(() => expect(svg).toHaveAttribute('width', '160'));
    fireEvent.click(screen.getByRole('radio', { name: /fondo de pantalla/i }));
    await waitFor(() => expect(svg).toHaveAttribute('width', '220'));
  });

  it('muestra aviso de mínimo personalizado y lleva a completar el paso correspondiente', async () => {
    renderQrPage();
    await screen.findByRole('heading', { name: /vista previa/i });
    fireEvent.click(screen.getByRole('radio', { name: /personalizado/i }));
    fireEvent.change(screen.getByRole('spinbutton', { name: /ancho personalizado/i }), { target: { value: '2' } });
    expect(screen.getByText(/bajo el mínimo recomendado/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Completar' })[0]).toHaveAttribute('href', '/asistente?perfil=perfil-principal&paso=7');
  });

  it('expone el porcentaje recibido para el perfil como barra accesible', async () => {
    renderQrPage();
    const progress = await screen.findByRole('progressbar', { name: 'Tu ficha está al 72 %' });
    expect(progress).toHaveAttribute('aria-valuenow', '72');
  });
});
