import { defineConfig, devices } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const channel = process.env.ADMINDESK_PLAYWRIGHT_CHANNEL
if (channel && channel !== 'chrome') throw new Error('Use the bundled Chromium browser or ADMINDESK_PLAYWRIGHT_CHANNEL=chrome.')

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  timeout: 25000,
  expect: { timeout: 7000 },
  outputDir: '.local/playwright/results',
  reporter: [['list'], ['html', { outputFolder: '.local/playwright/report', open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3211',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel } }],
  webServer: {
    command: `"${process.execPath}" scripts/e2e-server.mjs`,
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    url: 'http://127.0.0.1:3211',
    timeout: 60000,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
