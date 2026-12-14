import assert from 'node:assert/strict'
import test from 'node:test'
import { marriageYears, type MarriageTiming } from './focusResults.ts'

function annual(): MarriageTiming['annual'] {
  return Array.from({ length: 10 }, (_, index) => ({
    year: 2026 + index, kanshi: '己酉', tenGod: '正官', relationshipSignals: [],
    relationshipEvents: [], themes: ['一年のテーマ'],
  }))
}

test('婚期の候補と連続した対人期を異なる読みで表示する', () => {
  const rows = annual()
  rows[3].marriageCandidate = { state: 'conditional', kind: 'formalization', condition: '標準時の命盤で結婚の条件を具体化する候補です。目安は2029年4月10日ごろです。' }
  rows[3].relationshipBasis = ['武曲化禄が本命夫妻宮に入る。\n2029年2月3日から2029年3月5日']
  const westernEpisode = { start: '2032-07-13T22:23:00.000Z', end: '2033-04-30T14:11:00.000Z' }
  for (const index of [6, 7]) {
    rows[index].relationshipBasis = ['天王星と対人関係の軸が重なる']
    rows[index].marriageCandidate = { kind: 'reassessment', condition: '暮らしの条件を決め直す節目です。', westernEpisode }
  }
  const result = marriageYears({
    annual: rows, marriageCandidates: [rows[3]], relationshipMilestones: [rows[3], rows[6], rows[7]],
  }, 2026)
  assert.deepEqual(result[3].tags, ['婚期の参考年（条件付き）'])
  assert.match(result[3].summary, /標準時の命盤/u)
  assert.doesNotMatch(JSON.stringify(result[3].sections), /\d+月|\d+日/u)
  for (const index of [6, 7]) {
    assert.deepEqual(result[index].tags, ['関係・暮らしの節目'])
    assert.match(result[index].summary, /2032年から2033年/u)
    assert.doesNotMatch(result[index].summary, /\d+月|\d+日/u)
    assert.equal(result[index].sections.find(section => section.heading === 'この読みの根拠')?.body,
      '天王星と対人関係の軸が重なる')
  }
})

test('旧形式の候補を表示し、節入りの判定保留では候補を表示しない', () => {
  const rows = annual()
  const source = { annual: rows, marriageCandidates: [rows[3]] }
  assert.deepEqual(marriageYears(source, 2026)[3].tags, ['婚期の参考年'])
  const withheld = marriageYears({ ...source, solarTermBoundaryUncertain: true }, 2026)
  assert.deepEqual(withheld[3].tags, [])
  assert.match(withheld[3].summary, /出生時刻が確認できるまで/u)
})
