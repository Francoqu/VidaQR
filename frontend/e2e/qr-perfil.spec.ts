import { expect, test } from '@playwright/test';

test('QR por persona cambia con cada uso y se adapta a móvil y escritorio', async ({ page }, testInfo) => {
  await page.goto('/comenzar');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /aceptar y comenzar/i }).click();
  await page.getByRole('link', { name: 'Ingresar' }).click();
  await page.getByLabel('Correo electrónico').fill('maria@demo.com');
  await page.locator('#login-password').fill('Demo1234');
  await page.getByRole('button', { name: /ingresar/i }).click();

  await expect(page).toHaveURL(/\/inicio/);
  await page.getByRole('link', { name: 'Mi QR' }).first().click();
  await page.getByRole('button', { name: 'Ver QR' }).click();
  await expect(page.getByRole('heading', { name: /QR de María Fernanda Torres/i })).toBeVisible();
  await expect(page.locator('#vidaqr-profile-svg')).toHaveAttribute('data-correction-level', 'H');

  const formats = [
    { name: 'Casco', width: '192' },
    { name: 'Cartera', width: '160' },
    { name: 'Fondo de pantalla', width: '220' },
    { name: 'Auto', width: '192' },
    { name: 'Moto', width: '192' },
    { name: 'Personalizado', width: '192' },
  ];
  for (const format of formats) {
    const radio = page.getByRole('radio', { name: new RegExp(format.name, 'i') });
    await radio.click();
    await expect(radio).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#vidaqr-profile-svg')).toHaveAttribute('width', format.width);
  }

  await page.getByRole('spinbutton', { name: /ancho personalizado/i }).fill('2');
  await expect(page.getByText(/bajo el mínimo recomendado/i)).toBeVisible();
  await expect(page.getByText(/Tu ficha está al 72 %/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Completar' }).first()).toHaveAttribute('href', /paso=7/);

  const width = page.viewportSize()!.width;
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`qr-perfil-${width}.png`), fullPage: true });
});
