import test from 'node:test'
import assert from 'node:assert/strict'
import { keepReadingVisible, personalYearProse, visibleYearSections } from './readingPresentation'

test('the annual prose identifies which calculated cycle changes', () => {
  const family = 'timeline-v3'
  assert.equal(personalYearProse('この年は、人生の大きな流れが切り替わる節目でもあります。', [
    { family, system: '四柱推命', detail: '大運壬午開始（2029年11月）' },
  ]), '四柱推命では2029年11月に大運が壬午へ切り替わります。')
  assert.equal(personalYearProse('この年は、人生の大きな流れが切り替わる節目でもありました。', [
    { family, system: 'インド占星術', detail: 'マハーダシャーSaturn開始（2032年5月）' },
  ]), 'インド占星術では2032年5月に長い周期が切り替わりました。')
})

test('hide evidence section in presentation without removing stored source evidence', () => {
  const sections = [{ heading: 'この年の流れ', body: '本文' }, { heading: '根拠と期間', body: '計算根拠' }]
  assert.deepEqual(visibleYearSections(sections), [sections[0]])
  assert.equal(sections.length, 2)
})
test('keep complete readings on background refresh, never show empty or different-owner initial state', () => {
  assert.equal(keepReadingVisible('ready', [{}], [{}]), true)
  assert.equal(keepReadingVisible('loading', [], []), false)
  assert.equal(keepReadingVisible('error', [], []), false)
  assert.equal(keepReadingVisible('ready', [], [{}]), false)
})
