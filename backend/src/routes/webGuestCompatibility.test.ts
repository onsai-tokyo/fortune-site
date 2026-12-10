import test from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import express from 'express'
import { webGuestRouter } from './webGuest.js'
import { buildCompatibilityV24 } from '../lib/report/compatibilityV24/cards.js'
import { birthMaterials } from '../lib/report/coupleAllYears/timeline.js'

test('Web guest compatibility returns seven edited chapters without a meeting year', async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/web/guest', webGuestRouter)
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>(resolve => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/web/guest`
  const self = { birthDate: '1995-02-20', birthTime: null, birthplace: '', gender: 'female' }
  const partner = { birthDate: '1994-06-18', birthTime: '23:30', birthplace: '東京都', gender: 'male' }
  const pair = { self, partner, relationshipLabel: '友人' }
  const send = (path: string, body: unknown) => fetch(origin + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  try {
    const response = await send('/compatibility', pair)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    const { cards, compatibilityBasis } = await response.json()
    const [a, b] = [self, partner].map(birthMaterials)
    const expected = buildCompatibilityV24(
      { shichuDay: a.dayPillar, sukuyo: a.mansion },
      { shichuDay: b.dayPillar, sukuyo: b.mansion },
      pair.relationshipLabel,
    )
    assert.deepEqual(cards.map((card: { id: string }) => card.id), Array.from({ length: 7 }, (_, i) => `compat-v24-${i + 1}`))
    assert.deepEqual(cards.map((card: { title: string }) => card.title), expected.cards.map(card => card.title))
    assert.deepEqual([compatibilityBasis.dayPillars.self, compatibilityBasis.dayPillars.partner], [a.dayPillar, b.dayPillar])
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i]
      assert.ok(card.shortReading.length < 180)
      assert.deepEqual(card.sections.map((s: { heading: string }) => s.heading), ['日柱から見る関わり方', '宿曜から見る距離感'])
      assert.ok(card.sections.map((s: { body: string }) => s.body).join('').length < expected.cards[i].sections![0].body.length)
    }
    assert.ok(cards[6].readingNote.includes('双方が話し合いを望む'))

    const invalid = await send('/compatibility', { ...pair, partner: { ...partner, birthDate: '1994-02-30' } })
    assert.equal(invalid.status, 400)
    assert.equal((await invalid.json()).cards, undefined)

    const timeline = await send('/couple', { ...pair, meetingYear: null })
    assert.equal(timeline.status, 200)
    const noMeeting = await timeline.json()
    assert.equal(noMeeting.timeline.status, 'needs_meeting_year')
    assert.ok(noMeeting.cards.every((card: { scope?: string }) => card.scope !== 'couple'))
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  }
})
