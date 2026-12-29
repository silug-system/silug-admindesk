/** One genuine website staff-role capture. Start the isolated e2e server first.
 * Run with Node22 --experimental-strip-types; all API responses are fixtures.
 */
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MockAdminApi, testEmail, testPassword } from '../tests/e2e/fixtures.ts';
const docs = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(docs, '../package.json'));
const { chromium, expect } = require('@playwright/test');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const api = new MockAdminApi(); await api.install(page);
  await page.goto('http://127.0.0.1:3211');
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible({ timeout: 20000 });
  await page.getByLabel('Email address').fill(testEmail);
  await page.getByLabel('Password', { exact: true }).fill(testPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Board inventory', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'AdminDesk staff', exact: true }).click();
  await page.getByRole('button', { name: 'Add staff', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const role = dialog.getByRole('combobox', { name: 'Role', exact: true });
  expect(await role.locator('option').allTextContents()).toEqual(['Viewer', 'Admin']);
  await dialog.getByLabel('Name', { exact: true }).fill('Example Staff');
  await dialog.getByLabel('Email address', { exact: true }).fill('example-staff@example.test');
  await role.selectOption('administrator');
  await expect(dialog).toContainText('Admin: manages inventory and staff; views mobile directories, location and telemetry.');
  await dialog.screenshot({ path: resolve(docs, 'assets/add-staff.png') });
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(api.requests.some(item => item.method === 'POST' && item.path === '/admin/staff')).toBe(false);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible();
  expect(api.unexpectedRequests).toEqual([]); expect(api.pageErrors).toEqual([]);
  await writeFile(resolve(docs, 'staff-role-capture-provenance.json'), JSON.stringify({ appVersion: '0.1.0', capturedAtUtc: new Date().toISOString(), screenshot: 'assets/add-staff.png', platform: 'Fresh headless Chrome website', frontend: 'http://127.0.0.1:3211', api: 'Controlled loopback3212 responses; no backend/database/cloud connection', staffOptions: ['Viewer','Admin'], selectedStoredValue: 'administrator', mobileRolesChanged: false, createdStaffAccounts: 0, generatedPasswords: 0, unexpectedRequests: 0, pageErrors: 0, deployedWebsiteEvidence: false }, null, 2) + '\n');
  console.log('PASS: one genuine staff form; exactly Viewer/Admin; Admin selected; cancelled without account creation.');
} finally { await browser.close(); }
