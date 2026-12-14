import assert from 'node:assert/strict'
import test from 'node:test'
import { marriageYears, type MarriageTiming } from './focusResults'

function annual(): MarriageTiming['annual'] {
  return Array.from({ length: 10 }, (_, index) => ({
    year: 2026 + index, kanshi: '己酉', tenGod: '正官', relationshipSignals: [],
    relationshipEvents: [], themes: ['一年のテーマ'],
  }))
}

test('婚期の候補と連続した対人期を異なる読みで表示する', () => {
  const rows = annual()
  rows[3].marriageCandidate = { kind: 'formalization', condition: '標準時の命盤で結婚の条件を具体化する候補です。' }
  const westernEpisode = { start: '2032-07-13T22:23:00.000Z', end: '2033-04-30T14:11:00.000Z' }
  for (const index of [6, 7]) {
    rows[index].relationshipBasis = ['天王星と対人関係の軸が重なる']
    rows[index].marriageCandidate = { kind: 'reassessment', condition: '暮らしの条件を決め直す節目です。', westernEpisode }
  }
  const result = marriageYears({
    annual: rows, marriageCandidates: [rows[3]], relationshipMilestones: [rows[3], rows[6], rows[7]],
  }, 2026)
  assert.deepEqual(result[3].tags, ['婚期の候補'])
  assert.match(result[3].summary, /標準時の命盤/u)
  for (const index of [6, 7]) {
    assert.deepEqual(result[index].tags, ['関係・暮らしの節目'])
    assert.match(result[index].summary, /2032年7月14日から2033年4月30日/u)
    assert.equal(result[index].sections.find(section => section.heading === 'この読みの根拠')?.body,
      '天王星と対人関係の軸が重なる')
  }
})

test('旧形式の候補を表示し、節入りの判定保留では候補を表示しない', () => {
  const rows = annual()
  const source = { annual: rows, marriageCandidates: [rows[3]] }
  assert.deepEqual(marriageYears(source, 2026)[3].tags, ['婚期の候補'])
  const withheld = marriageYears({ ...source, solarTermBoundaryUncertain: true }, 2026)
  assert.deepEqual(withheld[3].tags, [])
  assert.match(withheld[3].summary, /出生時刻が確認できるまで/u)
})
