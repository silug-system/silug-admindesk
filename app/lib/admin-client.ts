import type { StaffSession } from '../types/inventory.ts'

export const ADMIN_API_VERSION = 1
export const ADMIN_API_VERSION_HEADER = 'X-Silug-Admin-Api-Version'
function incompatibilityMessage(contract: unknown) {
  let advertised: number[] | null = null
  if (contract && typeof contract === 'object' && (!('api' in contract) || contract.api === 'silug-admindesk')
    && 'supportedApiVersions' in contract && Array.isArray(contract.supportedApiVersions)
    && contract.supportedApiVersions.every(version => Number.isSafeInteger(version) && version > 0)) {
    advertised = [...new Set(contract.supportedApiVersions as number[])].sort((a, b) => a - b)
  }
  const supported = advertised === null ? 'unknown' : advertised.length ? advertised.join(', ') : 'none advertised'
  return `This AdminDesk version is incompatible with the backend. Required AdminDesk API version: ${ADMIN_API_VERSION}. Backend-supported AdminDesk API versions: ${supported}. Update AdminDesk or ask your administrator to deploy a compatible backend.`
}
async function readContract(response: Response): Promise<unknown> { try { return await response.json() } catch { return null } }

export class AdminApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export function validateApiBase(value: string): string {
  let url: URL
  try { url = new URL(value) } catch { throw new Error('Configure a valid backend API URL.') }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.search || url.hash || !['https:', 'http:'].includes(url.protocol)
    || (url.protocol !== 'https:' && !loopback)) {
    throw new Error('The backend API must use HTTPS, or HTTP on localhost for development.')
  }
  if (url.pathname !== '/' && url.pathname !== '') throw new Error('Use the backend origin without an API path.')
  return url.origin
}

export function createAdminClient(baseUrl: string, fetcher: typeof fetch = fetch) {
  const origin = validateApiBase(baseUrl)
  let token: string | null = null
  let authorizationGeneration = 0
  let signingOut = false
  let compatibility: Promise<void> | undefined
  let onUnauthorized: ((error?: AdminApiError) => void) | undefined

  async function send(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}, authenticated = true) {
    const headers: Record<string, string> = { Accept: 'application/json', [ADMIN_API_VERSION_HEADER]: String(ADMIN_API_VERSION) }
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    if (authenticated && token) headers.Authorization = `Bearer ${token}`
    try {
      return await fetcher(`${origin}${path}`, {
        method: options.method || 'GET', headers, credentials: 'omit', cache: 'no-store',
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal ?? AbortSignal.timeout(20000),
      })
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error
      throw new AdminApiError(0, 'Cannot reach the Silug backend. Check your connection and the configured API address, then try again.')
    }
  }

  function incompatible(contract: unknown = null) {
    const error = new AdminApiError(426, incompatibilityMessage(contract))
    const wasAuthenticated = token !== null
    token = null
    authorizationGeneration++
    compatibility = undefined
    if (wasAuthenticated) onUnauthorized?.(error)
    return error
  }

  async function negotiate(signal?: AbortSignal) {
    const response = await send('/admin/compatibility', { signal }, false)
    if (!response.ok) {
      if (response.status >= 500) throw new AdminApiError(response.status, 'AdminDesk is not available on this backend yet. Ask your administrator to check its configuration.')
      throw incompatible(await readContract(response))
    }
    const contract = await readContract(response)
    if (!contract || typeof contract !== 'object' || !('api' in contract) || contract.api !== 'silug-admindesk'
      || !('supportedApiVersions' in contract) || !Array.isArray(contract.supportedApiVersions)
      || !contract.supportedApiVersions.every(version => Number.isSafeInteger(version) && version > 0)
      || !contract.supportedApiVersions.includes(ADMIN_API_VERSION)) throw incompatible(contract)
  }

  async function request<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
    if (!path.startsWith('/admin/') || path.includes('://')) throw new Error('Invalid admin API path.')
    compatibility ??= negotiate(options.signal).catch(error => { compatibility = undefined; throw error })
    await compatibility
    const response = await send(path, options)
    if (!response.ok) {
      if (response.status === 426) throw incompatible(await readContract(response))
      if (response.status === 401) { token = null; authorizationGeneration++; onUnauthorized?.() }
      const messages: Record<number, string> = {
        400: 'Check the required fields and entered values.',
        401: 'Your session has ended. Sign in again.',
        403: 'Your staff role does not allow this action. Ask an administrator to check your access.',
        404: 'This record could not be found. Refresh and try again.',
        409: 'This change conflicts with an existing record or administrator protection. Refresh and check the values; your own access and the last active administrator cannot be changed.',
        429: 'Too many requests. Wait a minute and try again.',
        503: 'AdminDesk is not available on this backend yet. Ask your administrator to check its configuration.',
      }
      throw new AdminApiError(response.status, messages[response.status] || 'The request could not be completed. Try again.')
    }
    if (response.status === 204) return undefined as T
    return await response.json() as T
  }

  return {
    request,
    // The updater receives headers only within this operation, never through a token getter.
    async withUpdateAuthorization<T>(operation: (authorization: { headers: Readonly<Record<string, string>>; isCurrent: () => boolean }) => Promise<T>): Promise<T> {
      if (!token || signingOut) throw new AdminApiError(401, 'Sign in to check or install AdminDesk updates.')
      const generation = authorizationGeneration
      await request('/admin/session')
      const authorizedToken = token
      const isCurrent = () => !signingOut && !!authorizedToken && token === authorizedToken && generation === authorizationGeneration
      if (!isCurrent()) throw new AdminApiError(401, 'Your session has ended. Sign in again.')
      try {
        return await operation({ headers: Object.freeze({ Authorization: `Bearer ${authorizedToken}`, [ADMIN_API_VERSION_HEADER]: String(ADMIN_API_VERSION) }), isCurrent })
      } catch (error) {
        if (isCurrent()) await request('/admin/session') // Recover structured 401/426 errors hidden by native transport errors.
        throw error
      }
    },
    onUnauthorized(callback: (error?: AdminApiError) => void) { onUnauthorized = callback },
    async signIn(email: string, password: string): Promise<StaffSession> {
      authorizationGeneration++
      signingOut = false
      token = null
      try {
        const result = await request<{ token?: string }>('/admin/auth/sign-in/email', { method: 'POST', body: { email: email.trim().toLowerCase(), password } })
        if (!result.token || typeof result.token !== 'string') throw new Error('The backend did not return a staff session.')
        token = result.token
        return await request<StaffSession>('/admin/session')
      } catch (error) { token = null; throw error }
    },
    async signOut() {
      authorizationGeneration++ // Invalidate outstanding updater work before waiting for revocation.
      signingOut = true
      try { await request('/admin/auth/sign-out', { method: 'POST', body: {} }) }
      finally { token = null; signingOut = false }
    },
  }
}
