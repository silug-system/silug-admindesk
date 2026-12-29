import { defineConfig } from '@playwright/test'

if (process.platform !== 'win32') throw new Error('Native window tests require Windows and Microsoft Edge WebView2.')

export default defineConfig({
  testDir: './tests/native',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 120000,
  expect: { timeout: 8000 },
  outputDir: '.local/native-tests/results',
  reporter: [['list'], ['html', { outputFolder: '.local/native-tests/report', open: 'never' }]],
})
