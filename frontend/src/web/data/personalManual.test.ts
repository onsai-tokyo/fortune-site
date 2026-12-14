import assert from 'node:assert/strict'
import { test } from 'node:test'
import { personalManual } from './personalManual.ts'
import type { Chapter } from './types'

function chapter(id: string, label: string, title: string): Chapter {
  return {
    id, title, sub: label, image: '',
    sections: [{ heading: label, body: `${title}これは冒頭の補足です。\n\n詳しい鑑定の続きです。` }],
  }
}

test('manual topics and overview use the exact headings and opening paragraphs of the linked reading', () => {
  const labels = [
    '人生の軸', '考え方のくせ', '学び方と深め方', '感情の動きと伝え方', '消耗と回復',
    '外で見せる自分', '人との距離', '恋の始まり', '関係の築き方', '家庭での自分',
    '働き方', 'チームでの役割', '合う環境',
  ]
  const chapters = labels.map((label, index) => chapter(
    `personality-${String(index + 1).padStart(2, '0')}`, label, `${label}の見出しです。`,
  )).reverse()
  const manual = personalManual(chapters)!
  assert.deepEqual(manual.overview.map(part => part.label), ['外で見せる自分', '感情の動きと伝え方'])
  assert.deepEqual(manual.chapters.map(part => part.label), [
    '人生の軸', '考え方のくせ', '人との距離', '消耗と回復', '恋の始まり', '関係の築き方', '働き方', '合う環境',
  ])
  for (const part of [...manual.overview, ...manual.chapters]) {
    const original = chapters.find(item => item.id === part.id)!
    assert.equal(part.href, `/you/chapters/${original.id}`)
    assert.equal(part.title, original.title)
    assert.equal(part.excerpt, `${original.title}これは冒頭の補足です。`)
  }
})

test('older and incomplete readings use the chapters they actually contain', () => {
  const legacy = { id: 'work-reading', title: '保存した仕事の読みです。', sub: '働き方', image: '' }
  assert.deepEqual(personalManual([legacy]), {
    overview: [],
    chapters: [{ id: legacy.id, href: '/you/chapters/work-reading', label: legacy.sub, title: legacy.title, excerpt: legacy.title }],
  })
  assert.deepEqual(personalManual([chapter('personality-11', '働き方', '資料を使える手順にまとめます。')])?.chapters.map(part => part.label), ['働き方'])
  assert.equal(personalManual([]), undefined)
})
