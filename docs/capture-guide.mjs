/** Capture genuine local browser screens after QA releases the stable preview.
 * From workspace root: Node22 --experimental-strip-types silug-admindesk/docs/capture-guide.mjs
 * Start the isolated scripts/e2e-server.mjs first; uses installed Chrome.
 * No production access, staff creation or board save is performed.
 */
import { createRequire } from 'node:module';
import { writeFile, mkdir } from 'node:fs/promises';
import { MockAdminApi, testEmail, testPassword } from '../tests/e2e/fixtures.ts';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const docs = dirname(fileURLToPath(import.meta.url));
const workspace = resolve(docs, '../..');
const require = createRequire(resolve(workspace, 'silug-admindesk/package.json'));
const { chromium, expect } = require('@playwright/test');
await mkdir(resolve(docs, 'assets'), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const api = new MockAdminApi(); await api.install(page);
  const asset = name => resolve(docs, 'assets', `${name}.png`);
  const captured = [];
  const capture = async (name, locator, options = {}) => { await locator.screenshot({ path: asset(name), ...options }); captured.push(name); };
  await page.goto('http://127.0.0.1:3211');
  try { await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible({ timeout: 20000 }); }
  catch (error) { console.log(JSON.stringify({ requests: api.requests.map(value => value.path), unexpected: api.unexpectedRequests, errors: api.pageErrors, main: await page.locator('main').innerText() })); throw error; }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await capture('sign-in', page.locator('.app-frame'));
  await page.getByRole('button', { name: 'Open Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole('button', { name: 'Back to sign in' })).toBeVisible();
  const anonTop = await page.getByRole('button', { name: 'Back to sign in' }).boundingBox();
  const anonBottom = await page.locator('.settings-view').boundingBox();
  if (!anonTop || !anonBottom) throw new Error('Signed-out settings unavailable');
  await page.screenshot({ path: asset('settings-signed-out'), clip: { x: anonTop.x, y: anonTop.y, width: anonBottom.width, height: anonBottom.y+anonBottom.height-anonTop.y } });
  captured.push('settings-signed-out');
  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await page.getByLabel('Email address').fill(testEmail);
  await page.getByLabel('Password', { exact: true }).fill(testPassword);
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
  await expect(page).toHaveURL(/\/boards\/0011223344556677$/);
  await expect(page.getByRole('heading', { name: 'Inventory record' })).toBeVisible();
  await capture('board-details', page.locator('.board-page-grid > section').first());
  const operations = page.getByRole('heading', { name: 'Operational snapshot' }).locator('..');
  const location = page.getByRole('heading', { name: 'Last reported location' }).locator('..');
  await location.scrollIntoViewIfNeeded();
  const firstBox = await operations.boundingBox(), lastBox = await location.boundingBox();
  if (!firstBox || !lastBox) throw new Error('Operational panels unavailable');
  await page.screenshot({ path: asset('board-operational'), clip: { x: Math.min(firstBox.x,lastBox.x), y: firstBox.y, width: Math.max(firstBox.x+firstBox.width,lastBox.x+lastBox.width)-Math.min(firstBox.x,lastBox.x), height: Math.max(firstBox.y+firstBox.height,lastBox.y+lastBox.height)-firstBox.y } });
  captured.push('board-operational');
  api.boards[0].notes = 'External fixture update';
  await Promise.all([page.waitForResponse(response => response.url().endsWith('/details') && response.status() === 200), page.getByRole('button', { name: 'Refresh', exact: true }).click()]);
  await expect(page.getByRole('heading', { name: 'Inventory record' })).toBeVisible();
  console.log('Refresh check Notes value:', await page.locator('.board-page-grid textarea[name="notes"]').inputValue());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Inventory record' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to inventory' }).click();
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
  await capture('activity-log', page.locator('.workspace-content > section'), { mask: [page.locator('tbody td:nth-child(2)'), page.locator('tbody td:nth-child(5)')], maskColor: '#263247' });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible();
  api.compatibilityBody = { api: 'silug-admindesk', supportedApiVersions: [2] };
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Required AdminDesk API version: 1');
  await capture('backend-compatibility', page.getByRole('alert'));
  if (api.unexpectedRequests.length || api.pageErrors.length) throw new Error('Unexpected request/page error');
  await writeFile(resolve(docs, 'capture-provenance.json'), JSON.stringify({ appVersion: '0.1.0', framework: 'Nuxt 4.7.1', capturedAtUtc: new Date().toISOString(), platform: 'Fresh headless Chrome website', frontend: 'http://127.0.0.1:3211', api: 'Controlled Playwright responses at loopback 3212; no API listener, database or cloud requests', screenshots: captured.map(name => `assets/${name}.png`), writes: 'Mock responses only; board/staff forms cancelled', sanitization: 'Example identities; Activity actor/detail cells masked; no generated password', compatibility: 'API2 mocked response while website requires API1', unexpectedRequests: 0, pageErrors: 0, deployedWebsiteEvidence: false, physicalBoardEvidence: false }, null, 2) + '\n');
  console.log(`PASS: ${captured.length} genuine local screenshots; example forms cancelled; session signed out.`);
  await context.close();
} finally { await browser.close(); }
