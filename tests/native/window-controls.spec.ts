import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { NativeApplication, nativeEvidenceDirectory } from './driver'

test('real titlebar controls, Settings visibility, recovery and saved preferences work in a native window', async () => {
  const app = new NativeApplication()
  try {
    await app.initialize()
    let page = app.page!
    const maximize = () => page.getByRole('button', { name: 'Maximize or restore window', exact: true })
    const minimize = () => page.getByRole('button', { name: 'Minimize window', exact: true })
    const close = () => page.getByRole('button', { name: 'Close window', exact: true })
    await expect(minimize()).toBeVisible()
    await expect(maximize()).toBeVisible()
    await expect(close()).toBeVisible()

    await maximize().click()
    await expect.poll(async () => (await app.window()).maximized, { timeout: 12000 }).toBe(true)
    await app.observe('maximized-by-titlebar')
    await maximize().click()
    await expect.poll(async () => (await app.window()).maximized, { timeout: 12000 }).toBe(false)
    await app.observe('restored-by-titlebar')
    await minimize().click()
    await expect.poll(async () => (await app.window()).minimized, { timeout: 12000 }).toBe(true)
    await app.observe('minimized-by-titlebar')
    await app.window('restore')
    await expect.poll(async () => (await app.window()).minimized, { timeout: 12000 }).toBe(false)

    await page.getByRole('button', { name: 'Open Settings', exact: true }).click()
    let settings = page.getByRole('dialog', { name: 'Settings', exact: true })
    await expect(settings.getByText('Choose which buttons appear in the custom titlebar.', { exact: true })).toBeVisible()
    await page.screenshot({ path: join(nativeEvidenceDirectory, 'native-settings.png') })
    const controls = [
      { label: 'Show minimize', button: minimize },
      { label: 'Show maximize / restore', button: maximize },
      { label: 'Show close', button: close },
    ]
    for (const control of controls) {
      await settings.getByRole('checkbox', { name: control.label, exact: true }).uncheck()
      await expect(control.button()).toHaveCount(0)
      await settings.getByRole('checkbox', { name: control.label, exact: true }).check()
      await expect(control.button()).toBeVisible()
    }
    for (const control of controls) await settings.getByRole('checkbox', { name: control.label, exact: true }).uncheck()
    for (const control of controls) await expect(control.button()).toHaveCount(0)
    await settings.getByRole('button', { name: 'Close Settings', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Open Settings', exact: true })).toBeVisible()
    await page.keyboard.press('Control+,')
    settings = page.getByRole('dialog', { name: 'Settings', exact: true })
    await expect(settings).toBeVisible()
    await settings.getByRole('button', { name: 'Restore window buttons', exact: true }).click()
    for (const control of controls) await expect(control.button()).toBeVisible()
    for (const control of controls) await settings.getByRole('checkbox', { name: control.label, exact: true }).uncheck()
    await page.keyboard.press('Control+Shift+0')
    for (const control of controls) await expect(control.button()).toBeVisible()
    for (const control of controls) await settings.getByRole('checkbox', { name: control.label, exact: true }).uncheck()
    await page.screenshot({ path: join(nativeEvidenceDirectory, 'native-settings-hidden.png') })
    await expect.poll(() => page.evaluate(() => localStorage.getItem('silug.admindesk.preferences.v1'))).toContain('"close":false')
    await app.observe('all-controls-hidden-before-relaunch')
    await app.window('request-close')
    await app.waitForClosed()
    await app.launch()
    page = app.page!
    for (const control of controls) await expect(control.button()).toHaveCount(0)
    await page.getByRole('button', { name: 'Open Settings', exact: true }).click()
    settings = page.getByRole('dialog', { name: 'Settings', exact: true })
    for (const control of controls) await expect(settings.getByRole('checkbox', { name: control.label, exact: true })).not.toBeChecked()
    await settings.getByRole('button', { name: 'Restore window buttons', exact: true }).click()
    await settings.getByRole('button', { name: 'Close Settings', exact: true }).click()
    await expect(close()).toBeVisible()
    await app.observe('persisted-settings-restored')
    await close().click()
    await app.waitForClosed()
    expect(app.child?.exitCode).toBe(0)
    await app.observe('closed-by-titlebar')
    expect(app.remoteRequests).toEqual([])
    expect(app.pageErrors).toEqual([])
  } finally {
    try { await app.dispose() } finally { await app.saveEvidence().catch(() => undefined) }
  }
})
