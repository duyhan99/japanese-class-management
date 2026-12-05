import { expect, test } from '@playwright/test';

// Phase 1 baseline: the app boots and coarse gating works.
// Smoke journey 1 (teacher/student sign-in) is added in Phase 2.

test('home page renders in Vietnamese', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quản lý lớp tiếng Nhật');
});

test('protected page redirects anonymous users to login', async ({ page }) => {
  await page.goto('/spike');
  await expect(page).toHaveURL(/\/login\?next=%2Fspike$/);
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Mật khẩu')).toBeVisible();
});

test('wrong password shows a generic error', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Mật khẩu').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  // Filter: Next.js also renders an (empty) route announcer with role="alert".
  await expect(
    page.getByRole('alert').filter({ hasText: 'Email hoặc mật khẩu không đúng.' }),
  ).toBeVisible();
});

test('security headers are set', async ({ request }) => {
  const res = await request.get('/');
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['x-powered-by']).toBeUndefined();
});
