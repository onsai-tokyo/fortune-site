import assert from 'node:assert/strict'
import { test } from 'node:test'
import { personalManual } from './personalManual.ts'
import type { Chapter } from './types'

function chapter(id: string, label: string, title: string, example = ''): Chapter {
  return {
    id: `personality-${id}`, title, sub: label, image: '',
    sections: [{ heading: label, body: example ? `${title}\n\n${example}` : title }],
  }
}

test('groups the same reading into five topics and links each extra excerpt to its own chapter', () => {
  const chapters = [
    chapter('01', '人生の軸', '引き受けた仕事が形になると、次に進みやすいです。'),
    chapter('02', '考え方のくせ', '迷ったときは、案を並べて違いを考えます。', '相談では、試したい案がどれかを先に伝えると話が進みやすいです。'),
    chapter('04', '感情の動きと伝え方', '気持ちは、事情を整理してからのほうが話しやすいです。'),
    chapter('05', '消耗と回復', '人の話を聞き続けたら、一人で書き出すと頭が整います。'),
    chapter('06', '外で見せる自分', '人前では、話が噛み合っていない点を整理して伝えます。'),
    chapter('07', '人との距離', '率直に意見を返せる相手と少しずつ打ち解けます。'),
    chapter('08', '恋の始まり', '会話のテンポが合う相手に関心を持ちやすいです。', '共同制作の場で、相手ならではの考え方が見えやすくなります。'),
    chapter('09', '関係の築き方', '続く関係では、暮らしの予定を一緒に考えることを大切にします。'),
    chapter('11', '働き方', '相手の要望を聞き、期限や手順を具体的に整理できます。', '依頼を受ける前に、作業の範囲を伝えておくと進めやすいです。'),
    chapter('13', '合う環境', '下書きを読んだ人の反応を聞ける環境が合います。'),
  ].reverse()
  const manual = personalManual(chapters)!
  assert.equal(manual.overview, '人前では、話が噛み合っていない点を整理して伝えます。気持ちは、事情を整理してからのほうが話しやすいです。')
  assert.deepEqual(manual.items.map(item => item.label), ['考え方・決め方', '人との距離感', '心の整え方', '恋愛', '働き方'])
  assert.deepEqual(manual.items.map(item => item.details.map(part => part.href.split('-').pop())), [
    ['02', '01'], ['07'], ['05'], ['08', '09'], ['11', '13'],
  ])
  for (const item of manual.items) {
    assert.ok(item.summary.length > 0 && [...item.summary].length <= 40)
    assert.ok(item.details.reduce((sum, part) => sum + [...part.body].length, 0) <= 110)
    for (const part of item.details) {
      const original = chapters.find(input => part.href === `/you/chapters/${input.id}`)!
      assert.ok(original.sections![0].body.includes(part.body))
      assert.notEqual(part.body, item.summary)
    }
  }
  assert.deepEqual(manual.items[3].details.map(part => part.label), ['惹かれるきっかけ', '関係が続く条件'])
})

test('shows the source-based sequence in an example when the headline contains both steps', () => {
  const manual = personalManual([
    chapter('02', '考え方のくせ',
      '言葉だけで決めにくいときは、小さな案を見える形にし、どこを直すか考えると判断が進みやすい読みです。'),
    chapter('05', '消耗と回復',
      '用事が一度に増えたときは、あとで見る連絡や書類をまとめ、自分で選んだ一つから確認すると落ち着きやすい読みです。'),
    chapter('07', '人との距離',
      '会話でお互いの事情を確認して、日々の小さな出来事を共有できる相手とは、仕事でも普段の付き合いでも、関係がゆっくり深まりやすい人です。',
      '「考えてみる。あとで話そう」と言える相手とは、距離を縮めやすいです。'),
  ])!
  assert.equal(manual.items[0].summary, '言葉だけで決めにくいときは、案を形にして考えると判断しやすいです。')
  assert.equal(manual.items[0].details[0].body, 'たとえば、言葉だけで決めにくいときは、小さな案を下書きにします。見返して、直したい箇所に印をつけます。')
  assert.equal(manual.items[1].summary, '「考えてみる。あとで話そう」と言える相手とは、距離を縮めやすいです。')
  assert.equal(manual.items[2].summary, '用事が重なったら、最初に確認するものを自分で選ぶと落ち着きやすいです。')
  assert.equal(manual.items[2].details[0].body, 'たとえば、用事が一度に増えたときは、あとで見る連絡や書類を同じメモにまとめます。その中から自分で一つ選び、内容を確認します。')
})

test('skips a near-copy in favour of an independent example from the reading', () => {
  const headline = '相談する前に、分かっている情報を手元でまとめます。'
  const next = '意見が割れた場面では、共通している条件を最初に確かめると話しやすくなります。'
  const manual = personalManual([
    chapter('02', '考え方のくせ', headline,
      `相談する前に、分かっている情報を手元でいったんまとめておきます。${next}`),
  ])!
  assert.equal(manual.items[0].summary, headline)
  assert.equal(manual.items[0].details[0].body, next)
})

test('uses another approved action when it has a long explanation', () => {
  const manual = personalManual([
    chapter('08', '恋の始まり', '相手の選んだ理由を聞けると、関心が育ちやすいです。',
      '好きなことや考えた案を持ち寄る場なら、どんなやり取りのあとに「また話したい」と感じたかを振り返ると、自分が大切にする距離感を言葉にしやすくなります。'),
    chapter('09', '関係の築き方', '考えたことを短く共有すると、相手も距離の取り方を決めやすくなります。'),
  ])!
  const [start, keep] = manual.items[0].details
  assert.equal(start.body, '好きなことや考えた案を持ち寄る場なら、「また話したい」と感じたやり取りを振り返ります。')
  assert.equal(start.href, '/you/chapters/personality-08')
  assert.equal(keep.href, '/you/chapters/personality-09')
  assert.ok([...start.body, ...keep.body].length <= 110)
})

test('offers the detailed chapter when the source has no distinct action or example', () => {
  const manual = personalManual([
    chapter('05', '消耗と回復', '用事が重なったときは、やることを増やすと疲れやすいです。'),
  ])!
  assert.ok(manual.items[0].summary)
  assert.equal(manual.items[0].details[0].body, '')
  assert.equal(manual.items[0].details[0].href, '/you/chapters/personality-05')
})

test('older and incomplete readings only use a matching chapter that is available', () => {
  const legacy = { id: 'work-reading', title: '保存した仕事の読みです。', sub: '働き方', image: '' }
  const manual = personalManual([legacy])!
  assert.equal(manual.overview, '')
  assert.deepEqual(manual.items.map(item => item.label), ['働き方'])
  assert.equal(manual.items[0].summary, legacy.title)
  assert.equal(manual.items[0].details[0].href, '/you/chapters/work-reading')
  assert.equal(personalManual([]), undefined)
})
