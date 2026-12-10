import test from 'node:test'
import assert from 'node:assert/strict'
import { compatibilityChapters } from './compatibilityChapters.ts'

test('new and saved reports keep the chapter order, names and original body text', () => {
  const cards = [
    { id: 'compat-v24-2', summary: '2章', title: '2章の見出し', scope: 'couple', pages: [{ label: '2章', text: '旧形式の保存本文です。' }] },
    { id: 'couple-timing-1', title: '保存済みの年表' },
    { id: 'compat-v24-1', summary: '1章', title: '1章の見出し',
      sections: [{ heading: '1章', body: '鑑定文です。\n\n次の段落です。' }] },
  ]
  const result = compatibilityChapters(cards)
  assert.deepEqual(result.map(({ number }) => number), [1, 2])
  assert.equal(result[0].name, '1章')
  assert.equal(result[0].headline, '1章の見出し')
  assert.equal(result[0].sections[0].body, '鑑定文です。\n\n次の段落です。')
  assert.equal(result[1].sections[0].body, '旧形式の保存本文です。')
})

test('locked chapters do not expose a body and non-compatibility cards stay separate', () => {
  const cards = [
    { id: 'compat-v24-1', summary: '1章', title: '見出し', access: { locked: true }, pages: [{ text: '非公開の本文' }] },
    { id: 'compat-v24-2', scope: 'self', title: '本人の鑑定' },
    { id: 'compat-overview', title: '以前の形式' },
  ]
  assert.deepEqual(compatibilityChapters(cards), [{
    id: 'compat-v24-1', number: 1, name: '1章', headline: '見出し', locked: true, sections: [],
  }])
})
