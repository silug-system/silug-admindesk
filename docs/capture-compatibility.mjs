/** Genuine UI capture with a local mocked compatibility response; no real login. */
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const docs = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(docs, '../../silug-devtool/package.json'));
const { chromium, expect } = require('@playwright/test');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let compatibilityReads = 0, blockedRequests = 0;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === 'http://127.0.0.1:3200') return route.continue();
    if (url.origin === 'http://127.0.0.1:3003' && url.pathname === '/admin/compatibility') {
      const headers = { 'access-control-allow-origin': 'http://127.0.0.1:3200', 'access-control-allow-headers': 'content-type,x-silug-admin-api-version', 'access-control-allow-methods': 'GET,OPTIONS' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (request.method() === 'GET') { compatibilityReads++; return route.fulfill({ status: 200, headers, json: { api: 'silug-admindesk', supportedApiVersions: [2] } }); }
    }
    blockedRequests++;
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:3200');
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk' })).toBeVisible();
  await page.getByLabel('Email address').fill('compatibility@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Mock-only-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Required AdminDesk API version: 1.');
  await expect(page.getByRole('alert')).toContainText('Backend-supported AdminDesk API versions: 2.');
  if (compatibilityReads !== 1 || blockedRequests !== 0) throw new Error('Unexpected request boundary; no capture accepted');
  await page.getByLabel('Password', { exact: true }).fill('');
  await page.getByLabel('Email address').fill('');
  await page.locator('.login-form-wrap').screenshot({ path: resolve(docs, 'assets/backend-compatibility.png') });
  await writeFile(resolve(docs, 'compatibility-capture-provenance.json'), JSON.stringify({ appVersion: '0.1.0', capturedAtUtc: new Date().toISOString(), platform: 'Windows headless Chrome browser preview', frontend: 'http://127.0.0.1:3200', response: 'Playwright-intercepted GET local API3003/admin/compatibility; supportedApiVersions [2]', screenshot: 'assets/backend-compatibility.png', requiredApiVersion: 1, realAuthenticationRequests: 0, credentials: 'Fake values cleared before capture', nativeEvidence: false, physicalBoardEvidence: false }, null, 2) + '\n');
  console.log('PASS: genuine UI mismatch figure; required API1 / mocked server API2; no authentication request.');
} finally { await browser.close(); }
