import { test as base, expect, type Page, type Route } from '@playwright/test'
import type { BoardDetail } from '../../app/types/board-detail'
import type { Board, StaffRole } from '../../app/types/inventory'

export const appOrigin = 'http://127.0.0.1:3211'
export const apiOrigin = 'http://127.0.0.1:3212'
export const testEmail = 'administrator@example.test'
export const testPassword = 'Fixture-password-only-42'
export const oneTimePassword = 'Generated-fixture-password-only-42'
export const mobileBoardId = '0011223344556677'
const createdAt = '2026-01-01T00:00:00.000Z'
const mobileUser = { id: 'mobile-fixture', name: 'Alice Example', email: 'alice@example.test', emailVerified: true, createdAt, organizationCount: 1, unitCount: 1 }
const organization = { id: '11111111-1111-4111-8111-111111111111', name: 'Example Workshop', address: 'Test laboratory', description: 'Isolated browser fixture', createdAt, memberCount: 1, unitCount: 1 }

export interface ApiRequest {
  method: string
  path: string
  query: URLSearchParams
  headers: Record<string, string>
  body: Record<string, unknown> | null
}

export class MockAdminApi {
  role: StaffRole = 'administrator'
  authenticated = false
  sessionGate: Promise<void> | null = null
  locationMode: 'available'|'no_fix'|'not_reported' = 'available'
  mapRequests: string[] = []
  compatibilityStatus = 200
  compatibilityBody: unknown = { api: 'silug-admindesk', supportedApiVersions: [1] }
  rejectNextPath = ''
  boardFailures = 0
  requests: ApiRequest[] = []
  unexpectedRequests: string[] = []
  pageErrors: string[] = []
  staff = [{ id: 'staff-admin', name: 'Test Administrator', email: testEmail, role: 'administrator' as StaffRole, active: true, createdAt }]
  boards: Board[] = [
    { moduleId: mobileBoardId, serialNumber: `MOBILE-${mobileBoardId}`, hardwareRevision: '', firmwareVersion: '', batch: '', location: '', notes: '', status: 'produced', source: 'mobile', serialProvisional: true, registeredInMobile: true, mobileRegisteredAt: createdAt, createdAt, updatedAt: createdAt },
    { moduleId: 'aabbccddeeff0011', serialNumber: 'WORKSHOP-002', hardwareRevision: 'B', firmwareVersion: '1.0', batch: 'TEST', location: 'Shelf A', notes: '', status: 'tested', source: 'manual', serialProvisional: false, registeredInMobile: false, mobileRegisteredAt: null, createdAt, updatedAt: createdAt },
  ]
  dependencies = {
    checkedAt: new Date().toISOString(), refreshAfterMs: 60000, staleAfterMs: 120000,
    services: [
      { key: 'neon', label: 'Neon', status: 'healthy', latencyMs: 12, scope: 'Mock database observation', detail: 'Fixture only; no database request' },
      { key: 'aws', label: 'AWS IoT', status: 'reachable', latencyMs: 18, scope: 'HTTPS reachability; authentication not checked', detail: 'Fixture only; no AWS request' },
      { key: 'firebase', label: 'Firebase FCM', status: 'reachable', latencyMs: 21, scope: 'HTTPS reachability; push delivery not checked', detail: 'Fixture only; no Firebase request' },
    ],
  }

  async install(page: Page) {
    page.on('pageerror', error => this.pageErrors.push(error.message))
    await page.context().route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin === appOrigin) return route.continue()
      if (url.origin === 'https://www.openstreetmap.org' && url.pathname === '/export/embed.html') {
        this.mapRequests.push(url.href)
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Isolated map fixture</title><p>Mock map; no external tiles</p>' })
      }
      if (url.origin !== apiOrigin) {
        this.unexpectedRequests.push(`${route.request().method()} ${url.origin}${url.pathname}`)
        return route.abort('blockedbyclient')
      }
      return this.handle(route, url)
    })
  }

  private async handle(route: Route, url: URL) {
    const request = route.request()
    const method = request.method()
    const headers = {
      'access-control-allow-origin': appOrigin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'accept,authorization,content-type,x-silug-admin-api-version',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
      'cache-control': 'no-store',
    }
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers, json: body })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const body = request.postData() ? request.postDataJSON() as Record<string, unknown> : null
    const entry: ApiRequest = { method, path: url.pathname, query: url.searchParams, headers: await request.allHeaders(), body }
    this.requests.push(entry)
    const path = url.pathname
    if (path === '/admin/compatibility') return json(this.compatibilityBody, this.compatibilityStatus)
    if (path === '/admin/auth/sign-in/email' && method === 'POST') {
      this.authenticated = true
      return route.fulfill({ status: 200, headers: { ...headers, 'set-cookie': 'silug_fixture_session=fixture-cookie-only; HttpOnly; SameSite=Lax; Path=/admin' }, json: { success: true } })
    }
    if (path === '/admin/session' && this.sessionGate) await this.sessionGate
    if (!this.authenticated || !entry.headers.cookie?.includes('silug_fixture_session=fixture-cookie-only')) return json({ message: 'Session required' }, 401)
    if (this.rejectNextPath === path) {
      this.rejectNextPath = ''
      return json({ code: 'ADMIN_API_VERSION_UNSUPPORTED', api: 'silug-admindesk', supportedApiVersions: [2] }, 426)
    }
    if (path === '/admin/auth/sign-out' && method === 'POST') {
      this.authenticated = false
      return route.fulfill({ status: 200, headers: { ...headers, 'set-cookie': 'silug_fixture_session=; HttpOnly; SameSite=Lax; Path=/admin; Max-Age=0' }, json: { success: true } })
    }
    if (path === '/admin/session') return json({ user: { id: 'staff-admin', name: 'Test Administrator', email: testEmail }, role: this.role })
    if (path === '/admin/dependencies') return json(this.dependencies)
    if (path === '/admin/boards' && method === 'GET') {
      if (this.boardFailures > 0) { this.boardFailures--; return json({ message: 'Fixture unavailable' }, 503) }
      if (url.searchParams.has('status') && !url.searchParams.get('status')) return json({ message: 'Empty status rejected' }, 400)
      const search = url.searchParams.get('search')?.toLowerCase() || ''
      const status = url.searchParams.get('status') || ''
      const items = this.boards.filter(board => (!status || board.status === status) && (!search || `${board.moduleId} ${board.serialNumber} ${board.batch}`.toLowerCase().includes(search)))
      return json({ ...this.paged(items), summary: Object.fromEntries(['total', 'produced', 'tested', 'stocked', 'shipped', 'retired'].map(key => [key, key === 'total' ? this.boards.length : this.boards.filter(board => board.status === key).length])) })
    }
    if (path.endsWith('/details') && path.startsWith('/admin/boards/')) {
      const board = this.boards.find(value => value.moduleId === path.split('/')[3])
      if (!board) return json({}, 404)
      const detail: BoardDetail = { board, operationalAccess: this.role === 'administrator' ? 'available' : 'administrator_required', operational: this.role !== 'administrator' ? null : {
        registration: { registered: true, name: 'Workshop door', registeredAt: createdAt, organization: { id: organization.id, name: organization.name }, legacyRegistrationCount: 0 },
        telemetry: { availability: this.locationMode === 'not_reported' ? 'not_reported' : 'available', observedAt: this.locationMode === 'not_reported' ? null : createdAt, freshness: this.locationMode === 'not_reported' ? 'not_reported' : 'stale', staleAfterSeconds: 300, timestampScope: 'merged_snapshot', statusCode: 1, alarmCode: 0, alarmCounter: 2, batteryMillivolts: 3700 },
        location: { availability: this.locationMode, latitude: this.locationMode === 'available' ? 14.5 : null, longitude: this.locationMode === 'available' ? 121 : null, altitudeMeters: null, gpsStatus: this.locationMode === 'available' ? 1 : 0, fixType: this.locationMode === 'available' ? 1 : 0, satellites: 5, pdop: null, hdop: null, vdop: null, timestampScope: 'merged_snapshot' },
        history: { availability: 'not_stored' },
      } }
      return json(detail)
    }
    if (path.startsWith('/admin/boards/') && method === 'PATCH') {
      if (this.role === 'viewer') return json({ message: 'Forbidden' }, 403)
      const board = this.boards.find(value => value.moduleId === path.split('/').at(-1))
      if (!board) return json({}, 404)
      Object.assign(board, body)
      if (body?.serialNumber) board.serialProvisional = false
      return json(board)
    }
    if (path === '/admin/audit') return json(this.paged([{ id: 'audit-fixture', actorEmail: testEmail, action: 'board.updated', moduleId: mobileBoardId, createdAt, details: { fields: ['notes'] } }]))
    if (['/admin/mobile-users', '/admin/organizations', '/admin/staff'].some(prefix => path.startsWith(prefix)) && this.role !== 'administrator') return json({ message: 'Administrator required' }, 403)
    if (path === '/admin/mobile-users') return json(this.paged([mobileUser]))
    if (path.startsWith('/admin/mobile-users/')) return json({ user: mobileUser, organizations: [{ id: organization.id, name: organization.name, role: 'administrator', active: true, unitCount: 1 }] })
    if (path === '/admin/organizations') return json(this.paged([organization]))
    if (path.startsWith('/admin/organizations/')) return json({ organization, members: [{ id: mobileUser.id, name: mobileUser.name, email: mobileUser.email, role: 'administrator', active: true }], units: [{ moduleId: mobileBoardId, name: 'Workshop door' }] })
    if (path === '/admin/staff' && method === 'GET') return json(this.paged(this.staff.filter(row => `${row.name} ${row.email}`.toLowerCase().includes(url.searchParams.get('search')?.toLowerCase() || ''))))
    if (path === '/admin/staff' && method === 'POST') {
      const staff = { id: 'staff-created', name: String(body?.name), email: String(body?.email), role: body?.role as StaffRole, active: true, createdAt }
      this.staff.push(staff)
      return json({ staff, temporaryPassword: oneTimePassword })
    }
    if (path.startsWith('/admin/staff/') && method === 'PATCH') {
      const staff = this.staff.find(row => row.id === path.split('/').at(-1))
      if (!staff) return json({}, 404)
      Object.assign(staff, body)
      return json(staff)
    }
    this.unexpectedRequests.push(`${method} ${path}`)
    return json({ message: 'Unhandled fixture request' }, 501)
  }

  private paged<T>(items: T[]) { return { items, total: items.length, page: 1, pageSize: 25 } }
}

export const test = base.extend<{ api: MockAdminApi }>({
  api: [async ({ page }, use) => {
    const api = new MockAdminApi()
    await api.install(page)
    await use(api)
    expect(api.unexpectedRequests, 'Only isolated frontend and mocked API requests are allowed').toEqual([])
    expect(api.pageErrors, 'No unhandled browser errors').toEqual([])
  }, { auto: true }],
})
export { expect }

export async function enterCredentials(page: Page) {
  await page.getByRole('textbox', { name: 'Email address', exact: true }).fill(testEmail)
  await page.getByLabel('Password', { exact: true }).fill(testPassword)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

export async function signIn(page: Page) {
  await page.goto('/')
  await enterCredentials(page)
  await expect(page.getByRole('heading', { name: 'Board inventory', exact: true })).toBeVisible()
}
