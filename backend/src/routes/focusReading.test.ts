import assert from 'node:assert/strict'
import test from 'node:test'
import express from 'express'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { calcRouter, calcShichuResult, calcTimingCycles } from '../lib/divination/index.js'
import { marriageTimingContext } from '../lib/divination/marriageTiming.js'
import { japanDateParts } from '../lib/japanDate.js'

test('入籍の目安は合意の翌日から365日間の残りを日本時間の年で返す', () => {
  const birth = Date.parse('1995-03-16')
  const agreed = (date: string, now: string) => marriageTimingContext({ status: 'agreed', date }, birth, new Date(now))
  assert.deepEqual(agreed('2026-12-15', '2026-12-15T03:00:00Z'), { status: 'agreed', years: [2026, 2027] })
  assert.deepEqual(agreed('2026-12-31', '2026-12-31T14:59:59Z'), { status: 'agreed', years: [2027] })
  assert.equal(agreed('2027-01-01', '2026-12-31T14:59:59Z'), null)
  assert.deepEqual(agreed('2026-12-30', '2026-12-31T15:00:00Z'), { status: 'agreed', years: [2027] })
  assert.deepEqual(agreed('2024-02-29', '2025-02-27T15:00:00Z'), { status: 'agreed', years: [2025] })
  assert.deepEqual(agreed('2024-02-29', '2025-02-28T15:00:00Z'), { status: 'agreed', years: [] })
  assert.equal(agreed('2026-02-29', '2026-12-15T03:00:00Z'), null)
  assert.equal(agreed('1995-03-15', '2026-12-15T03:00:00Z'), null)
})

test('3月16日生まれの2026年は年単位の表現で月運と土星の根拠が残る', () => {
  const result = calcShichuResult(1995, 3, 16, 0, 52, 'female', { from: 2026, to: 2035 }, '愛知県名古屋市')
  const candidates = result.timing!.marriageCandidates
  assert.deepEqual(candidates.map(row => row.year), [2026, 2032])
  const { marriageCandidate, relationshipBasis } = candidates[0]
  assert.equal(marriageCandidate.state, 'conditional')
  assert.ok(marriageCandidate.monthlyMatches?.some(match => match.contacts.some(contact => contact.planet === '土星' && contact.axis === 'IC')))
  assert.match(marriageCandidate.condition!, /土星.*住まい・家庭/)
  assert.doesNotMatch([marriageCandidate.condition, ...relationshipBasis].join(' '), /\d+月|\d+日|\d{4}-\d\d-\d\d/)
})

test('a ten-year display window keeps every existing annual value and all decade calculations unchanged', () => {
  for (const gender of ['female','male'] as const) for (const hour of [undefined,5]) {
    const original=calcTimingCycles(1995,2,20,hour,0,gender)
    const focused=calcTimingCycles(1995,2,20,hour,0,gender,{from:2026,to:2035})
    assert.deepEqual(focused.annual,original.annual.filter(y=>y.year>=2026&&y.year<=2035))
    assert.deepEqual(focused.decades,original.decades)
    assert.equal(focused.direction,original.direction)
    assert.equal(focused.startDate,original.startDate)
    assert.ok(original.annual.every(y=>y.year>=2013&&y.year<=2055))
  }
})

test('display years also cover older dates and retain actual calendar values without inventing empty results', () => {
  for (const year of [1900,1940,2010]) {
    const result=calcTimingCycles(year,6,15,undefined,0,'female',{from:2026,to:2035})
    assert.deepEqual(result.annual.map(y=>y.year),Array.from({length:10},(_,i)=>2026+i))
    for (const row of result.annual) assert.equal(row.kanshi,calcShichuResult(row.year,6,15).shichuYear)
  }
  assert.throws(()=>calcTimingCycles(1995,2,20,undefined,0,'female',{from:2026,to:2036}),/Invalid annual display window/)
  assert.throws(()=>calcTimingCycles(1995,2,20,undefined,0,'female',{from:1980,to:1989}),/Invalid annual display window/)
})

test('the anonymous shichu endpoint returns ten JST calendar years only when konki is requested', async t => {
  const app=express();app.use(express.json());app.use(calcRouter)
  const server=createServer(app)
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.closeAllConnections();server.close()})
  const origin=`http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const call=(body:object)=>fetch(origin+'/shichu',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const now=japanDateParts()
  const reference=now.year
  const response=await call({birthDate:'1940-06-15',gender:'female',readingFocus:'konki'})
  assert.equal(response.status,200)
  const focused=await response.json() as ReturnType<typeof calcShichuResult> & { marriageTiming: unknown }
  assert.deepEqual(focused.timing?.annual.map(y=>y.year),Array.from({length:10},(_,i)=>reference+i))
  assert.equal(focused.fourPillars.length,3)
  assert.deepEqual(focused.marriageTiming, { status: 'chart', referenceYear: reference })
  const contextualBody = { birthDate:'1995-03-16', gender:'female', readingFocus:'konki' }
  const agreement = new Date(Date.UTC(now.year, now.month - 1, now.day)).toISOString().slice(0, 10)
  const agreed = { status:'agreed', date:agreement }
  for (const [input, expected] of [
    [agreed, marriageTimingContext(agreed, Date.parse(contextualBody.birthDate), new Date())],
    [{ status:'scheduled', year:reference + 1 }, { status:'scheduled', year:reference + 1 }],
    [{ status:'married', year:2026 }, { status:'married', year:2026 }],
    [{ status:'married' }, { status:'married' }],
  ] as const) {
    const result = await call({ ...contextualBody, marriageContext:input })
    assert.equal(result.status, 200)
    assert.equal(result.headers.get('cache-control'), 'no-store')
    const payload = await result.json()
    assert.deepEqual(payload.marriageTiming, { ...expected, referenceYear: reference })
    assert.equal(Boolean(payload.timing), input.status === 'agreed')
  }
  assert.equal((await call({ ...contextualBody, marriageContext:{ status:'married', year:reference + 1 } })).status,400)
  const legacyResponse=await call({birthDate:'1995-02-20',gender:'female'})
  assert.equal(legacyResponse.status,200)
  const legacy=await legacyResponse.json() as ReturnType<typeof calcShichuResult>
  assert.deepEqual(legacy.timing,calcShichuResult(1995,2,20,undefined,0,'female').timing)
  assert.equal((await call({birthDate:'1995-02-20',readingFocus:'konki'})).status,400)
  assert.equal((await call({birthDate:'1995-02-20',gender:'female',readingFocus:'private-token'})).status,400)
  assert.equal((await call({birthDate:'2300-02-20',gender:'female',readingFocus:'konki'})).status,400)
  assert.equal((await call({birthDate:'2015-02-20',gender:'female',readingFocus:'konki'})).status,400)
})
