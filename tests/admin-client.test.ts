import assert from 'node:assert/strict'
import test from 'node:test'
import { ADMIN_API_VERSION_HEADER, createAdminClient, validateApiBase } from '../app/lib/admin-client.ts'

const contract = { api: 'silug-admindesk', supportedApiVersions: [1] }

test('API origin validation refuses remote HTTP, credentials, paths and non-HTTP protocols', () => {
  assert.equal(validateApiBase('https://api.example.com/'), 'https://api.example.com')
  assert.equal(validateApiBase('http://127.0.0.1:3000'), 'http://127.0.0.1:3000')
  for (const value of ['http://api.example.com', 'https://user:secret@example.com', 'https://example.com/api', 'file:///tmp/a', 'https://example.com?secret=a']) {
    assert.throws(() => validateApiBase(value))
  }
})

test('staff verification follows sign-in and bearer stays in memory until sign-out', async () => {
  const requests: RequestInit[] = []
  const fetcher = (async (url: string, options: RequestInit) => {
    requests.push(options)
    if (url.endsWith('/compatibility')) return Response.json(contract)
    if (url.endsWith('/sign-in/email')) return Response.json({ token: 'private-session' })
    if (url.endsWith('/session')) return Response.json({ user: { id: '1', email: 'staff@example.com', name: 'Staff' }, role: 'viewer' })
    return Response.json({ success: true })
  }) as typeof fetch
  const client = createAdminClient('https://api.example.com', fetcher)
  assert.equal((await client.signIn(' STAFF@example.com ', 'password')).role, 'viewer')
  assert.equal((requests[2]?.headers as Record<string, string>).Authorization, 'Bearer private-session')
  assert.equal(requests[0]?.credentials, 'omit')
  await client.signOut()
  await client.request('/admin/boards')
  assert.equal((requests[4]?.headers as Record<string, string>).Authorization, undefined)
  assert.ok(requests.every(options => (options.headers as Record<string, string>)[ADMIN_API_VERSION_HEADER] === '1'))
})

test('expired session clears token; role denial preserves session without elevating access', async () => {
  let status = 200
  let expired = false
  const authHeaders: (string | undefined)[] = []
  const client = createAdminClient('https://api.example.com', (async (url: string, options: RequestInit) => {
    authHeaders.push((options.headers as Record<string, string>).Authorization)
    if (url.endsWith('/compatibility')) return Response.json(contract)
    if (url.endsWith('/sign-in/email')) return Response.json({ token: 'private-session' })
    if (url.endsWith('/session')) return Response.json({ user: { id: '1' }, role: 'viewer' })
    return Response.json({}, { status })
  }) as typeof fetch)
  client.onUnauthorized(() => { expired = true })
  await client.signIn('staff@example.com', 'password')
  status = 403
  await assert.rejects(client.request('/admin/boards'), /staff role/)
  assert.equal(expired, false)
  status = 401
  await assert.rejects(client.request('/admin/boards'), /session has ended/)
  assert.equal(expired, true)
  status = 200
  await client.request('/admin/boards')
  assert.equal(authHeaders.at(-1), undefined)
})

test('compatibility is negotiated once without credentials before any application request', async () => {
  const requests: { url: string; options: RequestInit }[] = []
  const client = createAdminClient('https://api.example.com', (async (url: string, options: RequestInit) => {
    requests.push({ url, options })
    return Response.json(url.endsWith('/compatibility') ? contract : {})
  }) as typeof fetch)
  await Promise.all([client.request('/admin/boards'), client.request('/admin/audit')])
  assert.equal(requests[0]?.url, 'https://api.example.com/admin/compatibility')
  assert.equal(requests.filter(request => request.url.endsWith('/compatibility')).length, 1)
  assert.equal((requests[0]?.options.headers as Record<string, string>).Authorization, undefined)
  assert.equal(requests[0]?.options.cache, 'no-store')
})

for (const [name, response] of [
  ['unsupported version', () => Response.json({ ...contract, supportedApiVersions: [2] })],
  ['wrong API', () => Response.json({ ...contract, api: 'another-api' })],
  ['missing contract', () => Response.json({})],
  ['malformed versions', () => Response.json({ ...contract, supportedApiVersions: ['1'] })],
  ['empty versions', () => Response.json({ ...contract, supportedApiVersions: [] })],
  ['malformed JSON', () => new Response('not-json')],
  ['missing endpoint', () => Response.json({}, { status: 404 })],
  ['explicit rejection', () => Response.json({}, { status: 426 })],
] as const) {
  test(`sign-in and writes are blocked when compatibility reports ${name}`, async () => {
    const requests: string[] = []
    const client = createAdminClient('https://api.example.com', (async (url: string) => {
      requests.push(url)
      return response()
    }) as typeof fetch)
    await assert.rejects(client.signIn('staff@example.com', 'password'), /Reload the website/)
    await assert.rejects(client.request('/admin/boards', { method: 'POST', body: {} }), /Reload the website/)
    assert.ok(requests.every(url => url.endsWith('/compatibility')))
  })
}

test('network failure is reported separately and compatibility can be retried', async () => {
  let unavailable = true
  const client = createAdminClient('https://api.example.com', (async (url: string) => {
    if (unavailable) throw new TypeError('offline')
    return Response.json(url.endsWith('/compatibility') ? contract : [])
  }) as typeof fetch)
  await assert.rejects(client.request('/admin/boards'), /Cannot reach the Silug backend/)
  unavailable = false
  assert.deepEqual(await client.request('/admin/boards'), [])
})

test('temporary compatibility service failure blocks writes without calling it an unsupported version', async () => {
  let unavailable = true
  const requests: string[] = []
  const client = createAdminClient('https://api.example.com', (async (url: string) => {
    requests.push(url)
    if (unavailable) return Response.json({}, { status: 503 })
    return Response.json(url.endsWith('/compatibility') ? contract : [])
  }) as typeof fetch)
  await assert.rejects(client.request('/admin/boards', { method: 'POST', body: {} }), /not available on this backend yet/)
  assert.equal(requests.length, 1)
  unavailable = false
  assert.deepEqual(await client.request('/admin/boards'), [])
})

test('a deployment rejecting the negotiated version clears the token and blocks later writes', async () => {
  let upgraded = false
  let invalidated: Error | undefined
  const requests: { url: string; options: RequestInit }[] = []
  const client = createAdminClient('https://api.example.com', (async (url: string, options: RequestInit) => {
    requests.push({ url, options })
    if (url.endsWith('/compatibility')) return Response.json(upgraded ? { ...contract, supportedApiVersions: [2] } : contract)
    if (upgraded) return Response.json({ code: 'ADMIN_API_VERSION_UNSUPPORTED' }, { status: 426 })
    if (url.endsWith('/sign-in/email')) return Response.json({ token: 'private-session' })
    return Response.json({ user: { id: '1' }, role: 'administrator' })
  }) as typeof fetch)
  client.onUnauthorized(error => { invalidated = error })
  await client.signIn('staff@example.com', 'password')
  upgraded = true
  await assert.rejects(client.request('/admin/boards', { method: 'POST', body: {} }), /Reload the website/)
  assert.match(invalidated?.message || '', /Reload the website/)
  const count = requests.length
  await assert.rejects(client.request('/admin/boards', { method: 'POST', body: {} }), /Reload the website/)
  assert.equal(requests.length, count + 1)
  assert.ok(requests.at(-1)?.url.endsWith('/compatibility'))
  assert.equal((requests.at(-1)?.options.headers as Record<string, string>).Authorization, undefined)
})

for (const [name, body, status, expected] of [
 ['known versions', { api:'silug-admindesk', supportedApiVersions:[3,2,3] }, 200, '2, 3'],
 ['unknown malformed versions', { api:'silug-admindesk', supportedApiVersions:['2'] }, 200, 'unknown'],
 ['unknown missing endpoint', {}, 404, 'unknown'],
 ['unknown wrong API identity', { api:'other-api', supportedApiVersions:[8] }, 200, 'unknown'],
 ['explicit empty list', { api:'silug-admindesk', supportedApiVersions:[] }, 200, 'none advertised'],
 ['preflight rejection metadata', { supportedApiVersions:[2] }, 426, '2'],
] as const) {
 test(`mismatch names required API contract 1 and ${name}`, async () => {
  const calls:string[]=[]
  const client=createAdminClient('https://api.example.com',(async(url:string)=>{calls.push(url);return Response.json(body,{status})}) as typeof fetch)
  await assert.rejects(client.signIn('staff@example.com','private-fixture'),(error:Error)=>{assert.match(error.message,/Required AdminDesk API version: 1\./);assert.ok(error.message.includes(`Backend-supported AdminDesk API versions: ${expected}.`));return true})
  assert.ok(calls.every(url=>url.endsWith('/compatibility')))
 })
}
test('mid-session 426 uses response version metadata and clears credentials before renegotiation',async()=>{
 let upgraded=false, invalidated:Error|undefined
 const requests:{url:string;headers:Record<string,string>}[]=[]
 const client=createAdminClient('https://api.example.com',(async(url:string,options:RequestInit)=>{
  requests.push({url,headers:options.headers as Record<string,string>})
  if(url.endsWith('/compatibility'))return Response.json(upgraded?{...contract,supportedApiVersions:[2]}:contract)
  if(upgraded)return Response.json({supportedApiVersions:[2,4]},{status:426})
  if(url.endsWith('/sign-in/email'))return Response.json({token:'private-session'})
  return Response.json({user:{id:'1'},role:'administrator'})
 }) as typeof fetch)
 client.onUnauthorized(error=>{invalidated=error})
 await client.signIn('staff@example.com','private-fixture');upgraded=true
 await assert.rejects(client.request('/admin/boards'),/Backend-supported AdminDesk API versions: 2, 4\./)
 assert.match(invalidated?.message||'',/Required AdminDesk API version: 1\./)
 await assert.rejects(client.request('/admin/boards'),/Backend-supported AdminDesk API versions: 2\./)
 assert.equal(requests.at(-1)?.headers.Authorization,undefined)
})
test('unreadable mid-session 426 response explicitly reports backend versions unknown',async()=>{
 let upgraded=false
 const client=createAdminClient('https://api.example.com',(async(url:string)=>{
  if(url.endsWith('/compatibility'))return Response.json(contract)
  if(upgraded)return new Response('not-json',{status:426})
  if(url.endsWith('/sign-in/email'))return Response.json({token:'private-session'})
  return Response.json({user:{id:'1'},role:'viewer'})
 }) as typeof fetch)
 await client.signIn('staff@example.com','private-fixture');upgraded=true
 await assert.rejects(client.request('/admin/boards'),/Backend-supported AdminDesk API versions: unknown\./)
})

test('malformed preflight JSON names the client contract and explicitly unknown backend versions',async()=>{
 const client=createAdminClient('https://api.example.com',(async()=>new Response('not-json')) as typeof fetch)
 await assert.rejects(client.request('/admin/boards'),(error:Error)=>{assert.match(error.message,/Required AdminDesk API version: 1\./);assert.match(error.message,/Backend-supported AdminDesk API versions: unknown\./);return true})
})


test('reload restores only a validated cookie session; compatibility omits credentials and no bearer persistence is required',async()=>{
 const requests:{url:string,options:RequestInit}[]=[]
 const fetcher=(async(url:string,options:RequestInit)=>{requests.push({url,options});return Response.json(url.endsWith('/compatibility')?contract:{user:{id:'cookie-staff',email:'staff@example.test',name:'Staff'},role:'viewer'})}) as typeof fetch
 const session=await createAdminClient('https://api.example.com',fetcher).restoreSession()
 assert.equal(session?.role,'viewer');assert.equal(requests[0]?.options.credentials,'omit');assert.equal(requests[1]?.options.credentials,'include');assert.equal((requests[1]?.options.headers as Record<string,string>).Authorization,undefined)
})
test('anonymous bootstrap is quiet while network failures remain recoverable errors',async()=>{
 const client=createAdminClient('https://api.example.com',(async(url:string)=>url.endsWith('/compatibility')?Response.json(contract):Response.json({}, {status:401})) as typeof fetch)
 let notified=false;client.onUnauthorized(()=>{notified=true});assert.equal(await client.restoreSession(),null);assert.equal(notified,false)
 const offline=createAdminClient('https://api.example.com',(async()=>{throw new Error('offline')}) as typeof fetch)
 await assert.rejects(offline.restoreSession(),/Cannot reach/)
})
test('restored cookie session receives mid-session426 cleanup without requiring a memory bearer',async()=>{
 let reject=false,cleared=false
 const client=createAdminClient('https://api.example.com',(async(url:string)=>url.endsWith('/compatibility')?Response.json(contract):reject?Response.json({supportedApiVersions:[2]},{status:426}):Response.json({user:{id:'1'},role:'viewer'})) as typeof fetch)
 client.onUnauthorized(()=>{cleared=true});await client.restoreSession();reject=true;await assert.rejects(client.request('/admin/boards'),/Backend-supported AdminDesk API versions: 2/);assert.equal(cleared,true)
})

test('cookie-only sign-in needs a valid active staff session rather than a returned bearer',async()=>{
 const client=createAdminClient('https://api.example.com',(async(url:string,options:RequestInit)=>{
 if(url.endsWith('/compatibility'))return Response.json(contract)
 assert.equal(options.credentials,'include')
 return Response.json(url.endsWith('/sign-in/email')?{user:{id:'1'}}:{user:{id:'1'},role:'administrator'})
 }) as typeof fetch)
 assert.equal((await client.signIn('staff@example.test','test-password')).role,'administrator')
 const invalid=createAdminClient('https://api.example.com',(async(url:string)=>Response.json(url.endsWith('/compatibility')?contract:{user:{id:'1'},role:'untrusted'})) as typeof fetch)
 await assert.rejects(invalid.restoreSession(),/invalid staff session/)
})


test('unsupported Operator staff sessions are rejected on cookie restore and sign-in',async()=>{
 const client=createAdminClient('https://api.example.com',(async(url:string)=>Response.json(url.endsWith('/compatibility')?contract:url.endsWith('/sign-in/email')?{token:'unsupported-session'}:{user:{id:'1'},role:'operator'})) as typeof fetch)
 await assert.rejects(client.restoreSession(),/invalid staff session/)
 await assert.rejects(client.signIn('staff@example.test','fixture-password'),/invalid staff session/)
})
