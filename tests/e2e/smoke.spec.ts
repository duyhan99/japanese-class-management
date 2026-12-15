import { expect, test, type Page } from '@playwright/test';

// Accounts come from supabase/seed.sql (local stack only).
const PASSWORD = 'MatKhau-Local-2026';
const TEACHER = 'co.giao@example.com';
const STUDENT = 'hocvien.a@example.com';
const STUDENT_B = 'hocvien.b@example.com';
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

// SEC-09: exactly one CSP, the per-request nonce one from the proxy. Guards the
// Cloudflare build (ADR-013), where a static header could replace it.
test('pages carry the nonce-based CSP', async ({ request }) => {
  const res = await request.get('/login');
  expect(res.ok()).toBe(true);
  const csp = res.headersArray().filter((h) => h.name.toLowerCase() === 'content-security-policy');
  expect(csp).toHaveLength(1);
  expect(csp[0]?.value).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/=]+'/);
  expect(csp[0]?.value).toContain("frame-ancestors 'none'");
});

// Smoke journey 1 (DEVELOPMENT-PLAN §3.3): each role lands on its own dashboard;
// a student is blocked from /t/*.
test('teacher signs in and lands on the teacher dashboard', async ({ page }) => {
  await signIn(page, TEACHER);
  await expect(page).toHaveURL(/\/t$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  // Phones: the teacher menu is collapsed behind a button (desktop: always shown).
  const menu = page.getByRole('button', { name: 'Mở menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('link', { name: 'Học viên', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Học viên' })).toBeVisible();
  await expect(page.getByText('Nguyễn Thị Mai')).toBeVisible();
});

test('student signs in, lands on the student home and cannot open /t', async ({ page }) => {
  await signIn(page, STUDENT);
  await expect(page).toHaveURL(/\/s$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Mai さん' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lớp học đang tham gia' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bài tập & Tài liệu' })).toBeVisible();
  await page.goto('/t');
  await expect(page).toHaveURL(/\/s$/);
  await page.goto('/t/students');
  await expect(page).toHaveURL(/\/s$/);
});

// Smoke journey 2 (DEVELOPMENT-PLAN §3.3): student requests a class, the teacher
// approves, the class shows under "Lớp của tôi" and its sessions under "Lịch".
// It changes data, so it runs once (desktop) on a freshly seeded database.
// Khoa starts with a pending request; the seed has N5 sessions from today.
test('student requests a class and the teacher approves it', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'changes data: desktop run only');
  const student = await (await browser.newContext()).newPage();
  await signIn(student, STUDENT_B);
  await expect(student).toHaveURL(/\/s$/);
  await student.getByRole('link', { name: 'Lớp học', exact: true }).click();
  const card = student.getByRole('article').filter({ hasText: 'N5-2027-01' });
  await expect(card.getByText('Đang chờ cô duyệt')).toBeVisible();
  await expect(card.getByText('₫')).toHaveCount(0); // no fee for students (OD-36)
  await card.getByRole('button', { name: 'Huỷ yêu cầu' }).click();
  // Our own confirmation dialog, not the browser's confirm().
  await student
    .getByRole('dialog', { name: 'Xác nhận' })
    .getByRole('button', { name: 'Đồng ý' })
    .click();
  await card.getByText('Xin vào lớp').click();
  await card.getByLabel('Lời nhắn cho cô (không bắt buộc)').fill('Em học buổi tối');
  await card.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(card.getByText('Đang chờ cô duyệt')).toBeVisible();

  const teacher = await (await browser.newContext()).newPage();
  await signIn(teacher, TEACHER);
  await expect(teacher).toHaveURL(/\/t$/);
  await teacher.goto('/t/requests');
  const row = teacher.getByRole('listitem').filter({ hasText: 'Trần Minh Khoa' });
  await expect(row.getByText('Lời nhắn: Em học buổi tối')).toBeVisible();
  await row.getByRole('button', { name: 'Duyệt', exact: true }).click();
  await expect(teacher.getByText('Không có yêu cầu nào đang chờ.')).toBeVisible();

  await student.reload();
  const mine = student.getByRole('region', { name: 'Lớp của tôi' });
  await expect(mine.getByText('N5-2027-01')).toBeVisible();

  // Phase 5: once in the class, the student sees its sessions and where they are (AC5.5).
  await student.getByRole('link', { name: 'Lịch', exact: true }).click();
  const upcoming = student.getByRole('region', { name: 'Sắp tới' });
  await expect(upcoming.getByText('18:00–19:30').first()).toBeVisible();
  await expect(upcoming.getByText(/Phòng học Lê Lợi/).first()).toBeVisible();

  // 13-Dec-2026: the same sessions as a month and as a week.
  const views = student.getByRole('group', { name: 'Cách xem lịch' });
  await views.getByRole('link', { name: 'Tháng' }).click();
  await expect(student.getByRole('heading', { name: /^Tháng \d+ năm \d{4}$/ })).toBeVisible();
  await expect(student.getByRole('heading', { name: 'Chi tiết các buổi học' })).toBeVisible();
  await views.getByRole('link', { name: 'Tuần' }).click();
  await expect(student.getByRole('heading', { name: 'Chi tiết các buổi học' })).toBeVisible();
  await views.getByRole('link', { name: 'Danh sách' }).click();
  await expect(student.getByRole('region', { name: 'Sắp tới' })).toBeVisible();
});

// Smoke journey 4 (DEVELOPMENT-PLAN §3.3, OD-38): the teacher creates the month's
// tuition, records Mai's payment in full and sees "Đã đóng". Desktop only (changes data).
test('teacher creates monthly tuition and records a payment', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'changes data: desktop run only');
  await signIn(page, TEACHER);
  await expect(page).toHaveURL(/\/t$/);
  await page.getByRole('link', { name: 'Học phí', exact: true }).click();
  await page.getByRole('button', { name: 'Xem trước' }).click();
  await page.getByRole('button', { name: /^Tạo \d+ khoản học phí$/ }).click();
  await expect(page.getByText(/^Đã tạo \d+ khoản học phí\.$/)).toBeVisible();

  const row = page
    .getByRole('listitem')
    .filter({ hasText: 'Nguyễn Thị Mai' })
    .filter({ hasText: /Hạn \d/ });
  await expect(row.getByText('Chưa đóng').or(row.getByText('Quá hạn'))).toBeVisible();
  await row.getByText('Ghi nhận đã đóng').click();
  await row.getByLabel('Mã giao dịch / ghi chú chuyển khoản').fill('CK 0001');
  await row.getByRole('button', { name: 'Xác nhận đã đóng' }).click();
  await expect(row.getByText(/^✓\sĐã đóng$/)).toBeVisible();
  await expect(row.getByText(/CK 0001/)).toBeVisible();
});

// Sign-out lives in the avatar menu (teacher sidebar / top bar, student header).
test('signing out from the avatar menu returns to sign-in', async ({ page }) => {
  await signIn(page, STUDENT);
  await expect(page).toHaveURL(/\/s$/);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /Menu tài khoản/ }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Tài khoản', 'Đổi mật khẩu', 'Đăng xuất']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.getByRole('button', { name: /Menu tài khoản/ }).click();
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

// "Add" forms open as a dialog over the list (intercepting route, @modal slot); the
// URL still works as a full page.
// 13-Dec-2026: dark mode is an iOS-style switch in the avatar menu, remembered in a cookie the layout reads.
test('the avatar menu switch turns dark mode on and it survives a reload', async ({ page }) => {
  await signIn(page, STUDENT);
  await expect(page).toHaveURL(/\/s$/);
  await page.waitForLoadState('networkidle');
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-theme', /.+/);
  await page.getByRole('button', { name: /Menu tài khoản/ }).click();
  const dark = page.getByRole('menuitemcheckbox', { name: 'Chế độ tối' });
  await expect(dark).toHaveAttribute('aria-checked', 'false');
  await dark.click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(dark).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(7, 9, 20)',
  );
  // "Theo thiết bị": the stored choice (attribute and cookie) goes away.
  await page.getByRole('button', { name: /Menu tài khoản/ }).click();
  await page.getByRole('menuitem', { name: 'Theo thiết bị' }).click();
  await expect(html).not.toHaveAttribute('data-theme', /.+/);
  await expect(page.getByText('Đang theo thiết bị của bạn')).toBeVisible();
});

test('the add-student form opens as a dialog and closes with Esc', async ({ page }) => {
  await signIn(page, TEACHER);
  await expect(page).toHaveURL(/\/t$/);
  await page.goto('/t/students');
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: 'Thêm học viên' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Thêm học viên' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/t\/students\/new$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/t\/students$/);
  // Opened directly (or reloaded) it is the full page, not a dialog.
  await page.goto('/t/students/new');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Thêm học viên' })).toBeVisible();
});

// CSV import (preview only: nothing is written, so the shared local database stays clean).
test('the teacher previews a student CSV import', async ({ page }) => {
  await signIn(page, TEACHER);
  await expect(page).toHaveURL(/\/t$/);
  await page.goto('/t/students/import');
  await page.waitForLoadState('networkidle');
  const csv = 'Họ tên,E-mail,Số điện thoại\nImport Preview,import.preview@example.com,0905123456\n';
  await page.locator('input[type="file"]').setInputFiles({
    name: 'hoc-vien.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv, 'utf8'),
  });
  // Step 2: the columns are guessed; step 3 shows the rows.
  await expect(
    page.getByRole('heading', { name: 'Mỗi cột trong file là thông tin gì?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.getByText('Import Preview')).toBeVisible();
  await expect(page.getByRole('button', { name: /Nhập 1 học viên/ })).toBeVisible();
});

// B3 (14-Dec-2026): the teacher's detail pages are split into tabs kept in the URL.
test('the class and student pages open on their first tab and follow ?tab=', async ({ page }) => {
  await signIn(page, TEACHER);
  await page.waitForURL('**/t**');

  await page.goto('/t/classes');
  await page.locator('a[href^="/t/classes/"]:not([href$="/new"])').first().click();
  await expect(page).toHaveURL(/\/t\/classes\/[0-9a-f-]{36}$/);
  const classTabs = page.getByRole('navigation', { name: 'Các phần của lớp' });
  await expect(classTabs.locator('[aria-current="page"]')).toHaveText('Học viên');
  await classTabs.getByRole('link', { name: 'Thông tin' }).click();
  await expect(page).toHaveURL(/\?tab=info$/);
  await expect(page.getByRole('heading', { name: 'Thông tin lớp' })).toBeVisible();
  await page.goto(page.url().split('?')[0] + '?tab=nonsense');
  await expect(classTabs.locator('[aria-current="page"]')).toHaveText('Học viên');

  await page.goto('/t/students');
  await page
    .getByRole('link', { name: /Nguyễn Thị Mai/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/t\/students\/[0-9a-f-]{36}$/);
  const studentTabs = page.getByRole('navigation', { name: 'Các phần của hồ sơ' });
  await expect(studentTabs.locator('[aria-current="page"]')).toHaveText('Hồ sơ');
  await studentTabs.getByRole('link', { name: 'Tài khoản' }).click();
  await expect(page).toHaveURL(/\?tab=account$/);
  await expect(page.getByRole('heading', { name: 'Tài khoản đăng nhập' })).toBeVisible();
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
