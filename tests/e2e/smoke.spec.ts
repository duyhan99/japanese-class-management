import { expect, test, type Page } from '@playwright/test';

// Accounts come from supabase/seed.sql (local stack only).
const PASSWORD = 'MatKhau-Local-2026';
const TEACHER = 'co.giao@example.com';
const STUDENT = 'hocvien.a@example.com';
const INACTIVE = 'hocvien.nghi@example.com';

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

// Next.js also renders an (empty) route announcer with role="alert".
const alertWith = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text });

test('signed-out users are sent to sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.goto('/t/students');
  await expect(page).toHaveURL(/\/login\?next=%2Ft%2Fstudents$/);
});

test('wrong password shows a generic error', async ({ page }) => {
  await signIn(page, 'nobody@example.com', 'wrong-password-123');
  await expect(alertWith(page, 'Email hoặc mật khẩu không đúng.')).toBeVisible();
});

// Smoke journey 1 (DEVELOPMENT-PLAN §3.3): each role lands on its own dashboard;
// a student is blocked from /t/*.
test('teacher signs in and lands on the teacher dashboard', async ({ page }) => {
  await signIn(page, TEACHER);
  await expect(page).toHaveURL(/\/t$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await page.getByRole('link', { name: 'Học viên', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Học viên' })).toBeVisible();
  await expect(page.getByText('Nguyễn Thị Mai')).toBeVisible();
});

test('student signs in, lands on the student home and cannot open /t', async ({ page }) => {
  await signIn(page, STUDENT);
  await expect(page).toHaveURL(/\/s$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Chào Mai' })).toBeVisible();
  await page.goto('/t');
  await expect(page).toHaveURL(/\/s$/);
  await page.goto('/t/students');
  await expect(page).toHaveURL(/\/s$/);
});

test('inactive account cannot sign in', async ({ page }) => {
  await signIn(page, INACTIVE);
  await expect(alertWith(page, 'Tài khoản đã bị khóa')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('security headers are set', async ({ request }) => {
  const res = await request.get('/login');
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['x-powered-by']).toBeUndefined();
});
