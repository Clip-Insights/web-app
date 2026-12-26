import { expect, test } from '@playwright/test';
import { installDashboardHarness } from './mockApi.js';

const MIN_TARGET = 24; // WCAG 2.5.8

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

async function expectTouchTargets(page, names) {
  for (const name of names) {
    const box = await page.getByRole('link', { name, exact: true }).boundingBox();
    expect(box.height, `“${name}” height`).toBeGreaterThanOrEqual(MIN_TARGET);
    expect(box.width, `“${name}” width`).toBeGreaterThanOrEqual(MIN_TARGET);
  }
}

test('text links on the sign-in and sign-up pages are large enough to tap', async ({ context, page, baseURL }) => {
  const appOrigin = new URL(baseURL).origin;
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === appOrigin ? route.continue() : route.abort('blockedbyclient')
  );

  await page.goto('/login');
  await expectTouchTargets(page, ['Forgot password?', 'Create a free account']);
  await page.goto('/signup');
  await expectTouchTargets(page, ['See plans', 'Terms', 'Privacy Policy', 'Sign in']);
});

test('plan links in Settings are large enough to tap', async ({ context, page, baseURL }) => {
  const harness = await installDashboardHarness(context, page, { baseURL });
  await page.goto('/settings');
  await expectTouchTargets(page, ['See usage', 'Compare plans']);
  harness.assertNoUnexpectedActivity();
});
