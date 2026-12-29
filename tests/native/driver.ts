import { chromium, expect, type Browser, type Page } from '@playwright/test'
import { spawn, execFile, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdir, mkdtemp, realpath, stat, writeFile, readFile, open, rm } from 'node:fs/promises'
import { resolve, basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'

const execute = promisify(execFile)
const root = fileURLToPath(new URL('../..', import.meta.url))
const output = join(root, '.local/native-tests')
const helper = join(root, 'scripts/native-test-window.ps1')
const executableName = 'silug-admindesk.exe'
const allowedOrigins = new Set(['https://tauri.localhost', 'http://tauri.localhost', 'tauri://localhost', 'http://ipc.localhost', 'https://ipc.localhost', 'ipc://localhost'])

export interface WindowState {
  exists: boolean
  processId?: number
  executable?: string
  startTicks?: string
  handle?: string
  title?: string
  minimized?: boolean
  maximized?: boolean
  debugLoopbackOwned?: boolean | null
  isolatedProfileVerified?: boolean | null
  bounds?: { left: number; top: number; right: number; bottom: number }
}

async function availablePort() {
  const server = createServer()
  await new Promise<void>((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done) })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Cannot allocate a native test debug port.')
  await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()))
  return address.port
}

async function endpointPresent(port: number) {
  try { return (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(700) })).ok } catch { return false }
}

export class NativeApplication {
  readonly remoteRequests: string[] = []
  readonly pageErrors: string[] = []
  readonly nativeTransportRequests: string[] = []
  readonly evidence: { step: string; state: WindowState }[] = []
  browser?: Browser
  page?: Page
  child?: ChildProcess
  private port = 0
  private launchedAt = 0
  private startTicks = ''
  private sequence = 0
  private executable = ''
  private profile = ''
  private profileRemoved = false

  async initialize() {
    if (process.platform !== 'win32') throw new Error('Native window tests require Windows and Microsoft Edge WebView2.')
    const requested = process.env.ADMINDESK_NATIVE_EXE || join(root, 'src-tauri/target/release', executableName)
    this.executable = await realpath(resolve(requested)).catch(() => { throw new Error('Build the release executable first or set ADMINDESK_NATIVE_EXE to a built AdminDesk executable.') })
    if (basename(this.executable).toLowerCase() !== executableName || !(await stat(this.executable)).isFile()) throw new Error('The native test executable must be silug-admindesk.exe.')
    await mkdir(join(output, 'profiles'), { recursive: true })
    await mkdir(join(output, 'evidence'), { recursive: true })
    this.profile = await mkdtemp(join(output, 'profiles', 'run-'))
    await this.launch()
  }

  async launch() {
    if (this.child && this.child.exitCode === null) throw new Error('Close the prior test-owned native process before relaunching.')
    this.sequence++
    this.port = await availablePort()
    this.launchedAt = Date.now()
    this.startTicks = ''
    const out = await open(join(output, `launch-${this.sequence}.stdout.log`), 'w')
    const err = await open(join(output, `launch-${this.sequence}.stderr.log`), 'w')
    try {
      this.child = spawn(this.executable, [], {
        cwd: root,
        env: {
          ...process.env,
          WEBVIEW2_USER_DATA_FOLDER: this.profile,
          WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-address=127.0.0.1 --remote-debugging-port=${this.port} --no-first-run`,
        },
        stdio: ['ignore', out.fd, err.fd],
      })
      await new Promise<void>((done, reject) => { this.child!.once('spawn', done); this.child!.once('error', reject) })
    } finally { await out.close(); await err.close() }
    await expect.poll(async () => {
      if (this.child?.exitCode !== null) throw new Error('The test-owned AdminDesk process exited during startup.')
      return endpointPresent(this.port)
    }, { timeout: 20000, intervals: [200, 300, 500] }).toBe(true)
    const state = await this.window('snapshot', true)
    if (!state.exists || state.handle === '0' || !state.startTicks || !state.debugLoopbackOwned || !state.isolatedProfileVerified) throw new Error('Cannot prove ownership of the native window, isolated profile and loopback debug endpoint.')
    this.evidence.push({ step: `owned-debug-endpoint-and-profile-${this.sequence}`, state })
    this.startTicks = state.startTicks
    this.browser = await chromium.connectOverCDP(`http://127.0.0.1:${this.port}`, { timeout: 8000 })
    const context = this.browser.contexts()[0]
    if (!context) throw new Error('The test-owned WebView2 context is missing.')
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (allowedOrigins.has(url.origin)) {
        if (url.hostname === 'ipc.localhost') this.nativeTransportRequests.push(`${route.request().method()} ${url.pathname}`)
        return route.continue()
      }
      this.remoteRequests.push(`${route.request().method()} ${url.origin}${url.pathname}`)
      return route.abort('blockedbyclient')
    })
    await expect.poll(() => context.pages().find(page => page.url().startsWith('https://tauri.localhost'))?.url(), { timeout: 8000 }).toBeTruthy()
    this.page = context.pages().find(page => page.url().startsWith('https://tauri.localhost'))
    if (!this.page) throw new Error('The native asset origin is not https://tauri.localhost.')
    this.page.on('pageerror', error => this.pageErrors.push(error.message))
    await expect(this.page.getByRole('heading', { name: 'Welcome to AdminDesk', exact: true })).toBeVisible()
    await this.observe(`launch-${this.sequence}`)
  }

  async window(action: 'snapshot' | 'restore' | 'request-close' | 'terminate' = 'snapshot', checkDebug = false): Promise<WindowState> {
    if (!this.child?.pid) throw new Error('No test-owned native process was launched.')
    const args = ['-NoProfile', '-NonInteractive', '-File', helper, '-Action', action, '-TargetProcessId', String(this.child.pid), '-ExpectedExecutable', this.executable, '-LaunchedAfterUnixMs', String(this.launchedAt)]
    if (this.startTicks) args.push('-ExpectedStartTicks', this.startTicks)
    if (checkDebug) args.push('-DebugPort', String(this.port), '-ExpectedProfile', this.profile)
    try {
      const result = await execute('pwsh.exe', args, { windowsHide: true, timeout: 10000, maxBuffer: 1024 * 1024 })
      return JSON.parse(result.stdout.trim()) as WindowState
    } catch (error) {
      const failure = error as Error & { stderr?: string; killed?: boolean; signal?: string; code?: string | number }
      throw new Error(`Native window probe failed (${failure.killed ? '10-second timeout' : failure.code ?? failure.signal ?? 'unknown'}): ${failure.stderr?.trim() || failure.message}`)
    }
  }

  async observe(step: string) {
    const state = await this.window()
    this.evidence.push({ step, state })
    console.log(`Native window ${step}: exists=${state.exists}, minimized=${state.minimized}, maximized=${state.maximized}, HWND=${state.handle}`)
    return state
  }

  async waitForClosed() {
    await expect.poll(() => this.child?.exitCode, { timeout: 10000, intervals: [100, 250, 500] }).not.toBeNull()
    await expect.poll(() => endpointPresent(this.port), { timeout: 7000, intervals: [100, 250, 500] }).toBe(false)
    expect((await this.window()).exists).toBe(false)
    this.browser = undefined
    this.page = undefined
  }

  async saveEvidence() {
    const sha256 = createHash('sha256').update(await readFile(this.executable)).digest('hex')
    await writeFile(join(output, 'evidence', 'native-window-controls.json'), JSON.stringify({
      executable: this.executable, sha256, isolatedProfile: this.profile, platform: process.platform,
      isolatedProfileRemoved: this.profileRemoved,
      lastExitCode: this.child?.exitCode,
      screenshotScope: 'Real test-owned Tauri WebView2 content including Vue titlebar, not an OS desktop screenshot',
      authenticated: false, remoteRequests: this.remoteRequests, pageErrors: this.pageErrors,
      nativeTransportRequests: this.nativeTransportRequests,
      observations: this.evidence,
    }, null, 2) + '\n')
  }

  async dispose() {
    if (this.child?.exitCode === null) {
      await this.window('request-close').catch(() => undefined)
      try { await this.waitForClosed() } catch { await this.window('terminate'); await this.waitForClosed() }
    }
    await this.browser?.close().catch(() => undefined)
    if (this.profile) {
      const profilePath = await realpath(this.profile)
      const profileRoot = await realpath(join(output, 'profiles'))
      if (dirname(profilePath).toLowerCase() !== profileRoot.toLowerCase() || !basename(profilePath).startsWith('run-')) throw new Error('Refusing to remove a profile outside the native test directory.')
      await rm(profilePath, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 })
      this.profileRemoved = true
    }
  }
}

export const nativeEvidenceDirectory = join(output, 'evidence')
