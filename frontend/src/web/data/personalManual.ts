import type { Chapter } from './types'

const limits = { overview: 75, summary: 40, body: 110 }

type TopicSource = { id: string; label?: string; legacy?: string[] }

const topics: { label: string; sources: TopicSource[] }[] = [
  {
    label: '考え方・決め方',
    sources: [
      { id: '02', legacy: ['考え方のくせ', '考え方・決め方'] },
      { id: '01', legacy: ['core', '人生の軸', '大切にしていること'] },
    ],
  },
  { label: '人との距離感', sources: [{ id: '07', legacy: ['distance', '人との距離', '人との距離感'] }] },
  { label: '心の整え方', sources: [{ id: '05', legacy: ['rest', '消耗と回復', '心の休め方'] }] },
  {
    label: '恋愛',
    sources: [
      { id: '08', label: '惹かれるきっかけ', legacy: ['恋の始まり', '恋愛'] },
      { id: '09', label: '関係が続く条件', legacy: ['関係の築き方'] },
    ],
  },
  {
    label: '働き方',
    sources: [
      { id: '11', legacy: ['strength', '働き方', '力の出し方'] },
      { id: '13', legacy: ['合う環境'] },
    ],
  },
]

const brackets: Record<string, string> = { '「': '」', '『': '』', '（': '）', '(': ')', '【': '】' }
const dependsOnPrevious = /^(?:その(?:ため|分|結果|場合|一方で|うえで)|そうすると|一方で|ただし|これによって)[、。\s]/u
const length = (text: string) => [...text].length

function sentences(text: string) {
  const parts: string[] = []
  const endings: string[] = []
  let part = ''
  for (const char of text.trim().replace(/\s+/gu, ' ')) {
    part += char
    if (brackets[char]) endings.push(brackets[char])
    else if (char === endings[endings.length - 1]) endings.pop()
    if ('。！？'.includes(char) && endings.length === 0) {
      parts.push(part.trim())
      part = ''
    }
  }
  if (part.trim()) parts.push(part.trim())
  return parts
}

// Tighten common reading phrases while keeping the condition and its outcome together.
function concise(sentence: string) {
  return sentence
    .replace(/^あなたは[、,\s]*/u, '')
    .replace(/(やすい|にくい)(?:読み|人)です。$/u, '$1です。')
    .replace(/ことに強みがあります。$/u, 'のが得意です。')
    .replace(/役割で、?力を使いやすいです。$/u, '役割が合います。')
    .replace(/(環境|職場)に力を使いやすいです。$/u, '$1なら力を発揮しやすいです。')
}

function compact(sentence: string) {
  return sentence
    .replace(/どこに([^、。]+)をかけるか決めるときは、/u, '$1の使い道を決めるときは、')
    .replace(/いくつかの案を出して、選び方によって何が変わるかを考えます。$/u, 'いくつかの案を比べます。')
    .replace(/小さな案を見える形にし、どこを直すか考えると/u, '案を形にして考えると')
    .replace(/判断が進みやすいです。$/u, '判断しやすいです。')
    .replace(/(予定|情報|用事|作業)が一度に増えたときは、/u, '$1が重なったら、')
    .replace(/あとで見る[^、。]+をまとめ、自分で選んだ一つから確認すると/u, '最初に確認するものを自分で選ぶと')
    .replace(/同じ出来事に違う見方があると気づき、/u, '違う見方に触れ、')
    .replace(/どんな考えで選んだかを聞けると、/u, '相手が選んだ理由を聞けると、')
}

function shortLine(lines: string[], max: number) {
  for (const line of lines) {
    if (length(line) <= max) return line
    const shorter = compact(line)
    if (length(shorter) <= max) return shorter
  }
  return ''
}

function chapterText(chapter?: Chapter) {
  if (!chapter) return []
  const title = chapter.title.trim()
  const lead = title && !/[。！？]$/u.test(title) ? title + '。' : title
  const lines = chapter.sections?.flatMap(section =>
    section.body.trim().split(/\n\s*\n/u).flatMap(sentences),
  ) ?? []
  return [...new Set([lead, ...lines].map(concise).filter(line => line && !dependsOnPrevious.test(line)))]
}

function samePoint(a: string, b: string) {
  const normalize = (line: string) => compact(line)
    .replace(/(?:ておきます|ます|です|でしょう)[。！？]?$/u, '')
    .replace(/(?:いったん|ひとまず)|[\p{P}\s]/gu, '')
  const [shorter, longer] = [normalize(a), normalize(b)].sort((first, second) => first.length - second.length)
  if (shorter === longer) return true
  if (shorter.length < 18) return false
  const phrases = new Set(Array.from({ length: shorter.length - 2 }, (_, index) => shorter.slice(index, index + 3)))
  const matches = [...phrases].filter(phrase => longer.includes(phrase)).length
  return matches >= phrases.size * 0.85
}

const usefulOutcome = /(?:判断が進み|決め|落ち着き|伝わり|整理し|言葉にし|切り替え|関係を整え|深まり|進め)やす(?:いです|くなります)$/u
const suggestedAction = /^(.*(?:考える|振り返る|確認する|確かめる|選ぶ|整理する|話す|試す|書く|書き出す|分ける|並べる|見直す))と、?([^。]+)。$/u
const scene = /^(.*?(?:ときは|場合は|場面では|日は|なら|たら))、([^、。]+)、([^、。]+)$/u

function sourceAction(line: string) {
  const match = suggestedAction.exec(line)
  return match && usefulOutcome.test(match[2]) ? match[1] : ''
}

function politeAction(action: string) {
  return action.replace(/(考え|確かめ|分け|並べ|つけ)る$/u, '$1ます')
    .replace(/振り返る$/u, '振り返ります')
    .replace(/選ぶ$/u, '選びます')
    .replace(/(話|試|書き出|見直)す$/u, '$1します')
    .replace(/書く$/u, '書きます')
    .replace(/する$/u, 'します')
    .replace(/(し|まとめ|比べ|選び|書き出し|分け)$/u, '$1ます')
}

function practicalExample(line: string) {
  const match = scene.exec(sourceAction(line))
  if (!match) return ''
  const [, situation, originalFirst, originalNext] = match
  // Illustrate the means named by the source. The order and chosen actions come from its sentence.
  const first = originalFirst
    .replace(/を見える形にし$/u, 'を下書きにし')
    .replace(/^(あとで見る[^、。]+を)まとめ$/u, '$1同じメモにまとめ')
  const next = originalNext
    .replace(/^どこを直すか考える$/u, '見返して、直したい箇所に印をつける')
    .replace(/^自分で選んだ一つから確認する$/u, 'その中から自分で一つ選び、内容を確認する')
  if (first === originalFirst && next === originalNext && compact(line) === line) return ''
  const preparation = politeAction(first)
  const followUp = politeAction(next)
  return preparation.endsWith('ます') && followUp.endsWith('ます')
    ? `たとえば、${situation}、${preparation}。${followUp}。`
    : ''
}

function detailText(lines: string[], summary: string, max: number) {
  const additional = lines.filter(line => !samePoint(line, summary))
  const first = shortLine(additional, max)
  if (first) {
    const remaining = Math.min(90, max) - length(first)
    const second = length(first) < 65
      ? shortLine(additional.filter(line => length(line) >= 20 && !samePoint(line, first)), remaining)
      : ''
    return first + second
  }

  // Keep the action of a distinct recommendation when its full explanation exceeds the space.
  const advice = shortLine(additional.flatMap(line => {
    const action = sourceAction(line).replace(/どんなやり取りのあとに(「[^」]+」)と感じたかを振り返る$/u, '$1と感じたやり取りを振り返る')
    return action ? [politeAction(action) + '。'] : []
  }).filter(line => !samePoint(line, summary)), max)
  if (advice) return advice

  const examples = lines.filter(line => samePoint(line, summary)).map(practicalExample)
  return shortLine(examples.filter(example => example && !samePoint(example, summary)), max)
}

export function personalManual(chapters: readonly Chapter[]) {
  const byId = new Map(chapters.map(chapter => [chapter.id, chapter]))
  const front = chapterText(byId.get('personality-06'))
  const inner = chapterText(byId.get('personality-04'))
  const innerLead = shortLine(inner, 39)
  const frontLead = shortLine(front, limits.overview - length(innerLead))
  const overview = frontLead + (innerLead || shortLine(inner, limits.overview - length(frontLead)))

  const items = topics.flatMap(topic => {
    const sources = topic.sources.flatMap(source => {
      const id = 'personality-' + source.id
      const chapter = byId.get(id) ?? chapters.find(ch => source.legacy?.some(name =>
        ch.id === name || ch.sub.trim() === name || ch.sections?.some(section => section.heading.trim() === name),
      ))
      const lines = chapterText(chapter)
      if (!chapter || !lines.length) return []
      return [{ id: chapter.id, label: source.label, title: chapter.sub.trim() || topic.label, lines }]
    })
    if (!sources.length) return []
    const summary = shortLine(sources.flatMap(source => source.lines), limits.summary)
    const detailBudget = Math.floor(limits.body / sources.length)
    const details = sources.map(source => ({
      href: `/you/chapters/${source.id}`,
      label: source.label,
      title: source.title,
      body: detailText(source.lines, summary, detailBudget),
    }))
    let remaining = limits.body - details.reduce((sum, detail) => sum + length(detail.body), 0)
    details.forEach((detail, index) => {
      if (detail.body || remaining <= detailBudget) return
      detail.body = detailText(sources[index].lines, summary, remaining)
      remaining -= length(detail.body)
    })
    return [{ label: topic.label, summary, details }]
  })
  return items.length ? { overview, items } : undefined
}

export type PersonalManualReading = NonNullable<ReturnType<typeof personalManual>>
