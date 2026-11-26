import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MiQrPage } from '../pages/MiQrPage';

function CurrentPath() {
  const location = useLocation();
  return <output aria-label="Ruta actual">{location.pathname}{location.search}</output>;
}

describe('personas y QR', () => {
  it('Nuevo QR abre el asistente en modo de creación desde el primer paso', async () => {
    render(
      <MemoryRouter initialEntries={['/mi-qr']}>
        <Routes>
          <Route path="/mi-qr" element={<MiQrPage />} />
          <Route path="/asistente" element={<CurrentPath />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Personas registradas' });
    fireEvent.click(screen.getByRole('button', { name: /nuevo qr/i }));
    await waitFor(() => expect(screen.getByLabelText('Ruta actual')).toHaveTextContent('/asistente?nuevo=1&paso=1'));
  });
});
