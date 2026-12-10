import test from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import express from 'express'
import jwt from 'jsonwebtoken'
import { webRouter } from './web.js'
import { readingRouter } from './reading.js'
import { buildCompatibilityV24 } from '../lib/report/compatibilityV24/cards.js'

test('the authenticated Web cards route adapts a saved report without changing the shared response or access', async t => {
  const userId = 'studied-account'
  const conversationId = 'saved-compatibility'
  const source = buildCompatibilityV24({ shichuDay: '壬午', sukuyo: '心' }, { shichuDay: '乙亥', sukuyo: '亢' }, '友人')
  const archived = structuredClone(source)
  const db = 'https://compatibility-fixture.invalid'
  const secret = 'local-test-secret'
  const originalFetch = globalThis.fetch
  const env = {
    SUPABASE_URL: db,
    SUPABASE_SERVICE_KEY: 'local-test-key',
    SUPABASE_JWT_SECRET: secret,
    ANNUAL_READING_ENGINE: 'legacy',
    READING_CARD_PURCHASES: 'disabled',
  }
  const previous = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]))
  Object.assign(process.env, env)
  t.after(() => {
    globalThis.fetch = originalFetch
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  globalThis.fetch = async input => {
    const url = new URL(String(input))
    assert.equal(url.origin, db)
    assert.equal(url.pathname, '/rest/v1/reading_conversations')
    assert.equal(url.searchParams.get('id'), 'eq.' + conversationId)
    const rows = url.searchParams.get('user_id') === 'eq.' + userId ? [{
      kind: 'compatibility',
      birth_data: {},
      updated_at: '2026-12-01T00:00:00Z',
      report_text: archived.reportText,
      calculated_data: { _structuredReport: archived },
    }] : []
    return Response.json(rows)
  }
  const app = express()
  app.use('/api/web', webRouter)
  app.use('/api/reading', readingRouter)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>(resolve => server.once('listening', resolve))
  t.after(async () => {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  })
  const signed = (subject: string) => jwt.sign({ sub: subject }, secret, { audience: 'authenticated', issuer: db + '/auth/v1', expiresIn: 600 })
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const path = `/reading/${conversationId}/cards`
  const auth = { Authorization: `Bearer ${signed(userId)}` }
  const native = await originalFetch(origin + '/api' + path, { headers: auth })
  assert.equal(native.status, 200)
  const nativeBody = await native.json()
  assert.deepEqual(nativeBody.cards, archived.cards)
  assert.equal(nativeBody.reportText, archived.reportText)

  const web = await originalFetch(origin + '/api/web' + path, { headers: { ...auth, 'If-None-Match': native.headers.get('etag')! } })
  assert.equal(web.status, 200)
  assert.notEqual(web.headers.get('etag'), native.headers.get('etag'))
  const webBody = await web.json()
  assert.ok(webBody.cards.every((card: { shortReading?: string }) => card.shortReading))
  assert.equal(webBody.compatibilityBasis.sukuyo.selfSeesPartner, '壊')
  assert.ok(webBody.reportText.length < archived.reportText.length)

  process.env.READING_CARD_PURCHASES = 'enabled'
  const projected = await originalFetch(origin + '/api/web' + path, { headers: auth })
  assert.equal(projected.status, 200)
  assert.deepEqual((await projected.json()).cards.map((card: { shortReading?: string }) => card.shortReading),
    webBody.cards.map((card: { shortReading?: string }) => card.shortReading))
  assert.equal((await originalFetch(origin + '/api/web' + path)).status, 401)
  const denied = await originalFetch(origin + '/api/web' + path, { headers: { Authorization: `Bearer ${signed('another-account')}` } })
  assert.equal(denied.status, 404)
  assert.equal((await denied.json()).cards, undefined)
  assert.deepEqual(source, archived)
})
