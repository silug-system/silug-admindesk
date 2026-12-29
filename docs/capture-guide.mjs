/** Capture genuine local browser screens after QA releases the stable preview.
 * From workspace root: node silug-admindesk/docs/capture-guide.mjs
 * Uses installed Chrome and the devtool's existing Playwright dependency.
 * No production access, staff creation or board save is performed.
 */
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const docs = dirname(fileURLToPath(import.meta.url));
const workspace = resolve(docs, '../..');
const require = createRequire(resolve(workspace, 'silug-devtool/package.json'));
const { chromium, expect } = require('@playwright/test');
const values = Object.fromEntries((await readFile(resolve(workspace, '.local/admindesk-neon/owner.env'), 'utf8'))
  .split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => {
    const index = line.indexOf('=');
    return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')];
  }));
if (!values.ADMIN_BOOTSTRAP_EMAIL || !values.ADMIN_BOOTSTRAP_PASSWORD) throw new Error('Private local fixture credentials missing');
await mkdir(resolve(docs, 'assets'), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/*', route => {
    const destination = new URL(route.request().url());
    return destination.hostname === '127.0.0.1' && ['3200', '3003'].includes(destination.port)
      ? route.continue() : route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  const asset = name => resolve(docs, 'assets', `${name}.png`);
  const captured = [];
  const capture = async (name, locator, options = {}) => { await locator.screenshot({ path: asset(name), ...options }); captured.push(name); };
  await page.goto('http://127.0.0.1:3200');
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await capture('sign-in', page.locator('.app-frame'));
  await page.getByLabel('Email address').fill(values.ADMIN_BOOTSTRAP_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(values.ADMIN_BOOTSTRAP_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Board inventory', exact: true })).toBeVisible();
  await expect(page.locator('.table-scroll[aria-busy="false"]')).toBeVisible();
  await capture('inventory', page.locator('.workspace-content > section'));
  await page.getByRole('button', { name: 'Register board', exact: true }).first().click();
  const boardDialog = page.getByRole('dialog');
  await expect(boardDialog.getByRole('heading', { name: 'Register a board' })).toBeVisible();
  await boardDialog.getByLabel('Board ID', { exact: false }).fill('001122334455aabb');
  await boardDialog.getByLabel('Serial number').fill('SLG-EXAMPLE-0002');
  await capture('register-board', boardDialog);
  await boardDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  const provisional = page.locator('tbody tr').filter({ has: page.locator('.inline-note') }).first();
  await expect(provisional).toBeVisible();
  await provisional.locator('.board-link').click();
  await expect(boardDialog.getByRole('heading', { name: 'Board details', exact: true })).toBeVisible();
  await capture('board-details', boardDialog);
  await boardDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Mobile users', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mobile users', exact: true })).toBeVisible();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await capture('mobile-users', page.locator('.workspace-content > section'));
  await page.getByRole('button', { name: 'Organizations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Organizations', exact: true })).toBeVisible();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.locator('tbody tr .board-link').first().click();
  const orgDialog = page.getByRole('dialog', { name: 'Organization details' });
  await expect(orgDialog.locator('.detail-list')).toBeVisible();
  await capture('organization-details', orgDialog);
  await orgDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'AdminDesk staff', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'AdminDesk staff', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add staff', exact: true }).click();
  const staffDialog = page.getByRole('dialog');
  await staffDialog.getByLabel('Name', { exact: true }).fill('Example Staff');
  await staffDialog.getByLabel('Email address', { exact: true }).fill('example-staff@example.test');
  await capture('add-staff', staffDialog);
  await staffDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await capture('settings', page.locator('.workspace-content .settings-view'));
  await page.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Activity', exact: true })).toBeVisible();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  const activityTop = await page.locator('.workspace-content .page-heading').boundingBox();
  const activityLast = await page.locator('tbody tr').nth(7).boundingBox();
  if (!activityTop || !activityLast) throw new Error('Expected local activity rows missing');
  await page.screenshot({ path: asset('activity-log'), clip: { x: activityTop.x, y: activityTop.y, width: activityTop.width, height: activityLast.y + activityLast.height - activityTop.y }, mask: [page.locator('tbody td:nth-child(2)'), page.locator('tbody td:nth-child(5)')], maskColor: '#263247' });
  captured.push('activity-log');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible();
  await writeFile(resolve(docs, 'capture-provenance.json'), JSON.stringify({ appVersion: '0.1.0', framework: 'Nuxt 4.7.1', capturedAtUtc: new Date().toISOString(), platform: 'Windows headless Chrome browser preview', frontend: 'http://127.0.0.1:3200', backend: 'http://127.0.0.1:3003', database: 'Isolated local PostgreSQL acceptance fixtures; not Neon', screenshots: captured.map(name => `assets/${name}.png`), writes: 'Sign-in/sign-out session only; inventory read can perform bounded reconciliation. Board and staff forms cancelled.', sanitization: 'Test data only; Activity staff identity and detail cells masked; no generated staff password captured', nativeEvidence: false, physicalBoardEvidence: false }, null, 2) + '\n');
  console.log(`PASS: ${captured.length} genuine local screenshots; example forms cancelled; session signed out.`);
  await context.close();
} finally { await browser.close(); }
