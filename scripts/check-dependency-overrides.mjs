// Verify the actual patched parent archive APIs with trusted local fixtures only.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { mkdir, mkdtemp, writeFile, readFile, access } from 'node:fs/promises'
import { resolve, join, dirname } from 'node:path'
import { Readable } from 'node:stream'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const rootRequire = createRequire(import.meta.url)
const nuxtRequire = createRequire(rootRequire.resolve('nuxt/package.json'))
const nitroServerRequire = createRequire(nuxtRequire.resolve('@nuxt/nitro-server'))
const nitroRequire = createRequire(nitroServerRequire.resolve('nitropack/package.json'))
const nftRequire = createRequire(nitroRequire.resolve('@vercel/nft/package.json'))
const preGypRequire = createRequire(nftRequire.resolve('@mapbox/node-pre-gyp/package.json'))
const tar = preGypRequire('tar')
const parentPackage = preGypRequire('./lib/package.js')
const parentInstall = preGypRequire('./lib/install.js')
const versioning = preGypRequire('./lib/util/versioning.js')
const archiverRequire = createRequire(nitroRequire.resolve('archiver'))
const globRequire = createRequire(archiverRequire.resolve('readdir-glob'))
const { Minimatch } = globRequire('minimatch')
assert.equal(preGypRequire('tar/package.json').version, '8.2.3')
assert.equal(globRequire('minimatch/package.json').version, '11.0.10')
assert.equal(new Minimatch('**/*.txt', { dot: true }).match('package/check.txt'), true)
assert.equal(new Minimatch('**/*.txt', { dot: true }).match('package/check.log'), false)

const originalCwd = process.cwd()
const receipts = resolve('.local/dependency-smoke')
await mkdir(receipts, { recursive: true })
const fixture = await mkdtemp(join(receipts, 'tar8-'))
const results = []
const metadata = {
  name: 'admindesk-trusted-archive-fixture', version: '1.0.0', main: 'index.js',
  binary: { module_name: 'check', module_path: 'package', host: 'https://example.invalid/', package_name: 'fixture.tar.gz' },
}
const makeGyp = (modulePath, host = metadata.binary.host, archiveName = metadata.binary.package_name) => ({
  package_json: { ...metadata, binary: { ...metadata.binary, module_path: modulePath, host, package_name: archiveName } },
  opts: { module_root: fixture, 'update-binary': true, 'fallback-to-build': false }, todo: [],
})
async function parentCall(name, invoke, expectFailure = false) {
  let calls = 0
  let timer
  let outcome
  try {
    outcome = await Promise.race([
      new Promise(done => invoke(error => { calls++; done(error) })),
      new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`${name}: parent callback timed out`)), 15000) }),
    ])
    await new Promise(done => setImmediate(done))
    assert.equal(calls, 1, `${name}: callback must run exactly once`)
    if (expectFailure) assert.ok(outcome instanceof Error, `${name}: expected an error`)
    else assert.equal(outcome, undefined, `${name}: ${outcome?.message}`)
    results.push({ name, status: 'passed' })
    return outcome
  } finally { clearTimeout(timer) }
}
const proxyKeys = ['http_proxy', 'HTTP_PROXY', 'npm_config_proxy']
const savedProxy = new Map(proxyKeys.map(key => [key, process.env[key]]))
const mirrorKey = 'npm_config_check_binary_host_mirror'
const savedMirror = process.env[mirrorKey]
let server
try {
  process.chdir(fixture)
  for (const key of proxyKeys) delete process.env[key]
  delete process.env[mirrorKey]
  await mkdir('package')
  const binary = randomBytes(64 * 1024)
  await writeFile('package/check.node', binary) // Inert bytes; never loaded as native code.
  await writeFile('package/check.txt', 'trusted AdminDesk archive fixture\n')
  const packageGyp = makeGyp('package')
  const packageOptions = versioning.evaluate(packageGyp.package_json, packageGyp.opts)
  await parentCall('actual parent package creation', callback => parentPackage(packageGyp, [], callback))
  const archive = resolve(packageOptions.staged_tarball)
  const archiveBytes = await readFile(archive)
  assert.ok(archiveBytes.length > 0)

  const fileHost = pathToFileURL(dirname(archive) + '/').href
  const localGyp = makeGyp('installed-local', fileHost)
  await parentCall('actual parent local archive install', callback => parentInstall(localGyp, [], callback))
  assert.deepEqual(await readFile('installed-local/check.node'), binary)

  server = createServer((request, response) => {
    if (request.url === '/fixture.tar.gz') { response.writeHead(200); response.end(archiveBytes) }
    else { response.writeHead(503); response.end('trusted fixture failure') }
  })
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done) })
  process.env[mirrorKey] = `http://127.0.0.1:${server.address().port}/`
  const httpGyp = makeGyp('installed-http')
  await parentCall('actual parent HTTP streamed archive install', callback => parentInstall(httpGyp, [], callback))
  assert.deepEqual(await readFile('installed-http/check.node'), binary)
  const unavailableGyp = makeGyp('http-unavailable', metadata.binary.host, 'unavailable.tar.gz')
  await parentCall('actual parent HTTP failure callback', callback => parentInstall(unavailableGyp, [], callback), true)
  delete process.env[mirrorKey]

  await writeFile(join(dirname(archive), 'corrupt.tar.gz'), 'trusted non-archive fixture')
  const corruptGyp = makeGyp('installed-corrupt', fileHost, 'corrupt.tar.gz')
  await parentCall('actual parent corrupt archive rejection', callback => parentInstall(corruptGyp, [], callback), true)
  await assert.rejects(access('installed-corrupt/check.node'))

  const readErrorArchive = join(dirname(archive), 'read-error.tar.gz')
  await writeFile(readErrorArchive, archiveBytes)
  const originalCreateReadStream = fs.createReadStream
  let failingStream
  fs.createReadStream = function(file, options) {
    if (resolve(String(file)).toLowerCase() === resolve(readErrorArchive).toLowerCase()) {
      failingStream = new Readable({ read() { this.destroy(new Error('trusted fixture read failure')) } })
      return failingStream
    }
    return originalCreateReadStream.call(this, file, options)
  }
  try {
    const readErrorGyp = makeGyp('installed-read-error', fileHost, 'read-error.tar.gz')
    const error = await parentCall('actual parent input read failure and cleanup', callback => parentInstall(readErrorGyp, [], callback), true)
    assert.match(error.message, /trusted fixture read failure/)
    assert.equal(failingStream?.destroyed, true)
    await assert.rejects(access('installed-read-error/check.node'))
  } finally { fs.createReadStream = originalCreateReadStream }

  const badPackageGyp = makeGyp('package')
  badPackageGyp.package_json.binary.remote_path = 'blocked-directory'
  const badOptions = versioning.evaluate(badPackageGyp.package_json, badPackageGyp.opts)
  await mkdir(badOptions.staged_tarball, { recursive: true })
  await parentCall('actual parent package write failure callback', callback => parentPackage(badPackageGyp, [], callback), true)

  const readdirGlob = archiverRequire('readdir-glob').default || archiverRequire('readdir-glob')
  const matches = await new Promise((done, fail) => readdirGlob(fixture, { pattern: '**/*.txt', nodir: true }, (error, result) => error ? fail(error) : done(result)))
  assert.ok(matches.includes('package/check.txt'))
  results.push({ name: 'targeted readdir-glob and Minimatch compatibility', status: 'passed' })
  await writeFile(join(receipts, 'last-report.json'), JSON.stringify({ tarVersion: '8.2.3', parentVersion: '2.0.3', results }, null, 2))
  console.log(`PASS: ${results.length} real parent archive/glob checks; callback, completion, rejection and input cleanup verified.`)
} finally {
  if (server) { server.closeAllConnections(); await new Promise(done => server.close(done)) }
  for (const [key, value] of savedProxy) { if (value === undefined) delete process.env[key]; else process.env[key] = value }
  if (savedMirror === undefined) delete process.env[mirrorKey]; else process.env[mirrorKey] = savedMirror
  process.chdir(originalCwd)
}
