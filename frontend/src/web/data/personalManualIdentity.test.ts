import { test } from 'node:test'
import assert from 'node:assert/strict'
import catalog from './personalManualCatalog.json' with { type: 'json' }
import { personalManualIdentity } from './personalManualIdentity.ts'

const card = (mansion: string, dayPillar: string) => ({
  kind: 'essence',
  scope: 'self',
  evidence: [
    { family: '干支', system: '四柱推命', detail: `生まれた日の干支：${dayPillar}` },
    { family: '宿曜', system: '宿曜', detail: `宿の分類：${mansion}宿` },
  ],
})

test('the Web guest evidence selects the matching copy and eight chapters', () => {
  const personal = card('心', '壬午')
  const partner = { ...card('壁', '乙未'), scope: 'couple' }
  assert.deepEqual(personalManualIdentity({ cards: [partner, personal, personal] }), { mansion: '心', dayPillar: '壬午' })
  assert.equal(catalog.mansions.心.nickname, 'ひみつやさん')
  assert.equal(catalog.mansions.心.chapters.length, 8)
  assert.ok(catalog.mansions.心.captions.壬)
})

test('saved reports can use their own chart sections even without card evidence', () => {
  assert.deepEqual(personalManualIdentity({
    chartSections: [
      { id: 'chart-lunar', owner: 'partner', list: [{ label: '本命宿', value: '心宿' }] },
      { id: 'chart-lunar', list: [{ label: '本命宿', value: '参宿' }] },
      { id: 'chart-four-pillars', table: { rows: [['年柱', '丁丑'], ['日柱', '乙未']] } },
    ],
    cards: [{ id: 'older-chapter', title: '以前の性格の章' }],
  }), { mansion: '参', dayPillar: '乙未' })
})

test('missing or inconsistent facts leave the existing chapters usable without a guessed type', () => {
  assert.equal(personalManualIdentity({ cards: [{ id: 'older-chapter', title: '以前の性格の章' }] }), undefined)
  assert.equal(personalManualIdentity({ cards: [card('心', '壬未')] }), undefined)
  assert.equal(personalManualIdentity({ cards: [card('心', '壬午'), card('参', '壬午')] }), undefined)
  assert.equal(personalManualIdentity({ cards: [{ ...card('心', '壬午'), access: { locked: true } }] }), undefined)
})

test('the catalog supplies all manuscript sections without a repeated sentence', () => {
  assert.equal(Object.keys(catalog.mansions).length, 27)
  assert.equal(Object.keys(catalog.dayPhrases).length, 60)
  const stems = Object.keys(catalog.elements).sort()
  assert.equal(stems.length, 10)
  for (const [mansion, manual] of Object.entries(catalog.mansions)) {
    assert.deepEqual(Object.keys(manual.captions).sort(), stems)
    assert.equal(manual.strengths.length, 3)
    assert.equal(manual.cautions.length, 3)
    assert.equal(manual.chapters.length, 8)
    const texts = [manual.intro, manual.scene, ...manual.strengths, ...manual.cautions, ...manual.chapters.map(part => part.text)]
    assert.equal(new Set(texts).size, texts.length, mansion)
  }
})
