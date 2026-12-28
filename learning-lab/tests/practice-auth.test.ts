import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createPracticeCloud, PracticeCloudError } from '../src/practice/cloud.ts'

const config = { url: 'https://practice.supabase.co', publishableKey: 'sb_publishable_test' }
const key = `rustml-auth:${config.url}`
const redirect = 'https://rustml.example/learning/'
const auth = { access_token: 'access-a', refresh_token: 'refresh-a', expires_at: Date.now() / 1000 + 3600, user: { id: 'user-a', email: 'a@example.com' } }
const locationDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'location')
before(() => Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin: new URL(redirect).origin } }))
after(() => { if (locationDescriptor) Object.defineProperty(globalThis, 'location', locationDescriptor); else Reflect.deleteProperty(globalThis, 'location') })

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return { get length() { return values.size }, clear() { values.clear() }, getItem(k) { return values.get(k) ?? null }, key(i) { return [...values.keys()][i] ?? null }, removeItem(k) { values.delete(k) }, setItem(k, value) { values.set(k, value) } }
}
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}
const changedAccount = (error: unknown) => error instanceof PracticeCloudError && error.code === 'account_changed'

test('logout uses the UI owner even when a storage read already observed another account', async () => {
  const storage = memoryStorage()
  const client = createPracticeCloud(config, { storage, fetch: async () => Response.json(auth) })
  await client.signInWithPassword('a@example.com', 'password')
  const other = { ...auth, user: { id: 'user-b' }, access_token: 'access-b', refresh_token: 'refresh-b' }
  storage.setItem(key, JSON.stringify(other))
  assert.equal(client.session?.user.id, 'user-b')
  await assert.rejects(client.signOut('user-a'), changedAccount)
  assert.equal(storage.getItem(key), JSON.stringify(other))
})

test('known Auth failures have actionable messages without echoing server details', async () => {
  for (const code of ['invalid_credentials', 'email_not_confirmed', 'weak_password', 'over_email_send_rate_limit']) {
    const storage = memoryStorage()
    const client = createPracticeCloud(config, { storage, fetch: async () => Response.json({ error_code: code, message: 'PRIVATE DETAILS', password: 'secret' }, { status: 400 }) })
    await assert.rejects(client.signInWithPassword('a@example.com', 'password'), (error: unknown) => error instanceof PracticeCloudError && error.code === code && !error.message.includes('PRIVATE') && !error.message.includes('secret'))
    assert.equal(storage.getItem(key), null)
  }
})

test('offline, rate-limited and server-error refresh preserve the session for retry', async () => {
  for (const failure of ['offline', 429, 500] as const) {
    const storage = memoryStorage(), expired = JSON.stringify({ ...auth, expires_at: 1 })
    storage.setItem(key, expired)
    const client = createPracticeCloud(config, { storage, fetch: async () => {
      if (failure === 'offline') throw new Error('PRIVATE NETWORK DETAILS')
      return Response.json({ code: 'refresh_token_not_found', message: 'PRIVATE DETAILS' }, { status: failure })
    } })
    await assert.rejects(client.restoreSession(), (error: unknown) => error instanceof PracticeCloudError && error.code !== 'unauthenticated' && !error.message.includes('PRIVATE'))
    assert.equal(storage.getItem(key), expired)
  }
})

test('failed user validation clears only the exact access token used, including after refresh', async () => {
  for (const replacement of [false, true]) {
    const storage = memoryStorage(), started = deferred<void>(), response = deferred<Response>()
    storage.setItem(key, JSON.stringify({ ...auth, expires_at: 1 }))
    const refreshed = { ...auth, access_token: 'refreshed-access', refresh_token: 'refreshed-refresh' }
    const newer = { ...auth, access_token: 'newest-access', refresh_token: 'newest-refresh' }
    const client = createPracticeCloud(config, { storage, fetch: async url => {
      if (String(url).includes('grant_type=refresh_token')) return Response.json(refreshed)
      started.resolve(); return response.promise
    } })
    const pending = client.restoreSession()
    await started.promise
    if (replacement) storage.setItem(key, JSON.stringify(newer))
    response.resolve(Response.json({ code: 'bad_jwt' }, { status: 401 }))
    await assert.rejects(pending, (error: unknown) => error instanceof PracticeCloudError && error.code === 'unauthenticated')
    assert.equal(storage.getItem(key), replacement ? JSON.stringify(newer) : null)
  }
})

test('signup refuses redirects off this site before sending a credential or creating a verifier', async () => {
  const storage = memoryStorage()
  const client = createPracticeCloud(config, { storage, fetch: async () => { assert.fail('no credential request for an invalid redirect') } })
  for (const url of ['https://other.example/', redirect + '?x=1', redirect + '#token']) await assert.rejects(client.signUpWithPassword('a@example.com', 'password', url), (error: unknown) => error instanceof PracticeCloudError && error.code === 'invalid_redirect')
  assert.equal(storage.length, 0)
})

test('GitHub and Google logins open the matching provider with a fresh PKCE challenge and this page as the return address', async () => {
  const opened: string[] = []
  Object.assign(globalThis.location, { assign: (address: string) => { opened.push(address) } })
  const storage = memoryStorage()
  const cloud = createPracticeCloud(config, { storage, fetch: async () => { throw new Error('No request is expected before the redirect') } })
  const verifiers = new Set<string>()
  for (const provider of ['github', 'google'] as const) {
    await cloud.signInWithProvider(provider, redirect)
    const address = new URL(opened.pop()!)
    const verifier = storage.getItem(`${key}:pkce`)!
    verifiers.add(verifier)
    assert.equal(address.origin + address.pathname, `${config.url}/auth/v1/authorize`)
    assert.deepEqual(Object.fromEntries(address.searchParams), {
      provider, redirect_to: redirect, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 's256',
    })
    await assert.rejects(cloud.signInWithProvider(provider, 'https://evil.example/'))
  }
  assert.equal(verifiers.size, 2)
  assert.equal(opened.length, 0)
})

test('password login sends exact credentials and persists only session fields', async () => {
  const storage = memoryStorage(), password = '  secret-password-do-not-store  '
  const client = createPracticeCloud(config, { storage, fetch: async (url, init) => {
    assert.equal(String(url), `${config.url}/auth/v1/token?grant_type=password`)
    assert.equal(init?.method, 'POST')
    assert.deepEqual(JSON.parse(init!.body as string), { email: 'a@example.com', password })
    assert.equal((init!.headers as Record<string, string>).apikey, config.publishableKey)
    return Response.json({ ...auth, password, user: { ...auth.user, user_metadata: { password } } })
  } })
  assert.deepEqual(await client.signInWithPassword(' a@example.com ', password), auth)
  assert.deepEqual(JSON.parse(storage.getItem(key)!), auth)
  for (let i = 0; i < storage.length; i++) assert.ok(!storage.getItem(storage.key(i)!)!.includes(password))
})

for (const immediate of [false, true]) test(`signup ${immediate ? 'accepts an immediate session' : 'waits for confirmation without persisting a user as a session'}`, async () => {
  const storage = memoryStorage()
  const client = createPracticeCloud(config, { storage, fetch: async (url, init) => {
    const endpoint = new URL(String(url)), body = JSON.parse(init!.body as string)
    assert.equal(endpoint.pathname, '/auth/v1/signup')
    assert.equal(endpoint.searchParams.get('redirect_to'), redirect)
    assert.equal(init?.method, 'POST')
    const verifier = storage.getItem(`${key}:pkce`)!
    assert.ok(verifier.length >= 43)
    assert.deepEqual(body, { email: 'a@example.com', password: 'secret-password', code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 's256' })
    return Response.json(immediate ? auth : auth.user)
  } })
  const result = await client.signUpWithPassword(' a@example.com ', 'secret-password', redirect)
  assert.deepEqual(result, immediate ? auth : null)
  assert.deepEqual(client.session, immediate ? auth : null)
  assert.equal(storage.getItem(`${key}:pkce`) === null, immediate)
  if (!immediate) assert.equal(storage.getItem(key), null)
})

test('resend creates a fresh PKCE flow without credentials or a session', async () => {
  const storage = memoryStorage()
  storage.setItem(`${key}:pkce`, 'older-verifier')
  const client = createPracticeCloud(config, { storage, fetch: async (url, init) => {
    const endpoint = new URL(String(url)), verifier = storage.getItem(`${key}:pkce`)!
    assert.equal(endpoint.pathname, '/auth/v1/resend')
    assert.equal(endpoint.searchParams.get('redirect_to'), redirect)
    assert.notEqual(verifier, 'older-verifier')
    assert.deepEqual(JSON.parse(init!.body as string), { email: 'a@example.com', type: 'signup', code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 's256' })
    return Response.json({})
  } })
  await client.resendConfirmation(' a@example.com ', redirect)
  assert.equal(client.session, null)
  assert.ok(storage.getItem(`${key}:pkce`))
})

test('a refused or lost repeat request keeps the link of the e-mail sent before it', async () => {
  for (const [failure, code] of [['limit', 'over_email_send_rate_limit'], ['offline', 'network_error']]) {
    const storage = memoryStorage()
    let first = ''
    const client = createPracticeCloud(config, { storage, fetch: async (url, init) => {
      const { pathname } = new URL(String(url))
      if (pathname === '/auth/v1/signup') { first = storage.getItem(`${key}:pkce`)!; return Response.json(auth.user) }
      if (pathname === '/auth/v1/resend') {
        if (failure === 'offline') throw new Error('offline')
        return Response.json({ error_code: code }, { status: 429 })
      }
      assert.deepEqual(JSON.parse(init!.body as string), { auth_code: 'code-a', code_verifier: first })
      return Response.json(auth)
    } })
    await client.signUpWithPassword('a@example.com', 'secret-password', redirect)
    await assert.rejects(client.resendConfirmation('a@example.com', redirect), (error: unknown) => error instanceof PracticeCloudError && error.code === code)
    assert.equal((await client.completeOAuth('code-a')).user.id, 'user-a')
  }
})

for (const method of ['password', 'signup', 'resend'] as const) {
  for (const change of ['logout', 'account', 'verifier'] as const) test(`late ${method} cannot undo ${change}`, async () => {
    const storage = memoryStorage(), started = deferred<void>(), response = deferred<Response>()
    const client = createPracticeCloud(config, { storage, fetch: async () => { started.resolve(); return response.promise } })
    const pending = method === 'password' ? client.signInWithPassword('a@example.com', 'password') : method === 'signup' ? client.signUpWithPassword('a@example.com', 'password', redirect) : client.resendConfirmation('a@example.com', redirect)
    await started.promise
    if (change === 'logout') await client.signOut()
    else if (change === 'account') {
      storage.setItem(key, JSON.stringify({ ...auth, user: { id: 'user-b' }, access_token: 'access-b', refresh_token: 'refresh-b' }))
      storage.setItem(`${key}:pkce`, 'verifier-b')
    } else storage.setItem(`${key}:pkce`, 'new-verifier')
    const stored = storage.getItem(key), verifier = storage.getItem(`${key}:pkce`)
    response.resolve(Response.json(method === 'resend' ? {} : auth))
    await assert.rejects(pending, changedAccount)
    assert.equal(storage.getItem(key), stored)
    assert.equal(storage.getItem(`${key}:pkce`), verifier)
  })
}

for (const replacement of [false, true]) test(`invalid refresh ${replacement ? 'preserves a newer session for the same user' : 'clears the expired session even on HTTP 400'}`, async () => {
  const storage = memoryStorage(), started = deferred<void>(), response = deferred<Response>()
  storage.setItem(key, JSON.stringify({ ...auth, expires_at: 1 }))
  const client = createPracticeCloud(config, { storage, fetch: async url => {
    assert.ok(String(url).endsWith('/auth/v1/token?grant_type=refresh_token'))
    started.resolve(); return response.promise
  } })
  const pending = client.restoreSession()
  await started.promise
  const newer = { ...auth, access_token: 'new-access', refresh_token: 'new-refresh' }
  if (replacement) storage.setItem(key, JSON.stringify(newer))
  response.resolve(Response.json({ code: 'refresh_token_not_found', message: 'PRIVATE AUTH DETAILS' }, { status: 400 }))
  await assert.rejects(pending, (error: unknown) => error instanceof PracticeCloudError && error.code === 'unauthenticated' && !error.message.includes('PRIVATE'))
  assert.deepEqual(client.session, replacement ? newer : null)
})

test('logout clears locally before the network completes, and its late failure preserves a new login', async () => {
  const storage = memoryStorage(), logout = deferred<Response>()
  let signingInAgain = false
  const newer = { ...auth, access_token: 'new-access', refresh_token: 'new-refresh' }
  const client = createPracticeCloud(config, { storage, fetch: async (url, init) => {
    if (String(url).includes('/logout')) {
      assert.equal((init!.headers as Record<string, string>).Authorization, 'Bearer access-a')
      return logout.promise
    }
    return Response.json(signingInAgain ? newer : auth)
  } })
  await client.signInWithPassword('a@example.com', 'password')
  const pending = client.signOut()
  assert.equal(client.session, null)
  signingInAgain = true
  await client.signInWithPassword('a@example.com', 'new-password')
  logout.resolve(Response.json({ message: 'offline upstream' }, { status: 503 }))
  await assert.rejects(pending)
  assert.deepEqual(client.session, newer)
})

for (const renewable of [true, false]) test(`logout with an expired access token ${renewable ? 'ends the server session with a renewed one' : 'succeeds when the refresh token is dead too'}`, async () => {
  const storage = memoryStorage(), calls: string[] = []
  storage.setItem(key, JSON.stringify({ ...auth, expires_at: 1 }))
  const client = createPracticeCloud(config, { storage, fetch: async (_url, init) => {
    const token = new Headers(init?.headers).get('Authorization')
    calls.push(token ?? 'refresh')
    assert.equal(storage.length, 0, 'the browser is signed out before every request and stays so')
    if (token) return token === 'Bearer access-new' ? new Response(null, { status: 204 }) : Response.json({ error_code: 'bad_jwt' }, { status: 403 })
    assert.deepEqual(JSON.parse(init!.body as string), { refresh_token: auth.refresh_token })
    return renewable ? Response.json({ ...auth, access_token: 'access-new', refresh_token: 'refresh-new' }) : Response.json({ error_code: 'refresh_token_not_found' }, { status: 400 })
  } })
  await client.signOut('user-a')
  assert.deepEqual(calls, ['Bearer access-a', 'refresh', ...(renewable ? ['Bearer access-new'] : [])])
  assert.equal(storage.length, 0)
})

test('concurrent authenticated reads share one refresh and use its new access token', async () => {
  const storage = memoryStorage(), response = deferred<Response>(), started = deferred<void>()
  storage.setItem(key, JSON.stringify({ ...auth, expires_at: 1 }))
  let refreshCount = 0, readCount = 0
  const client = createPracticeCloud(config, { storage, fetch: async (url, init) => {
    if (String(url).includes('grant_type=refresh_token')) {
      refreshCount++; started.resolve()
      assert.deepEqual(JSON.parse(init!.body as string), { refresh_token: auth.refresh_token })
      return response.promise
    }
    readCount++
    assert.equal((init!.headers as Record<string, string>).Authorization, 'Bearer refreshed-access')
    return Response.json([])
  } })
  const first = client.progress(), second = client.progress()
  await started.promise
  response.resolve(Response.json({ ...auth, access_token: 'refreshed-access', refresh_token: 'refreshed-token' }))
  assert.deepEqual(await Promise.all([first, second]), [[], []])
  assert.equal(refreshCount, 1)
  assert.equal(readCount, 2)
})

for (const value of [null, {}, { ...auth, access_token: 123 }, { ...auth, refresh_token: '' }, { ...auth, user: { id: '' } }, { ...auth, expires_at: 'tomorrow' }]) {
  test(`malformed login response is not persisted: ${JSON.stringify(value)}`, async () => {
    const storage = memoryStorage()
    const client = createPracticeCloud(config, { storage, fetch: async () => Response.json(value) })
    await assert.rejects(client.signInWithPassword('a@example.com', 'password'), (error: unknown) => error instanceof PracticeCloudError && error.code === 'invalid_session')
    assert.equal(storage.getItem(key), null)
  })
}

test('malformed signup response is rejected and leaves no pending verifier', async () => {
  const storage = memoryStorage()
  const client = createPracticeCloud(config, { storage, fetch: async () => Response.json({ id: '' }) })
  await assert.rejects(client.signUpWithPassword('a@example.com', 'password', redirect), (error: unknown) => error instanceof PracticeCloudError && error.code === 'invalid_session')
  assert.equal(storage.getItem(key), null)
  assert.equal(storage.getItem(`${key}:pkce`), null)
})

test('a numeric code next to error_code keeps its meaning: dead sessions are cleared, wrong passwords are named', async () => {
  for (const [name, status] of [['refresh_token_not_found', 400], ['bad_jwt', 403], ['user_banned', 403], ['user_not_found', 403]] as const) {
    const storage = memoryStorage()
    storage.setItem(key, JSON.stringify(name === 'bad_jwt' ? auth : { ...auth, expires_at: 1 }))
    const client = createPracticeCloud(config, { storage, fetch: async () => Response.json({ code: status, error_code: name, msg: 'PRIVATE' }, { status }) })
    await assert.rejects(client.restoreSession(), (error: unknown) => error instanceof PracticeCloudError && error.code === 'unauthenticated')
    assert.equal(storage.getItem(key), null)
  }
  const client = createPracticeCloud(config, { storage: memoryStorage(), fetch: async () => Response.json({ code: 400, error_code: 'invalid_credentials', msg: 'PRIVATE' }, { status: 400 }) })
  await assert.rejects(client.signInWithPassword('a@example.com', 'password'), (error: unknown) => error instanceof PracticeCloudError && error.code === 'invalid_credentials')
})

test('a session kept from a wrong clock is renewed once instead of being deleted', async () => {
  const storage = memoryStorage()
  // Signed in with the clock three days ahead; now the clock is right and the access token has expired.
  storage.setItem(key, JSON.stringify({ ...auth, expires_at: Date.now() / 1000 + 3 * 86400 }))
  const calls: string[] = []
  let renewable = true
  const client = createPracticeCloud(config, { storage, fetch: async (input, init) => {
    const path = new URL(String(input)).pathname, token = new Headers(init?.headers).get('Authorization')
    calls.push(path)
    if (path === '/auth/v1/token') return renewable ? Response.json({ ...auth, access_token: 'access-new', refresh_token: 'refresh-new', expires_in: 3600 }) : Response.json({ error_code: 'refresh_token_not_found' }, { status: 400 })
    return token === 'Bearer access-new' ? Response.json(auth.user) : Response.json({ code: 403, error_code: 'bad_jwt' }, { status: 403 })
  } })
  assert.equal((await client.restoreSession())?.access_token, 'access-new')
  assert.deepEqual(calls, ['/auth/v1/user', '/auth/v1/token', '/auth/v1/user'])
  storage.setItem(key, JSON.stringify({ ...auth, expires_at: Date.now() / 1000 + 3 * 86400 }))
  renewable = false
  await assert.rejects(client.restoreSession(), (error: unknown) => error instanceof PracticeCloudError && error.code === 'unauthenticated')
  assert.equal(storage.getItem(key), null)
})

test('session lifetime follows this device clock, not the absolute server time', async () => {
  // Server clocks one hour behind and one day ahead of this device.
  for (const skew of [-3600, 86400]) {
    const storage = memoryStorage()
    storage.setItem(key, JSON.stringify({ ...auth, expires_at: 1 }))
    let refreshes = 0
    const client = createPracticeCloud(config, { storage, fetch: async url => {
      if (!String(url).includes('grant_type=refresh_token')) return Response.json([])
      refreshes++
      return Response.json({ ...auth, expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 + skew })
    } })
    await client.progress(); await client.progress()
    assert.equal(refreshes, 1)
    assert.ok(Math.abs(client.session!.expires_at - (Date.now() / 1000 + 3600)) < 5)
  }
})

test('two tabs renewing one expired token both continue when Auth reuses the refresh token', async () => {
  const storage = memoryStorage()
  storage.setItem(key, JSON.stringify({ ...auth, expires_at: 1 }))
  const responses = [deferred<Response>(), deferred<Response>()]
  let started = 0
  const bothStarted = deferred<void>()
  const tab = (index: number) => createPracticeCloud(config, { storage, fetch: async url => {
    if (!String(url).includes('grant_type=refresh_token')) return Response.json([])
    if (++started === 2) bothStarted.resolve()
    return responses[index].promise
  } })
  const pending = [tab(0).progress(), tab(1).progress()]
  await bothStarted.promise
  responses.forEach((response, index) => response.resolve(Response.json({ ...auth, access_token: `renewed-${index}`, refresh_token: 'shared-refresh' })))
  assert.deepEqual(await Promise.all(pending), [[], []])
  assert.equal(JSON.parse(storage.getItem(key)!).refresh_token, 'shared-refresh')
})
