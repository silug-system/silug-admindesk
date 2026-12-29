import { AdminApiError } from './admin-client.ts'

export interface UpdateAuthorization { headers: Readonly<Record<string, string>>; isCurrent: () => boolean }
export type AuthorizeUpdate = <T>(operation: (authorization: UpdateAuthorization) => Promise<T>) => Promise<T>
export interface DesktopUpdate {
  version: string; body?: string; rawJson: Record<string, unknown>
  download: (progress: (event: { event: string; data?: { contentLength?: number; chunkLength?: number } }) => void, options: { headers: Readonly<Record<string, string>>; timeout: number }) => Promise<void>
  install: (options: { restartAfterInstall: boolean }) => Promise<void>
  close: () => Promise<void>
}
export interface UpdateAdapter { check: (options: { headers: Readonly<Record<string, string>>; timeout: number }) => Promise<DesktopUpdate | null> }
export interface UpdateState { phase: 'idle'|'checking'|'current'|'available'|'downloading'|'ready'|'installing'|'error'; version: string; notes: string; received: number; total: number | null; error: string }
export const initialUpdateState = (): UpdateState => ({ phase: 'idle', version: '', notes: '', received: 0, total: null, error: '' })

export function validateUpdateDownload(update: Pick<DesktopUpdate, 'version'|'rawJson'>) {
  if (!/^\d+\.\d+\.\d+$/.test(update.version) || update.rawJson.url !== `https://api.silugsystem.com/admin/updates/download/${update.version}`) {
    throw new Error('Unexpected update download location.')
  }
}

// No background checks, persistent credentials, automatic downloads or automatic installation.
export function createUpdaterController(authorize: AuthorizeUpdate, adapter: UpdateAdapter, changed: (state: UpdateState) => void) {
  let state = initialUpdateState(), generation = 0, update: DesktopUpdate | null = null
  const publish = (patch: Partial<UpdateState>) => { state = { ...state, ...patch }; changed({ ...state }) }
  const close = (value: DesktopUpdate | null) => { if (value) void value.close().catch(() => {}) }
  function reset() { generation++; close(update); update = null; state = initialUpdateState(); changed({ ...state }) }
  function fail(error: unknown, ticket: number) {
    if (ticket !== generation) return
    close(update); update = null
    publish({ phase: 'error', error: error instanceof AdminApiError && [401, 426].includes(error.status) ? error.message : 'The update could not be completed. Check your connection and try again. Downloaded updates must pass Silug signature verification before installation.' })
  }
  return {
    reset,
    async check() {
      if (['checking','downloading','installing'].includes(state.phase)) return
      reset(); const ticket = generation; publish({ phase: 'checking' })
      try {
        const candidate = await authorize(async ({ headers, isCurrent }) => {
          const value = await adapter.check({ headers, timeout: 20000 })
          if (ticket !== generation || !isCurrent()) { close(value); return null }
          if (value) { try { validateUpdateDownload(value) } catch (error) { close(value); throw error } }
          return value
        })
        if (ticket !== generation) { close(candidate); return }
        update = candidate
        publish(candidate ? { phase: 'available', version: candidate.version, notes: candidate.body || '' } : { phase: 'current' })
      } catch (error) { fail(error, ticket) }
    },
    async download() {
      if (state.phase !== 'available' || !update) return
      const ticket = generation, candidate = update; publish({ phase: 'downloading', received: 0, total: null })
      try {
        await authorize(async ({ headers, isCurrent }) => {
          if (ticket !== generation || !isCurrent()) throw new AdminApiError(401, 'Your session has ended. Sign in again.')
          try {
            await candidate.download(event => {
              if (ticket !== generation || !isCurrent()) return
              if (event.event === 'Started') publish({ total: event.data?.contentLength || null })
              if (event.event === 'Progress') publish({ received: state.received + (event.data?.chunkLength || 0) })
            }, { headers, timeout: 300000 })
            if (ticket !== generation || !isCurrent()) throw new AdminApiError(401, 'Your session has ended. Sign in again.')
          } finally { if (ticket !== generation || !isCurrent()) close(candidate) }
        })
        if (ticket === generation) publish({ phase: 'ready' })
      } catch (error) { fail(error, ticket) }
    },
    async install() {
      if (state.phase !== 'ready' || !update) return
      const ticket = generation, candidate = update; publish({ phase: 'installing' })
      try {
        await authorize(async ({ isCurrent }) => {
          if (ticket !== generation || !isCurrent()) throw new AdminApiError(401, 'Your session has ended. Sign in again.')
          await candidate.install({ restartAfterInstall: true })
        })
      } catch (error) { fail(error, ticket) }
    },
  }
}
