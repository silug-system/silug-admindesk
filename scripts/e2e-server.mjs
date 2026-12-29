import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const directory = new URL('../.local/playwright/', import.meta.url)
await mkdir(directory, { recursive: true })
const dotenv = new URL('test.env', directory)
await writeFile(dotenv, 'NUXT_PUBLIC_API_BASE_URL=http://127.0.0.1:3212\n')
const child = spawn(process.execPath, [
  fileURLToPath(new URL('../node_modules/nuxt/bin/nuxt.mjs', import.meta.url)),
  'dev', '--host', '127.0.0.1', '--port', '3211', '--dotenv', fileURLToPath(dotenv),
], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, ADMINDESK_E2E: '1', NUXT_PUBLIC_API_BASE_URL: 'http://127.0.0.1:3212' },
})
child.on('error', () => { console.error('Unable to launch the isolated Playwright preview.'); process.exitCode = 1 })
child.on('exit', (code) => { process.exitCode = code ?? 1 })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
