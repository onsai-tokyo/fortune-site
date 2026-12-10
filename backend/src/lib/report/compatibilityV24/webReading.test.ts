import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCompatibilityV24 } from './cards.js'
import { characterCount, compatibilityParts } from './composer.js'
import { composeWebCompatibility, webCompatibilityCards, webCompatibilityReport } from './webReading.js'

test('Web scenes and evidence are complete across the full day and mansion catalogue', () => {
  const stems = Array.from('甲乙丙丁戊己庚辛壬癸')
  const branches = Array.from('子丑寅卯辰巳午未申酉戌亥')
  const days = Array.from({ length: 60 }, (_, i) => stems[i % 10] + branches[i % 12])
  for (const a of days) for (const b of days) for (let offset = 0; offset < 27; offset++) {
    const parts = compatibilityParts(a, b, `SR-${String(offset).padStart(2, '0')}`)
    const { basis, chapters } = composeWebCompatibility(parts)
    assert.equal(chapters.length, 7)
    assert.equal(basis.dayPillars.self, a)
    assert.equal(basis.dayPillars.partner, b)
    assert.equal(basis.sukuyo.selfSeesPartner, parts.mansionRelation.a_sees_b)
    assert.equal(basis.sukuyo.partnerSeesSelf, parts.mansionRelation.b_sees_a)
    assert.equal(basis.sukuyo.distance, parts.mansionRelation.distance)
    for (const { sections, shortReading, readingNote } of chapters) {
      assert.equal(sections.length, 2)
      assert.ok(shortReading.endsWith('。') && /あなた/.test(shortReading) && /相手/.test(shortReading))
      assert.ok(characterCount(shortReading) < 180)
      assert.ok(sections.every(section => section.body.endsWith('。')))
      const full = sections.map(section => section.body).join('')
      assert.ok(characterCount(full) < 500)
      assert.doesNotMatch(full, /undefined|見方を変えて親しさの育ち方に目を向けると|慣れるにつれて落ち着いていく/)
      if (readingNote) assert.match(readingNote, /連絡を望まない意思/)
    }
  }
})

test('both ordered roles survive where the two systems give different directions', () => {
  const self = { shichuDay: '壬午', sukuyo: '心' }
  const partner = { shichuDay: '乙亥', sukuyo: '亢' }
  const forward = webCompatibilityCards(buildCompatibilityV24(self, partner, '友人').cards)
  const reverse = webCompatibilityCards(buildCompatibilityV24(partner, self, '友人').cards)
  assert.deepEqual(forward.compatibilityBasis?.sukuyo, { family: '安壊', distance: '近距離', selfSeesPartner: '壊', partnerSeesSelf: '安' })
  assert.deepEqual(reverse.compatibilityBasis?.sukuyo, { family: '安壊', distance: '近距離', selfSeesPartner: '安', partnerSeesSelf: '壊' })
  assert.match(forward.cards[0].sections![0].body, /あなたは相手の見方から新しい発見/)
  assert.match(forward.cards[0].sections![1].body, /相手からの気軽な声かけ/)
  assert.match(reverse.cards[0].sections![0].body, /あなたは事情を聞いてもらい/)
  assert.match(reverse.cards[0].sections![1].body, /あなたが気軽に声をかけ/)
  assert.match(forward.cards[6].sections![1].body, /相手が再開を望む場合は、以前の親しさで距離を決めず、あなたが今望む交流の範囲を尊重/)
  assert.match(reverse.cards[6].sections![1].body, /あなたは以前の親しさで距離を決めず、相手が今望む交流の範囲を尊重/)
  assert.match(forward.cards[4].sections![0].body, /あなたは「小さな約束が守られること」、相手は「事情を聞いたうえで支えてもらえること」/)
  for (const card of forward.cards.filter((_, i) => i !== 4)) {
    assert.doesNotMatch(card.sections?.[0].body ?? '', /小さな約束が守られること|事情を聞いたうえで支えてもらえること/)
  }

  const cross = composeWebCompatibility(compatibilityParts('壬午', '丙子', 'SR-24'))
  assert.match(cross.chapters[0].sections[0].body, /あなたは面白そうな場所を見つけて誘い/)
  assert.match(cross.chapters[0].sections[1].body, /相手からの気軽な声かけ/)
})

test('the Web projection preserves archived originals, unrecognized chapters and locked cards', () => {
  const report = buildCompatibilityV24({ shichuDay: '壬午', sukuyo: '心' }, { shichuDay: '乙亥', sukuyo: '亢' }, '友人')
  const original = structuredClone(report)
  const [one, two, three, four, five] = report.cards
  const pagesOnly = { ...one, sections: undefined }
  const legacy = { ...two, metadataRefs: undefined }
  const edited = { ...three, pages: [{ ...three.pages[0], text: '保存した編集済みの本文。' }] }
  const locked = { ...four, access: { locked: true }, sections: [], pages: [] }
  const unrelated = { ...five, id: 'couple-timing-2024' }
  const mismatchedKey = { ...five, metadataRefs: five.metadataRefs?.map((ref, i) => i === 0 ? ref.replace('乙亥', '甲子') : ref) }
  const result = webCompatibilityCards([pagesOnly, legacy, edited, locked, unrelated, mismatchedKey])
  assert.ok(result.cards[0].shortReading)
  assert.deepEqual(result.cards.slice(1), [legacy, edited, locked, unrelated, mismatchedKey])
  const edition = webCompatibilityReport(report)
  assert.ok(edition.reportText.includes('双方が話し合いを望む'))
  assert.ok(edition.reportText.length < original.reportText.length)
  assert.deepEqual(report, original)
})
