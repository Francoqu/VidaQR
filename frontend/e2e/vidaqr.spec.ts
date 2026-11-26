import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('VidaQR E2E, accesibilidad y responsive', () => {
  test('tarea cronometrada en ficha pública (<15s): encontrar sangre, alergia grave y pulsar llamar', async ({
    page,
  }) => {
    const start = Date.now();
    await page.goto('/e/k7Xp9mQ2w');
    await expect(page.getByText('O+', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Penicilina · dificultad para respirar')
    ).toBeVisible();
    const callBtn = page.getByRole('link', { name: /Llamar a Carlos Torres/i });
    await expect(callBtn).toBeVisible();
    const elapsedMs = Date.now() - start;
    expect(elapsedMs).toBeLessThan(15000);
  });

  test('axe WCAG en rutas públicas y responsive sin overflow horizontal (360, 390, 768, 1024, 1280, 1440)', async ({
    page,
  }) => {
    for (const path of ['/', '/e/k7Xp9mQ2w']) {
      for (const width of [360, 390, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(path);
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(hasOverflow).toBe(false);
      }
    }

    const screenshotWidth = test.info().project.name === 'desktop-1440' ? 1440 : 390;
    await page.setViewportSize({ width: screenshotWidth, height: screenshotWidth === 1440 ? 900 : 844 });
    await page.goto('/');
    await page.waitForTimeout(900);
    await page.screenshot({
      path: 'test-results/hero-390.png',
      fullPage: false,
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    await page.waitForTimeout(900);
    await page.screenshot({
      path: 'test-results/hero-768.png',
      fullPage: false,
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(900);
    await page.screenshot({
      path: 'test-results/hero-1440.png',
      fullPage: false,
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/ingresar');
    await page.waitForTimeout(400);
    await page.screenshot({
      path: 'test-results/login-1440.png',
      fullPage: false,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ingresar');
    await page.waitForTimeout(400);
    await page.screenshot({
      path: 'test-results/login-390.png',
      fullPage: false,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of [
      '/',
      '/e/k7Xp9mQ2w',
      '/ayuda',
      '/terminos',
      '/privacidad-aviso',
      '/contacto',
      '/comenzar',
      '/ingresar',
    ]) {
      await page.goto(route);
      const axeResults = await new AxeBuilder({ page }).analyze();
      expect(
        axeResults.violations.filter((v) => v.impact === 'critical')
      ).toHaveLength(0);
    }
  });

  test('ficha pública /e/:id carga en <= 3 s bajo 3G simulada', async ({
    page,
    context,
  }) => {
    const client = await context.newCDPSession(page);
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: (1.5 * 1024 * 1024) / 8, // ~1.5 Mbps (3G rápido)
      uploadThroughput: (750 * 1024) / 8,
      latency: 100,
    });

    const start = Date.now();
    await page.goto('/e/k7Xp9mQ2w');
    await expect(page.getByText('O+', { exact: true })).toBeVisible();
    const elapsedMs = Date.now() - start;
    expect(elapsedMs).toBeLessThanOrEqual(3000);
  });

  test('asistente paso 0 (cédula) sin desborde a 390, 768, 1024 y 1440px', async ({
    page,
    browserName,
  }) => {
    await page.goto('/comenzar');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /aceptar y comenzar/i }).click();
    await page.getByLabel('Nombre completo').fill('Juan Carlos Demo');
    await page.getByLabel('Correo electrónico').fill('cedula.demo@vidaqr.ec');
    await page.getByLabel('Contraseña', { exact: true }).fill('ClaveSegura1');
    await page.getByLabel('Repetir contraseña').fill('ClaveSegura1');
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    for (let i = 0; i < 6; i += 1) {
      await page.getByLabel(`Dígito ${i + 1} de 6`).fill(String(i + 1));
    }
    await page.getByRole('button', { name: 'Verificar código' }).click();
    await expect(page).toHaveURL(/\/asistente/);

    await page.evaluate(() => {
      window.history.pushState({}, '', '/asistente?paso=0');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByText('¿Eres de Ecuador? Puedo completar tus datos con tu cédula.')
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Antes de empezar' })).toHaveCount(1);
    await expect(page.getByText('Opcional')).toHaveCount(1);
    await expect(page.getByLabel(/^Cédula$/i)).toHaveCount(0);
    await page.screenshot({ path: `test-results/cedula-step0-${screenshotWidth}-antes-${browserName}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Sí, usar mi cédula' }).click();
    await expect(page.getByLabel(/^Cédula$/i)).toBeVisible();
    await expect(page.getByText('Usamos tu cédula solo para completar tu nombre y datos básicos. No guardamos antecedentes.')).toBeVisible();
    await page.screenshot({ path: `test-results/cedula-step0-${screenshotWidth}-despues-${browserName}.png`, fullPage: true });

    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(150);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
      await page.screenshot({
        path: `test-results/cedula-${width}.png`,
        fullPage: false,
      });
    }
  });
});
