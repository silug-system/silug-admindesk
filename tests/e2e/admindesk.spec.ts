import { test, expect, enterCredentials, signIn, mobileBoardId, oneTimePassword } from './fixtures'
import type { Page } from '@playwright/test'

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Workspace', exact: true })
const footer = (page: Page) => page.getByRole('contentinfo', { name: 'Service observations' })

test('inventory filters omit empty status and editing notes preserves a provisional serial', async ({ page, api }) => {
  await signIn(page)
  await expect(page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true })).toBeVisible()
  const initial = api.requests.find(request => request.path === '/admin/boards')
  expect(initial?.query.has('status')).toBe(false)
  await page.getByLabel('Filter board status').selectOption('tested')
  await expect.poll(() => api.requests.filter(request => request.path === '/admin/boards').at(-1)?.query.get('status')).toBe('tested')
  await expect(page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true })).toBeVisible()
  expect(api.requests.filter(request => request.path === '/admin/boards').at(-1)?.query.has('status')).toBe(false)
  await page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Board details', exact: true })
  await dialog.getByLabel('Notes', { exact: true }).fill('Inspected in the browser fixture')
  await dialog.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  const patch = api.requests.find(request => request.method === 'PATCH' && request.path === `/admin/boards/${mobileBoardId}`)
  expect(patch?.body?.notes).toBe('Inspected in the browser fixture')
  for (const key of ['serialNumber', 'serialProvisional', 'source', 'registeredInMobile', 'mobileRegisteredAt', 'mobileName']) expect(patch?.body).not.toHaveProperty(key)
  expect(api.boards[0]?.serialProvisional).toBe(true)
  await expect(page.getByRole('status').filter({ hasText: 'Board details saved.' })).toBeVisible()
  expect(api.requests.every(request => request.headers['x-silug-admin-api-version'] === '1')).toBe(true)
})

test('mobile directories and staff password lifecycle remain separate from inventory', async ({ page, api }) => {
  await signIn(page)
  await navigation(page).getByRole('button', { name: 'Mobile users', exact: true }).click()
  await page.getByRole('button', { name: 'View Alice Example', exact: true }).click()
  const user = page.getByRole('dialog', { name: 'Mobile user details', exact: true })
  await expect(user.getByText('Example Workshop', { exact: true })).toBeVisible()
  await user.getByRole('button', { name: 'Close', exact: true }).click()
  await navigation(page).getByRole('button', { name: 'Organizations', exact: true }).click()
  await page.getByRole('button', { name: 'View Example Workshop', exact: true }).click()
  const organization = page.getByRole('dialog', { name: 'Organization details', exact: true })
  await expect(organization.getByText('Workshop door', { exact: true })).toBeVisible()
  await expect(organization.getByText('alice@example.test', { exact: true })).toBeVisible()
  await organization.getByRole('button', { name: 'Close', exact: true }).click()
  await navigation(page).getByRole('button', { name: 'AdminDesk staff', exact: true }).click()
  await page.getByRole('button', { name: 'Add staff', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Add staff', exact: true })
  await form.getByLabel('Name', { exact: true }).fill('New Test Staff')
  await form.getByLabel('Email address', { exact: true }).fill('new-staff@example.test')
  await form.getByRole('button', { name: 'Create staff account', exact: true }).click()
  const secret = page.getByRole('dialog', { name: 'Save the temporary password', exact: true })
  await expect(secret.getByLabel('Temporary password', { exact: true })).toHaveValue(oneTimePassword)
  await secret.getByRole('button', { name: 'I saved it privately', exact: true }).click()
  await expect(secret).not.toBeVisible()
  await expect(page.locator('dialog[aria-labelledby="secret-title"] input')).toHaveValue('')
  const newRow = page.getByRole('row').filter({ hasText: 'new-staff@example.test' })
  await newRow.getByRole('button', { name: 'Edit access', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit staff access', exact: true })
  await edit.getByLabel('Active staff account', { exact: true }).uncheck()
  await edit.getByRole('button', { name: 'Save access', exact: true }).click()
  await expect(newRow.getByText('Inactive', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk', exact: true })).toBeVisible()
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))
  expect(storage).not.toContain(oneTimePassword)
  expect(storage).not.toContain('fixture-session-token')
  expect(api.authenticated).toBe(false)
})

test('viewer navigation and inventory controls expose no administrator actions', async ({ page, api }) => {
  api.role = 'viewer'
  await signIn(page)
  await expect(page.getByRole('button', { name: 'Register board', exact: true })).toHaveCount(0)
  for (const name of ['Mobile users', 'Organizations', 'AdminDesk staff']) await expect(navigation(page).getByRole('button', { name, exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'View board', exact: true })
  await expect(dialog.getByLabel('Notes', { exact: true })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Save changes', exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await navigation(page).getByRole('button', { name: 'Activity', exact: true }).click()
  await expect(page.getByText('board updated', { exact: true })).toBeVisible()
  expect(api.requests.some(request => ['/admin/staff', '/admin/mobile-users', '/admin/organizations'].some(path => request.path.startsWith(path)))).toBe(false)
})

test('appearance persists, the footer stays 15px, and narrow navigation does not overflow', async ({ page }) => {
  await signIn(page)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(footer(page)).toContainText('query OK')
  expect(await footer(page).evaluate(element => element.getBoundingClientRect().height)).toBe(15)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  const workspace = page.locator('.workspace-content')
  await expect(workspace.getByText('HTTPS reachability; push delivery not checked', { exact: true })).toBeVisible()
  await workspace.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('light')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.setViewportSize({ width: 600, height: 800 })
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await navigation(page).getByRole('button', { name: 'Activity', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Activity', exact: true })).toBeVisible()
  await expect.poll(() => page.getByRole('heading', { name: 'Activity', exact: true }).evaluate(element => {
    for (let node: Element | null = element; node; node = node.parentElement) if (Number(getComputedStyle(node).opacity) < 0.99) return false
    return true
  })).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(await footer(page).evaluate(element => element.getBoundingClientRect().height)).toBe(15)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await footer(page).evaluate(element => element.getBoundingClientRect().height)).toBe(15)
})

test('incompatible backend lists its supported versions and blocks authentication', async ({ page, api }) => {
  api.compatibilityBody = { api: 'silug-admindesk', supportedApiVersions: [2, 3] }
  await page.goto('/')
  await enterCredentials(page)
  await expect(page.getByRole('alert')).toContainText('Required AdminDesk API version: 1.')
  await expect(page.getByRole('alert')).toContainText('Backend-supported AdminDesk API versions: 2, 3.')
  expect(api.requests.map(request => request.path)).toEqual(['/admin/compatibility'])
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
})

test('missing compatibility endpoint explains the requirement without inventing a backend version', async ({ page, api }) => {
  api.compatibilityStatus = 404
  api.compatibilityBody = { message: 'Not found' }
  await page.goto('/')
  await enterCredentials(page)
  await expect(page.getByRole('alert')).toContainText('Required AdminDesk API version: 1.')
  await expect(page.getByRole('alert')).toContainText('Backend-supported AdminDesk API versions: unknown.')
  expect(api.requests).toHaveLength(1)
})

test('malformed compatibility data never passes the authentication gate', async ({ page, api }) => {
  api.compatibilityBody = { api: 'silug-admindesk', supportedApiVersions: [1, '2'] }
  await page.goto('/')
  await enterCredentials(page)
  await expect(page.getByRole('alert')).toContainText('Required AdminDesk API version: 1.')
  await expect(page.getByRole('alert')).toContainText('Backend-supported AdminDesk API versions: unknown.')
  expect(api.requests).toHaveLength(1)
})

test('a mid-session 426 shows both versions and clears authenticated access', async ({ page, api }) => {
  await signIn(page)
  await expect(page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true })).toBeVisible()
  api.rejectNextPath = '/admin/boards'
  api.compatibilityBody = { api: 'silug-admindesk', supportedApiVersions: [2] }
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to AdminDesk', exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Required AdminDesk API version: 1.')
  await expect(page.getByRole('alert')).toContainText('Backend-supported AdminDesk API versions: 2.')
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toHaveCount(0)
  const authenticationCount = api.requests.filter(request => request.path === '/admin/auth/sign-in/email').length
  await enterCredentials(page)
  await expect(page.getByRole('alert')).toContainText('Backend-supported AdminDesk API versions: 2.')
  expect(api.requests.filter(request => request.path === '/admin/auth/sign-in/email')).toHaveLength(authenticationCount)
  expect(api.requests.filter(request => request.path === '/admin/compatibility').at(-1)?.headers.authorization).toBeUndefined()
})

test('inventory retry and live reduced-motion changes leave navigation usable', async ({ page, api }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  api.boardFailures = 1
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Inventory unavailable', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true })).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await navigation(page).getByRole('button', { name: 'Activity', exact: true }).click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.getByRole('heading', { name: 'Activity', exact: true })).toBeVisible()
  await expect.poll(() => page.locator('.workspace-content').evaluate(element => {
    const nodes = [element, ...element.querySelectorAll<HTMLElement>('[style]')]
    return nodes.every(node => Number(getComputedStyle(node).opacity) >= 0.99)
  })).toBe(true)
  await navigation(page).getByRole('button', { name: 'Board inventory', exact: true }).click()
  await expect(page.getByRole('button', { name: `Open board ${mobileBoardId}`, exact: true })).toBeVisible()
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
})
