import { expect, test } from '@playwright/test';

async function registerAndVerify(page: import('@playwright/test').Page, suffix: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crear mi ficha' }).first().click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /aceptar y comenzar/i }).click();
  await page.getByLabel('Nombre completo').fill(`Persona ${suffix}`);
  await page.getByLabel('Correo electrónico').fill(`flujo.${suffix}@vidaqr.ec`);
  await page.getByLabel('Contraseña', { exact: true }).fill('ClaveSegura1');
  await page.getByLabel('Repetir contraseña').fill('ClaveSegura1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/verificar-correo/);
  for (let index = 0; index < 6; index += 1) {
    await page.getByLabel(`Dígito ${index + 1} de 6`).fill('123456'[index]!);
  }
  await page.getByRole('button', { name: 'Verificar código' }).click();
  await expect(page).toHaveURL(/\/asistente/);
  const skipCedula = page.getByRole('button', { name: 'Omitir por ahora' });
  await expect(skipCedula).toBeVisible();
  await skipCedula.click();
  await expect(page.locator('#chat-input')).toBeVisible();
}

async function answer(page: import('@playwright/test').Page, value: string) {
  await page.locator('#chat-input').fill(value);
  await page.getByRole('button', { name: 'Enviar respuesta' }).click();
}

async function confirmQr(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Generar QR' }).click();
  await expect(page.getByRole('dialog', { name: 'Revisa tu ficha' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar y generar QR' }).click();
  await expect(page).toHaveURL(/\/qr\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Vista previa' })).toBeVisible();
}

async function loginDemo(page: import('@playwright/test').Page) {
  await page.goto('/comenzar');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /aceptar y comenzar/i }).click();
  await page.getByRole('link', { name: 'Ingresar' }).click();
  await page.getByLabel('Correo electrónico').fill('maria@demo.com');
  await page.locator('#login-password').fill('Demo1234');
  await page.getByRole('button', { name: /ingresar/i }).click();
  await expect(page).toHaveURL(/\/inicio/);
}

test.describe('flujo actual de persona, ficha y QR', () => {
  test('A. Registro, revisión, un QR, formatos y Mi QR', async ({ page }) => {
    const name = 'Ana Flujo E2E';
    await registerAndVerify(page, `${Date.now()}`);
    await answer(page, name);
    await expect(page).toHaveURL(/paso=2/);
    await page.getByRole('button', { name: 'O+' }).click();
    await expect(page).toHaveURL(/paso=3/);
    await confirmQr(page);
    await expect(page.locator('#vidaqr-profile-svg')).toHaveAttribute('data-correction-level', 'H');

    for (const use of ['Casco', 'Cartera', 'Fondo de pantalla']) {
      await page.getByRole('radio', { name: new RegExp(use, 'i') }).click();
      await expect(page.getByRole('radio', { name: new RegExp(use, 'i') })).toHaveAttribute('aria-checked', 'true');
      if (use === 'Fondo de pantalla') {
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Descargar imagen' }).click();
        expect((await download).suggestedFilename()).toMatch(/\.png$/);
      } else {
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Descargar PDF' }).click();
        expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
      }
    }

    const savedStorage = await page.evaluate(() => JSON.stringify(window.localStorage));
    expect(savedStorage).not.toContain(name);
    expect(savedStorage).not.toContain('O+');
    await page.getByRole('link', { name: 'Mi QR' }).first().click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText(/\d+ % completo/).first()).toBeVisible();
  });

  test('B. Nuevo QR comienza con una ficha vacía y registra una segunda persona', async ({ page }) => {
    await loginDemo(page);
    await page.getByRole('link', { name: 'Mi QR' }).first().click();
    await page.getByRole('button', { name: 'Nuevo QR' }).click();
    const summary = page.getByLabel('Tu ficha hasta ahora');
    await expect(summary).toContainText('No declarado');
    await expect(summary).not.toContainText('María Fernanda Torres');
    await answer(page, 'Sofía Torres E2E');
    await expect(page).toHaveURL(/paso=2/);
    await page.getByRole('button', { name: 'O+' }).click();
    await confirmQr(page);
    await page.getByRole('link', { name: 'Mi QR' }).first().click();
    await expect(page.getByText('María Fernanda Torres', { exact: true })).toBeVisible();
    await expect(page.getByText('Sofía Torres E2E', { exact: true })).toBeVisible();
  });

  test('C. Generar solo con nombre avisa por contacto y deja completar después', async ({ page }) => {
    await registerAndVerify(page, `contacto-${Date.now()}`);
    await answer(page, 'Ficha Sin Contacto E2E');
    await page.getByRole('button', { name: 'Generar QR' }).click();
    await expect(page.getByText(/Puedes añadir un contacto después/i)).toBeVisible();
    await expect(page.getByText(/nadie por ahora/i)).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar y generar QR' }).click();
    await expect(page).toHaveURL(/\/qr\/[^/]+$/);
    const profileUrl = page.url();
    const profileId = profileUrl.split('/').pop()!;
    await page.getByRole('link', { name: 'Completar' }).first().click();
    await expect(page).toHaveURL(/paso=6/);
    await page.getByRole('button', { name: /Carlos Torres/i }).click();
    await expect(page).toHaveURL(/paso=7/);
    await page.evaluate((url) => {
      window.history.pushState({}, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, `/qr/${profileId}`);
    await expect(page.getByText('Tienes cambios sin publicar')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar cambios' }).click();
    await page.getByRole('button', { name: 'Confirmar y publicar' }).click();
    await expect(page.getByText('Cambios publicados.')).toBeVisible();
    await expect(page.getByText('Tienes cambios sin publicar')).toHaveCount(0);
  });

  test('D. Un ID ajeno o inexistente no muestra la ficha activa', async ({ page }) => {
    await loginDemo(page);
    await page.evaluate(() => {
      window.history.pushState({}, '', '/qr/perfil-que-no-pertenece');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByText('No encontramos esta persona en tu cuenta.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Vista previa' })).toHaveCount(0);
  });
});
