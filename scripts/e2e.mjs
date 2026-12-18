/**
 * End-to-end smoke test against the full stack:
 *   React (Vite :5173) -> .NET 11 Web API (:5000) -> MSSQL (.\SQLEXPRESS / OsakaSpa)
 * Usage: start backend (`npm run api`) and frontend (`npm run dev`), then `npm run e2e`.
 */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const CHROME =
  process.env.CHROME_PATH ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => existsSync(p));
const SHOT_DIR = process.env.SHOT_DIR;
if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });

let failures = 0;
const go = async (p, url) => {
  await p.goto(url);
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.locator('.page-loading').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(150);
};
const ok = (cond, msg) => {
  console.log(`${cond ? '✔' : '✘'} ${msg}`);
  if (!cond) failures++;
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const errors = [];
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/maps\.google|ERR_|favicon|400|401/i.test(m.text()) && errors.push(`console: ${m.text()}`));
};

/* ---------------- Desktop functional flow ---------------- */
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'vi-VN' });
const page = await ctx.newPage();
watch(page);

// Backend health via Vite proxy
const health = await page.request.get(`${BASE}/api/health`);
const healthJson = await health.json();
ok(health.ok() && /SqlServer/i.test(healthJson.database ?? ''), `API & MSSQL healthy (${healthJson.database})`);

await go(page, BASE + '/');
ok((await page.title()).includes('OSAKA SPA'), 'home loads with title');

// Dropdown menu auto-collapse test (hover -> click Dịch vụ -> must close immediately; hover -> click item -> must close immediately)
const ddItem = page.locator('.nav__item--dd');
const ddMenu = page.locator('.nav__dropdown');
await ddItem.hover();
await page.waitForTimeout(250);
ok(await ddItem.evaluate((el) => el.classList.contains('is-open')), 'service dropdown opens on hover');
await ddItem.locator('.nav__dd-head a').click();
await page.waitForLoadState('networkidle').catch(() => {});
await page.waitForTimeout(250);
ok(
  !(await ddItem.evaluate((el) => el.classList.contains('is-open'))) &&
    (await ddMenu.evaluate((el) => getComputedStyle(el).visibility === 'hidden')),
  'service dropdown collapses immediately after clicking "Dịch vụ"',
);

await page.mouse.move(10, 10);
await ddItem.hover();
await page.waitForTimeout(250);
await ddMenu.getByRole('link', { name: 'Massage trị liệu' }).click();
await page.waitForLoadState('networkidle').catch(() => {});
await page.waitForTimeout(250);
ok(
  page.url().includes('/dich-vu/massage-tri-lieu') &&
    !(await ddItem.evaluate((el) => el.classList.contains('is-open'))) &&
    (await ddMenu.evaluate((el) => getComputedStyle(el).visibility === 'hidden')),
  'service dropdown collapses immediately after clicking a service item',
);

// Caret toggle + Escape close
await page.mouse.move(10, 10);
await ddItem.locator('.nav__caret').click();
await page.waitForTimeout(150);
ok(await ddItem.evaluate((el) => el.classList.contains('is-open')), 'service dropdown opens on caret click');
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
ok(!(await ddItem.evaluate((el) => el.classList.contains('is-open'))), 'service dropdown closes on Escape');

// Home interactions
await go(page, BASE + '/');
ok((await page.locator('.hero .dots__dot').count()) === 4, 'hero has 4 slide dots');
await page.locator('.hero .dots__dot').nth(2).click();
ok((await page.locator('.hero .dots__dot').nth(2).getAttribute('aria-selected')) === 'true', 'hero dot navigation works');

// Favourite treatment tabs
await page.getByRole('tab', { name: 'Gội đầu dưỡng sinh' }).first().click();
ok(await page.locator('.fav__grid').getByText('Gội đầu thảo dược Nhật 60 phút').isVisible(), 'treatment tabs switch category');

// FAQ accordion
const faqBtn = page.locator('.faq .accordion__btn').first();
await faqBtn.click();
ok((await faqBtn.getAttribute('aria-expanded')) === 'true', 'FAQ accordion opens');

// Live API Search overlay
await page.keyboard.press('/');
await page.locator('.search input').fill('goi dau');
await page.locator('.search__result').filter({ hasText: 'Gội đầu dưỡng sinh' }).first().waitFor({ timeout: 5000 });
ok(await page.locator('.search__result').filter({ hasText: 'Gội đầu dưỡng sinh' }).first().isVisible(), 'diacritic-insensitive API search finds “Gội đầu dưỡng sinh”');
await page.keyboard.press('Escape');

// Promotion modal
await page.locator('.promo-card').first().click();
ok(await page.getByRole('dialog', { name: 'Chi tiết ưu đãi' }).isVisible(), 'promotion detail modal opens');
await page.keyboard.press('Escape');

// Booking flow -> real .NET 11 API + MSSQL
await page.locator('.header__cta').click();
const dlg = page.getByRole('dialog', { name: 'Đặt lịch hẹn' });
ok(await dlg.isVisible(), 'booking modal opens from header');
await dlg.getByRole('button', { name: /Đặt lịch ngay/i }).click();
await dlg.locator('.bform__error').first().waitFor({ timeout: 5000 });
ok((await dlg.locator('.bform__error').count()) >= 5, 'empty submit shows server validation errors');

const future = new Date(Date.now() + 86400000 * 2);
const iso = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`;
await dlg.getByLabel('Họ và tên').fill('Nguyễn Thị Test');
await dlg.getByLabel('Số điện thoại').fill('0912 345 678');
await dlg.getByLabel('Số lượng người').fill('2');
await dlg.getByLabel('Chọn cơ sở').selectOption('linh-nam');
await dlg.getByLabel('Chọn dịch vụ').selectOption('tl-co-vai-gay-nu');
await dlg.getByLabel('Ngày hẹn').fill(iso);
await dlg.getByLabel('Giờ hẹn').locator('option[value="14:00"]').waitFor({ state: 'attached', timeout: 5000 });
await dlg.getByLabel('Giờ hẹn').selectOption('14:00');
ok((await dlg.locator('.bform__summary').innerText()).includes('475.000đ'), 'group discount reflected in estimate (2 × 250k − 5%)');
await dlg.getByRole('button', { name: /Đặt lịch ngay/i }).click();
await dlg.locator('.bsuccess__code').waitFor({ timeout: 5000 });
const code = (await dlg.locator('.bsuccess__code').innerText()).trim();
ok(/^OSK-\d{6}-[A-Z2-9]{4}$/.test(code), `booking created in MSSQL with code ${code}`);
await page.keyboard.press('Escape');

// Lookup + cancel via .NET 11 API
await go(page, `${BASE}/lich-hen?q=${code}`);
ok((await page.locator('.booking-item').count()) === 1, 'booking found on lookup page from MSSQL');
page.once('dialog', (d) => d.accept());
await page.getByRole('button', { name: 'Hủy lịch' }).click();
await page.locator('.booking-item .status', { hasText: 'Đã hủy' }).waitFor({ timeout: 5000 });
ok((await page.locator('.booking-item .status').innerText()).includes('Đã hủy'), 'booking cancelled in MSSQL');

// Admin page protected by JWT login + BranchAdmin isolation + Realtime SSE incoming orders
const adminPage = await ctx.newPage();
watch(adminPage);
await go(adminPage, `${BASE}/admin`);
ok(await adminPage.locator('.admin-login').isVisible(), 'admin page requires login when unauthenticated');
await adminPage.getByLabel('Tên đăng nhập').fill('admin');
await adminPage.getByLabel('Mật khẩu').fill('wrongpass');
await adminPage.getByRole('button', { name: 'Đăng nhập' }).click();
await adminPage.locator('.admin-login .bform__error').waitFor({ timeout: 5000 });
ok(await adminPage.locator('.admin-login .bform__error').isVisible(), 'admin rejects invalid credentials');

// 1. Login as BranchAdmin (Nghĩa Tân)
await adminPage.getByLabel('Tên đăng nhập').fill('nghiatan');
await adminPage.getByLabel('Mật khẩu').fill('NghiaTan@2026');
await adminPage.getByRole('button', { name: 'Đăng nhập' }).click();
await adminPage.locator('.live-pill--live').waitFor({ timeout: 8000 });
ok(await adminPage.locator('.live-pill--live').isVisible(), 'admin connects to realtime SSE order stream');
ok(
  (await adminPage.locator('.scope-badge').innerText()).includes('Nghĩa Tân') &&
    (await adminPage.locator('.locked-branch-pill').isVisible()),
  'BranchAdmin shows locked Nghĩa Tân branch scope',
);
ok(
  (await adminPage.locator('.table tbody tr').filter({ hasText: code }).count()) === 0,
  'BranchAdmin (Nghĩa Tân) cannot see Lĩnh Nam booking',
);
ok(
  (await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Quản lý admin/i }).count()) === 0 &&
    (await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Cấu hình Mail/i }).count()) === 0,
  'BranchAdmin does not see SuperAdmin account or mail config items',
);

// 2. Customer creates a new Nghĩa Tân booking on tab 1 -> must push live to BranchAdmin tab 2 without refresh
await go(page, `${BASE}/`);
await page.locator('.header__cta').click();
const dlg2 = page.getByRole('dialog', { name: 'Đặt lịch hẹn' });
await dlg2.getByLabel('Họ và tên').fill('Trần Minh Test');
await dlg2.getByLabel('Số điện thoại').fill('0912 777 888');
await dlg2.getByLabel('Email').fill('minh.test@example.com');
await dlg2.getByLabel('Số lượng người').fill('1');
await dlg2.getByLabel('Chọn cơ sở').selectOption('nghia-tan');
await dlg2.getByLabel('Chọn dịch vụ').selectOption('tl-co-vai-gay-nu');
await dlg2.getByLabel('Ngày hẹn').fill(iso);
await dlg2.getByLabel('Giờ hẹn').locator('option[value="15:00"]').waitFor({ state: 'attached', timeout: 5000 });
await dlg2.getByLabel('Giờ hẹn').selectOption('15:00');
await dlg2.getByRole('button', { name: /Đặt lịch ngay/i }).click();
await dlg2.locator('.bsuccess__code').waitFor({ timeout: 5000 });
const ntCode = (await dlg2.locator('.bsuccess__code').innerText()).trim();
await page.keyboard.press('Escape');

// Assert Nghĩa Tân admin receives order automatically in real time with MỚI badge
const liveRow = adminPage.locator('.table tbody tr').filter({ hasText: ntCode });
await liveRow.waitFor({ timeout: 6000 });
ok(
  (await liveRow.locator('.badge-new').isVisible()),
  `BranchAdmin receives customer booking ${ntCode} in real time with MỚI badge`,
);
await liveRow.getByRole('button', { name: 'Xác nhận' }).click();
await liveRow.locator('.status', { hasText: 'Đã xác nhận' }).waitFor({ timeout: 5000 });
ok(
  (await liveRow.locator('.status').innerText()).includes('Đã xác nhận'),
  'BranchAdmin confirms incoming branch booking',
);

// Logout BranchAdmin
await adminPage.locator('.adm-sidebar').getByRole('button', { name: 'Đăng xuất' }).click();
await adminPage.locator('.admin-login').waitFor({ timeout: 5000 });

// 3. Login as SuperAdmin -> sees all branches + account & branch configuration
await adminPage.getByLabel('Tên đăng nhập').fill('admin');
await adminPage.getByLabel('Mật khẩu').fill('OsakaSpa@2026');
await adminPage.getByRole('button', { name: 'Đăng nhập' }).click();
await adminPage.locator('.table tbody tr').filter({ hasText: code }).waitFor({ timeout: 5000 });
ok(
  (await adminPage.locator('.scope-badge').innerText()).includes('Quản trị tổng') &&
    (await adminPage.locator('.table tbody tr').filter({ hasText: code }).count()) === 1 &&
    (await adminPage.locator('.table tbody tr').filter({ hasText: ntCode }).count()) === 1,
  'SuperAdmin sees bookings across all branches',
);

// SuperAdmin Branch Config & Account CRUD
await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Cấu hình cơ sở/i }).click();
await adminPage.locator('.branch-config-card').first().waitFor({ timeout: 5000 });
ok((await adminPage.locator('.branch-config-card').count()) === 3, 'SuperAdmin sees configuration cards for all 3 branches');
await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Quản lý admin/i }).click();
await adminPage.locator('.table tbody tr').filter({ hasText: 'nghiatan' }).waitFor({ timeout: 5000 });
ok(
  (await adminPage.locator('.table tbody tr').filter({ hasText: 'nghiatan' }).count()) === 1 &&
    (await adminPage.locator('.table tbody tr').filter({ hasText: 'linhnam' }).count()) === 1 &&
    (await adminPage.locator('.table tbody tr').filter({ hasText: 'phudo' }).count()) === 1,
  'SuperAdmin sees seeded accounts for all 3 branches',
);

await adminPage.getByRole('button', { name: '+ Thêm tài khoản' }).click();
const accDlg = adminPage.getByRole('dialog', { name: 'Tạo tài khoản cơ sở' });
await accDlg.getByLabel('Tên đăng nhập mới').fill('testphudo');
await accDlg.getByLabel('Tên hiển thị').fill('Lễ tân Test Phú Đô');
await accDlg.getByLabel('Cơ sở phụ trách').selectOption('phu-do');
await accDlg.getByLabel('Mật khẩu tài khoản').fill('Test@1234');
await accDlg.getByRole('button', { name: 'Tạo tài khoản' }).click();
await adminPage.locator('.table tbody tr').filter({ hasText: 'testphudo' }).waitFor({ timeout: 5000 });
await adminPage.locator('.branch-chip').filter({ hasText: 'Phú Đô' }).click();
ok(
  (await adminPage.locator('.table tbody tr').filter({ hasText: 'testphudo' }).count()) === 1,
  'SuperAdmin creates branch-scoped account and filters by Phú Đô',
);
adminPage.once('dialog', (d) => d.accept());
await adminPage.locator('.table tbody tr').filter({ hasText: 'testphudo' }).getByRole('button', { name: 'Xóa' }).click();
await adminPage.locator('.table tbody tr').filter({ hasText: 'testphudo' }).waitFor({ state: 'detached', timeout: 5000 });
ok(
  (await adminPage.locator('.table tbody tr').filter({ hasText: 'testphudo' }).count()) === 0,
  'SuperAdmin deletes temporary branch account cleanly',
);

// 4. Cẩm nang Article CMS: create with Heading 1 & Heading 2, edit headings, view live, delete
await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Danh sách bài viết/i }).click();
await adminPage.locator('.art-manager .table tbody tr').first().waitFor({ timeout: 5000 });
ok((await adminPage.locator('.art-manager .table tbody tr').count()) >= 6, 'Admin sees seeded Cẩm nang articles');

await adminPage.getByRole('button', { name: '+ Viết bài mới' }).click();
await adminPage.locator('.art-editor').waitFor({ timeout: 5000 });
await adminPage.locator('.art-title-input').fill('Bí quyết dưỡng sinh Nhật Bản Test');
// Fill initial blocks: #1 p, #2 h1, #3 h2, #4 p
await adminPage.locator('.art-block').nth(0).locator('.blk-input').fill('Đoạn mở đầu bài viết cẩm nang.');
await adminPage.locator('.art-block').nth(1).locator('.blk-input').fill('Heading 1: Nguyên lý dưỡng sinh');
await adminPage.locator('.art-block').nth(2).locator('.blk-input').fill('Heading 2: Các bước thực hiện');
await adminPage.locator('.art-block').nth(3).locator('.blk-input').fill('Nội dung chi tiết hướng dẫn thực hành.');

// Verify live preview shows both H1 and H2
ok(
  (await adminPage.locator('.art-preview h1.article__h1').innerText()).includes('Heading 1: Nguyên lý dưỡng sinh') &&
    (await adminPage.locator('.art-preview .article__body h2').innerText()).includes('Heading 2: Các bước thực hiện'),
  'Cẩm nang editor live preview renders Heading 1 and Heading 2',
);

await adminPage.getByRole('button', { name: 'Đăng bài lên Cẩm nang' }).click();
const newArtRow = adminPage.locator('.art-manager .table tbody tr').filter({ hasText: 'Bí quyết dưỡng sinh Nhật Bản Test' });
await newArtRow.waitFor({ timeout: 5000 });
ok((await newArtRow.count()) === 1, 'New Cẩm nang article saved to MSSQL and listed in Admin');

// Visit public article page and verify H1 & H2 render
await go(page, `${BASE}/cam-nang/bi-quyet-duong-sinh-nhat-ban-test`);
ok(
  (await page.locator('.article__body h1.article__h1').innerText()).includes('Heading 1: Nguyên lý dưỡng sinh') &&
    (await page.locator('.article__body h2').innerText()).includes('Heading 2: Các bước thực hiện'),
  'Published Cẩm nang article renders Heading 1 and Heading 2 publicly',
);

// Edit article: switch block #2 from H1 -> H2 and block #3 from H2 -> H1
await newArtRow.getByRole('button', { name: 'Sửa bài' }).click();
await adminPage.locator('.art-editor').waitFor({ timeout: 5000 });
await adminPage.locator('.art-block').nth(1).getByRole('button', { name: 'H2', exact: true }).click();
await adminPage.locator('.art-block').nth(2).getByRole('button', { name: 'H1', exact: true }).click();
await adminPage.locator('.art-block').nth(2).locator('.blk-input').fill('Heading 1 đã chỉnh sửa');
await adminPage.getByRole('button', { name: 'Lưu thay đổi bài viết' }).click();
await newArtRow.waitFor({ timeout: 5000 });

await go(page, `${BASE}/cam-nang/bi-quyet-duong-sinh-nhat-ban-test`);
ok(
  (await page.locator('.article__body h1.article__h1').innerText()).includes('Heading 1 đã chỉnh sửa') &&
    (await page.locator('.article__body h2').innerText()).includes('Heading 1: Nguyên lý dưỡng sinh'),
  'Edited Heading 1 / Heading 2 changes reflect immediately on public article page',
);

// Clean up test article
adminPage.once('dialog', (d) => d.accept());
await newArtRow.getByRole('button', { name: 'Xóa' }).click();
await newArtRow.waitFor({ state: 'detached', timeout: 5000 });
ok((await newArtRow.count()) === 0, 'Test Cẩm nang article deleted cleanly');

// 5. Email Configuration (SMTP + per-branch order receiver emails + logs)
await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Cấu hình Mail/i }).click();
await adminPage.getByLabel('Máy chủ SMTP').waitFor({ timeout: 5000 });
ok(
  (await adminPage.getByLabel('Email nhận đơn Cơ sở Nghĩa Tân').isVisible()) &&
    (await adminPage.getByLabel('Email nhận đơn Cơ sở Lĩnh Nam').isVisible()) &&
    (await adminPage.getByLabel('Email nhận đơn Cơ sở Phú Đô').isVisible()),
  'SuperAdmin sees SMTP & per-branch order notification email config',
);
await adminPage.getByLabel('Email nhận đơn Cơ sở Nghĩa Tân').fill('nghiatan@osakaspa.vn');
await adminPage.getByRole('button', { name: 'Lưu cấu hình Mail' }).click();
await adminPage.getByText(/Đã lưu cấu hình Email/i).waitFor({ timeout: 5000 });
ok(true, 'SuperAdmin saves SMTP and branch email settings to MSSQL');

// Check resend confirmation button appears inside Order Detail modal when booking has customer email
await adminPage.locator('.adm-sidebar').getByRole('button', { name: /Đơn đặt lịch/i }).click();
await adminPage.locator('.table tbody tr').filter({ hasText: ntCode }).getByRole('button', { name: 'Chi tiết' }).click();
const detailDlg = adminPage.getByRole('dialog', { name: 'Chi tiết đơn đặt lịch' });
await detailDlg.waitFor({ timeout: 5000 });
ok(
  await detailDlg.getByRole('button', { name: 'Gửi mail xác nhận' }).isVisible(),
  'Order detail modal shows "Gửi mail xác nhận" button for bookings with customer email',
);
await adminPage.keyboard.press('Escape');

await adminPage.locator('.adm-sidebar').getByRole('button', { name: 'Đăng xuất' }).click();
await adminPage.locator('.admin-login').waitFor({ timeout: 5000 });
ok(await adminPage.locator('.admin-login').isVisible(), 'admin logout returns to login screen');
await adminPage.close();

// Landing page + consultation persisted to MSSQL
await go(page, `${BASE}/dich-vu/massage-tri-lieu`);
ok(await page.locator('.lhero__title').innerText().then((t) => /ĐÁNH THỨC/i.test(t)), 'service landing renders');
await page.locator('.tl-card').first().click();
ok((await page.locator('.lbook .bform__summary').innerText()).includes('Nghĩa Tân'), 'timeline branch selection updates booking form');
ok((await page.locator('.lothers .svc-card').count()) === 4, '“Khám phá dịch vụ khác” shows 4 other services');
await page.locator('.lpkg .pkg-card button', { hasText: 'Nhận tư vấn' }).first().click();
const consult = page.getByRole('dialog', { name: 'Nhận tư vấn miễn phí' });
await consult.getByLabel('Họ và tên').fill('Lê Văn An');
await consult.getByLabel('Số điện thoại').fill('0987654321');
await consult.getByRole('button', { name: /Gửi yêu cầu/ }).click();
await consult.locator('.bsuccess').waitFor({ timeout: 5000 });
ok(await consult.locator('.bsuccess').isVisible(), 'consultation request saved to MSSQL');
await page.keyboard.press('Escape');

// Price page filters
await go(page, `${BASE}/bang-gia?tab=massage-tri-lieu&gender=nam&sort=price-asc`);
ok((await page.locator('.price-row').count()) === 2, 'price list filters by category + gender');
await go(page, `${BASE}/bang-gia?q=tam%20trang`);
ok((await page.locator('.price-row h3').first().innerText()).includes('Tắm trắng'), 'price search works without diacritics');

// Blog
await go(page, `${BASE}/cam-nang?cat=${encodeURIComponent('Chăm sóc da')}`);
ok((await page.locator('.article-card').count()) === 2, 'blog category filter');
await page.locator('.article-card h3 a').first().click();
ok(await page.locator('.article__title').waitFor({ timeout: 5000 }).then(() => true, () => false), 'article page opens');

// 404 + unknown service
await go(page, `${BASE}/khong-ton-tai`);
ok(await page.getByText('Không tìm thấy trang').isVisible(), '404 page for unknown route');
await go(page, `${BASE}/dich-vu/abc`);
ok(await page.getByText('Không tìm thấy trang').isVisible(), 'unknown service redirects to 404');

for (const p of ['/ve-chung-toi', '/dich-vu', '/lien-he', '/chinh-sach/dieu-khoan', '/chinh-sach/bao-mat']) {
  await go(page, BASE + p);
  ok(await page.locator('h1').first().isVisible(), `page ${p} renders`);
}

/* ---------------- Mobile layout checks ---------------- */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const m = await mctx.newPage();
watch(m);
for (const p of ['/', '/dich-vu/massage-tri-lieu', '/bang-gia', '/lien-he']) {
  await go(m, BASE + p);
  await m.waitForTimeout(300);
  const overflow = await m.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, window.innerWidth) - 390);
  ok(overflow <= 0, `no horizontal overflow on mobile ${p} (${overflow}px)`);
  if (SHOT_DIR) await m.screenshot({ path: join(SHOT_DIR, `m${p.replace(/\W+/g, '_') || '_home'}.png`), fullPage: true });
}
await go(m, BASE + '/');
await m.locator('.burger').click();
ok(await m.locator('.header__nav.is-open').isVisible(), 'mobile menu opens');

ok(errors.length === 0, `no runtime errors${errors.length ? ':\n  ' + errors.join('\n  ') : ''}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
