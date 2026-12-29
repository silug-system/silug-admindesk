import assert from 'node:assert/strict'
import test from 'node:test'
import { createUpdaterController, initialUpdateState, validateUpdateDownload, type AuthorizeUpdate, type DesktopUpdate } from '../app/lib/updater.ts'

function fixture() {
  let state = initialUpdateState(), active = true, closes = 0, installs = 0
  const options: unknown[] = []
  const update: DesktopUpdate = {
    version: '0.1.1', body: 'Release notes', rawJson: { url: 'https://api.silugsystem.com/admin/updates/download/0.1.1' },
    async download(progress, value) { options.push(value); progress({ event: 'Started', data: { contentLength: 10 } }); progress({ event: 'Progress', data: { chunkLength: 10 } }) },
    async install(value) { options.push(value); installs++ }, async close() { closes++ },
  }
  const authorize: AuthorizeUpdate = async operation => {
    if (!active) throw new Error('signed out')
    return await operation({ headers: { Authorization: 'Bearer memory-only', 'X-Silug-Admin-Api-Version': '1' }, isCurrent: () => active })
  }
  const adapter = { async check(value: unknown): Promise<DesktopUpdate | null> { options.push(value); return update } }
  const controller = createUpdaterController(authorize, adapter, value => { state = value })
  return { controller, update, adapter, options, state: () => state, closes: () => closes, installs: () => installs, signOut: () => { active = false; controller.reset() } }
}

test('explicit authenticated check, download and separate install carry bounded timeouts and headers', async () => {
  const f = fixture()
  assert.equal(f.options.length, 0)
  await f.controller.install(); assert.equal(f.installs(), 0)
  await f.controller.check(); assert.equal(f.state().phase, 'available')
  await f.controller.install(); assert.equal(f.installs(), 0)
  await f.controller.download(); assert.equal(f.state().phase, 'ready'); assert.equal(f.state().received, 10)
  assert.equal(f.installs(), 0)
  await f.controller.install(); assert.equal(f.installs(), 1)
  assert.deepEqual(f.options, [
    { headers: { Authorization: 'Bearer memory-only', 'X-Silug-Admin-Api-Version': '1' }, timeout: 20000 },
    { headers: { Authorization: 'Bearer memory-only', 'X-Silug-Admin-Api-Version': '1' }, timeout: 300000 },
    { restartAfterInstall: true },
  ])
})

test('204/current result needs no download or installation', async () => {
  const f = fixture(); f.adapter.check = async () => null
  await f.controller.check(); assert.equal(f.state().phase, 'current')
  await f.controller.download(); await f.controller.install(); assert.equal(f.installs(), 0)
})

test('only exact same-origin immutable download URL for advertised stable version is accepted', () => {
  for (const url of ['http://api.silugsystem.com/admin/updates/download/0.1.1', 'https://other.example/0.1.1', 'https://api.silugsystem.com/admin/updates/download/0.1.2', 'https://api.silugsystem.com/admin/updates/download/0.1.1?token=secret']) {
    assert.throws(() => validateUpdateDownload({ version: '0.1.1', rawJson: { url } }))
  }
  assert.throws(() => validateUpdateDownload({ version: '../unsafe', rawJson: {} }))
})

test('view disposal or logout closes a late check resource without revealing availability', async () => {
  const f = fixture(); let finish!: (update: DesktopUpdate) => void
  f.adapter.check = () => new Promise(resolve => { finish = resolve })
  const checking = f.controller.check(); await Promise.resolve(); f.signOut(); finish(f.update); await checking
  assert.equal(f.state().phase, 'idle'); assert.equal(f.closes(), 1); assert.equal(f.installs(), 0)
})

test('late download after logout is closed again and can never install', async () => {
  const f = fixture(); let finish!: () => void
  f.update.download = () => new Promise(resolve => { finish = resolve })
  await f.controller.check(); const downloading = f.controller.download(); await Promise.resolve()
  f.signOut(); finish(); await downloading; await f.controller.install()
  assert.equal(f.state().phase, 'idle'); assert.equal(f.closes(), 2); assert.equal(f.installs(), 0)
})

test('signature or transport failure exposes no raw backend data and cannot reach install', async () => {
  const f = fixture(); f.update.download = async () => { throw new Error('signature failed Bearer private-token') }
  await f.controller.check(); await f.controller.download(); await f.controller.install()
  assert.equal(f.state().phase, 'error'); assert.match(f.state().error, /signature verification/)
  assert.doesNotMatch(f.state().error, /private-token/); assert.equal(f.installs(), 0); assert.equal(f.closes(), 1)
})

test('duplicate busy actions do not start concurrent checks/downloads', async () => {
  const f = fixture(); let finish!: () => void, downloads = 0
  f.update.download = () => { downloads++; return new Promise(resolve => { finish = resolve }) }
  await f.controller.check(); const downloading = f.controller.download(); await Promise.resolve()
  await f.controller.check(); await f.controller.download(); assert.equal(downloads, 1)
  finish(); await downloading
})
