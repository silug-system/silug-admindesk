import { mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const action = process.argv[2]
if (!['dev', 'build'].includes(action)) throw new Error('Expected dev or build.')
const api = new URL(process.env.NUXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:3000')
const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(api.hostname)
if (api.username || api.password || api.search || api.hash || api.pathname !== '/' || (api.protocol !== 'https:' && !(api.protocol === 'http:' && loopback))) {
  throw new Error('NUXT_PUBLIC_API_BASE_URL must be an HTTPS origin or loopback HTTP origin.')
}
if (action === 'build' && api.protocol !== 'https:') throw new Error('Packaged desktop builds require an HTTPS backend origin.')
const csp = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost ${api.origin}${action === 'dev' ? ' ws://127.0.0.1:3200 http://127.0.0.1:3200' : ''}; object-src 'none'; base-uri 'self'; frame-src 'none'`
await mkdir('.local', { recursive: true })
await writeFile('.local/tauri-env.json', JSON.stringify({ app: { security: { csp } } }, null, 2))
const executable = 'node_modules/@tauri-apps/cli/tauri.js'
const child = spawn(process.execPath, [executable, action, '--config', '.local/tauri-env.json', ...process.argv.slice(3)], { stdio: 'inherit', env: process.env })
child.on('error', () => { console.error('Unable to start Tauri. Install dependencies and check the Rust prerequisites.'); process.exitCode = 1 })
child.on('exit', (code) => { process.exitCode = code ?? 1 })
