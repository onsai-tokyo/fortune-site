import type { ReportCard, ReportSection, StructuredReport } from '../../reportCards.js'
import { compatibilityParts, composeCompatibility } from './composer.js'
import { COMPATIBILITY_V24_IDENTITY } from './version.js'
import { webDayScenes } from './webDayScenes.js'

export const WEB_COMPATIBILITY_REVISION = 'compatibility-web-7-chapters-v1'

type Parts = ReturnType<typeof compatibilityParts>
type Basis = {
  dayPillars: { self: string; partner: string; selfSeesPartner: string; partnerSeesSelf: string; branch: string }
  sukuyo: { family: string; distance: string | null; selfSeesPartner: string; partnerSeesSelf: string }
}

export type WebCompatibilityCard = ReportCard & { shortReading?: string; readingNote?: string }

const reunionNote = '双方が話し合いを望むことが前提です。連絡を望まない意思は尊重しましょう。'

const sameMansion = [
  '同じ話題で笑い合えると、ふたりとも気を張らずに話しやすくなります。意見が違ったときは、相手も同じ答えだと決めず、それぞれがそう考えた理由を聞いてみましょう。',
  '言葉が少なくても通じた経験は、ふたりの安心につながりやすいでしょう。自分のうれしいことが相手にも同じとは限らないので、今どんな会い方や連絡の頻度が心地よいかを聞き合ってみましょう。',
  '好みが似ていると暮らしを整えやすい一方、ふたりとも苦手な家事が後回しになることもあります。それぞれが得意なことと難しいことを伝え、必要なら外の手も借りられる形を考えてみましょう。',
  '同じことで笑ったり、言いにくい感覚を相手が言葉にしてくれたりすると、ふたりとも身近さを感じることがあります。話が弾んだら、似ている点から話を広げ、互いの違う経験にも耳を傾けてみましょう。',
  '共通する経験がある相談では、ふたりとも自分の話に引き寄せて聞きやすいでしょう。相手の話を最後まで聞いてから、本人は何がうれしかったか、どこが困ったかを確かめてみましょう。',
  'わかってくれると思っていた相手が違う選択をしたとき、ふたりとも自分の気持ちまで否定されたように感じることがあります。どの出来事が負担で、何を違って受け取ったのかをひとつずつ話すと、すれ違いを見つけやすくなります。',
  '再会して共通の話題で自然に話せても、今大切にしたいことはそれぞれ変わっているかもしれません。ふたりとも相手の今の希望を聞き、以前は話しづらかったことも落ち着いて話せるかを見ていきましょう。',
]

const branchContact: Readonly<Record<string, string>> = {
  同支: '同じ場面で笑ったり、似た点にこだわったりしたときも、会話を始めやすいでしょう。',
  六合: '一緒に過ごす時間が無理なく日常に入ってきたら、次の予定をふたりでつくってみましょう。',
  冲: '反応の違いが気になったら、相手はなぜそう考えたのかを聞いてみると、もう少し話すきっかけになります。',
  半合候補: '一緒に続けたい活動が見つかると、次は何をしようかと話すことが、また会う足がかりになります。',
  拱合候補: '似た未来を思い描けたら、一度一緒に何を試すかを決めると、会話の先に接点ができます。',
}

const reunionChecks: Readonly<Record<string, (other: string) => string>> = {
  栄: () => 'また一緒に楽しみたい気持ちに加え、以前の問題も話せるか',
  親: () => '以前の居心地の良さに加え、今の暮らしの中でも協力できるか',
  友: () => '楽しく話せる親しさと、付き合いを再開したい気持ちの両方があるか',
  衰: () => '気を遣って合わせていた場面でも、今は自分の希望を話せるか',
  安: other => `以前の親しさで距離を決めず、${other}が今望む交流の範囲を尊重できるか`,
  壊: () => '再び強く惹かれたときも、自分の希望や断りを伝えられるか',
  危: other => `以前の印象で決めず、${other}の今の考えを改めて聞けるか`,
  成: () => '一緒に用事を進めたい気持ちと、関係も再開したい気持ちの両方があるか',
  業: other => `${other}の今の生活や考えを、以前知っていたこととは別に聞けるか`,
  胎: () => '将来の話を急がず、今のふたりが無理なく関われる条件を確かめられるか',
}

function sentences(body: string) {
  return body.split('。').filter(Boolean).map(sentence => sentence + '。')
}

function mansionParagraph(relation: Parts['mansionRelation'], chapter: number) {
  if (relation.family === '命') return sameMansion[chapter]
  if (chapter === 0 && relation.family === '安壊') {
    return relation.a_sees_b === '安'
      ? 'あなたが気軽に声をかけることが、交流のきっかけになりそうです。相手はあなたとの交流から刺激を受け、自分のやり方を見直す場合があります。'
      : 'あなたは相手との交流から刺激を受け、自分のやり方を見直す場合があります。相手からの気軽な声かけが、ふたりの交流のきっかけになりそうです。'
  }
  const lines = sentences(relation.bodies[chapter])
  if (chapter === 6) {
    const a = reunionChecks[relation.a_sees_b]('相手')
    const b = reunionChecks[relation.b_sees_a]('あなた')
    // The far-distance example repeats the Ankai boundary check.
    const distanceExample = relation.distance === '遠距離' && relation.family === '安壊' ? '' : lines.at(-1)
    return `あなたは${a}を確かめましょう。相手が再開を望む場合は、${b}が目安です。${distanceExample ?? ''}`
  }

  // The two directional readings are immediately before the distance example.
  const a = lines.at(-3)!
  let b = lines.at(-2)!
  if (chapter === 3 && relation.family === '安壊' && relation.a_sees_b === '壊') {
    b = '相手からの気軽な声かけが、次の接点になりそうです。あなたもまた関わりたいかは、そのときの気持ちで選びましょう。'
  }
  const distanceExample = relation.distance && chapter === 3 ? lines.at(-1) : undefined
  return [a, b, distanceExample].filter(Boolean).join('')
}

function supportParagraph(body: string) {
  const source = sentences(body.split('\n\n')[1]).at(-1) ?? ''
  const [self, partner] = Array.from(source.matchAll(/「([^」]+)」/gu), match => match[1])
  if (!self) return ''
  return partner
    ? `気遣いが届きやすい形も違います。あなたは「${self}」、相手は「${partner}」を大事にしやすいでしょう。`
    : `ふたりとも「${self}」があると安心しやすいでしょう。`
}

export function composeWebCompatibility({ dayPillars, mansionRelation }: Parts) {
  const basis: Basis = {
    dayPillars: {
      self: dayPillars.a,
      partner: dayPillars.b,
      selfSeesPartner: dayPillars.facts.a_to_b_god,
      partnerSeesSelf: dayPillars.facts.b_to_a_god,
      branch: dayPillars.facts.primary_branch,
    },
    sukuyo: {
      family: mansionRelation.family,
      distance: mansionRelation.distance,
      selfSeesPartner: mansionRelation.a_sees_b,
      partnerSeesSelf: mansionRelation.b_sees_a,
    },
  }
  const scenes = webDayScenes[basis.dayPillars.selfSeesPartner]
  const chapters = scenes.map((scene, chapter) => {
    const contact = chapter === 3 ? branchContact[basis.dayPillars.branch] : undefined
    const support = chapter === 4 ? supportParagraph(dayPillars.sections[chapter].body) : undefined
    const sections: ReportSection[] = [
      { heading: '日柱から見る関わり方', body: [scene, contact, support].filter(Boolean).join('\n\n'), evidence: [], termGloss: [] },
      { heading: '宿曜から見る距離感', body: mansionParagraph(mansionRelation, chapter), evidence: [], termGloss: [] },
    ]
    // Combine the two sources when the reunion scene has these distinct roles.
    const shortReading = chapter === 6 && basis.dayPillars.selfSeesPartner === '傷官'
      && basis.sukuyo.family === '安壊' && basis.sukuyo.selfSeesPartner === '壊'
      ? '以前、言葉で傷つけ合ったなら、あなたは今なら希望や断りを穏やかに伝えられるかを確かめましょう。相手がやり直したい場合は、以前の親しさで距離を決めず、あなたが今望む交流の範囲を尊重できるかが目安です。'
      : scene
    return { shortReading, sections, ...(chapter === 6 && { readingNote: reunionNote }) }
  })
  return { basis, chapters }
}

const keyPrefix = COMPATIBILITY_V24_IDENTITY + '|'

export function webCompatibilityCards(cards: ReportCard[]) {
  const readings = new Map<string, {
    original: ReturnType<typeof composeCompatibility>
    edition: ReturnType<typeof composeWebCompatibility>
  } | null>()
  const editedKeys = new Set<string>()
  const revised: WebCompatibilityCard[] = cards.map(card => {
    const match = /^compat-v24-([1-7])$/.exec(card.id)
    if (!match || card.scope !== 'couple' || card.access?.locked) return card
    const key = Array.isArray(card.metadataRefs) && card.metadataRefs.find(ref => typeof ref === 'string' && ref.startsWith(keyPrefix))
    if (!key) return card
    if (!readings.has(key)) {
      const [a, b, relation, extra] = key.slice(keyPrefix.length).split('|')
      let reading = null
      if (extra === undefined) {
        try {
          const parts = compatibilityParts(a, b, relation)
          reading = { original: composeCompatibility(a, b, relation), edition: composeWebCompatibility(parts) }
        } catch (error) {
          if (!(error instanceof RangeError)) throw error
        }
      }
      readings.set(key, reading)
    }
    const reading = readings.get(key)
    if (!reading) return card
    const chapter = Number(match[1]) - 1
    const sections = Array.isArray(card.sections) ? card.sections : []
    const pages = Array.isArray(card.pages) ? card.pages : []
    const bodies = [...sections.map(section => section?.body), ...pages.map(page => page?.text)]
    const originalBody = reading.original.sections[chapter].body
    // An identifier alone is insufficient. Preserve legacy or edited saved text.
    if (!bodies.length || sections.length > 1 || pages.length > 1 || bodies.some(body => body !== originalBody)) return card

    const edition = reading.edition.chapters[chapter]
    editedKeys.add(key)
    return {
      ...card,
      ...edition,
      pages: edition.sections.map(({ heading, body }) => ({ role: 'core', label: heading, text: body })),
    }
  })
  const [key] = editedKeys
  const compatibilityBasis = editedKeys.size === 1 ? readings.get(key)?.edition.basis : undefined
  return { cards: revised, compatibilityBasis }
}

export function webCompatibilityReport(report: StructuredReport) {
  const edition = webCompatibilityCards(report.cards)
  if (edition.cards.every((card, index) => card === report.cards[index])) return report
  const reportText = edition.cards.flatMap(card => card.access?.locked ? [card.title] : [
    card.title, card.summary, card.readingNote, ...(card.sections?.map(section => section.body) ?? card.pages.map(page => page.text)),
  ]).filter(Boolean).join('\n\n')
  return { ...report, ...edition, reportText }
}
