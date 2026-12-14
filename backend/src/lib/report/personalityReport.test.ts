import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { calcAstrology } from '../astrology.js'
import type { ReportInput } from '../deterministicReport.js'
import type { ReportCard, StructuredReport } from '../reportCards.js'
import { readingSnapshot } from '../readingRevision.js'
import { previewRouter } from '../../routes/preview.js'
import { webGuestRouter } from '../../routes/webGuest.js'
import { japanDateParts } from '../japanDate.js'
import { buildSelfReport, resolveSelfReportOptions, selfReportPipelineTag } from './buildSelfReport.js'
import { reportContractViolations } from './contract.js'
import { BIRTH_FIXTURES, buildFixtureReportInput } from './fixtures.js'
import { extractReportMetadata } from './metadata.js'
import { composePersonality } from './personality/composer.js'
import { polishSourceParagraph } from './personality/polishedProse.js'
import { resolveSpouseTimeZone } from './personality/birthContext.js'
import {
  buildPersonalityStructuredReport, personalityCardShapeIsValid, PERSONALITY_CHAPTER_ITEMS,
  PERSONALITY_CARD_IDS, personalityFeatureTitle, PERSONALITY_LAYOUT_VERSION, PERSONALITY_VERSION, PERSONALITY_SPOUSE_VERSION, type PersonalitySection, type PersonalityReport,
} from './personalityReport.js'
import { storedReportFromCalculatedData } from './storedReport.js'
import { birthShichuDetails, getSukuyo } from '../divination/index.js'
import { calcZiwei } from '../ziwei.js'

// These are editorial selectors, not claims that the optional birth fields
// below calculate to the chosen day pillar or mansion.
function selectorInput(shichuDay = '丙午', sukuyo = '亢'): ReportInput {
  return { shichuDay, sukuyo, nayin: '', sanmeiStar: '調舒星', chusatsu: '', lifePathNumber: 1, honmeiName: '' }
}
const chapterIds = PERSONALITY_CARD_IDS
const itemIds = Object.values(PERSONALITY_CHAPTER_ITEMS).flat()
const timingCard: ReportCard = {
  id: 'test-timing', kind: 'timing', scope: 'self', tab: 'timing', title: '時期', summary: '期間の読み',
  tags: ['時期'], period: null, pages: [{ role: 'core', label: '時期', text: '時期の本文。' }],
  evidence: [{ family: 'test', system: 'test', detail: 'fixture' }],
}
function withTiming(report: StructuredReport): StructuredReport { return { ...report, cards: [...report.cards, timingCard] } }

test('採用した真太陽時と比較用の標準時が配偶者・仕事・家庭の章に届く', () => {
  const input = {
    ...selectorInput('壬午', '心'),
    birthDate: '1995-02-20', birthTime: '03:02', birthplace: '名古屋市', gender: 'female',
    sukuyo: '心', ...birthShichuDetails(1995, 2, 20, 3, 2, '名古屋市'),
    ziwei: calcZiwei(1995, 2, 20, 3, 'female', '名古屋市', 2),
  }
  const result = buildPersonalityStructuredReport(input)
  const print = (id: string) => JSON.stringify(result.cards.find(card => card.id === 'personality-' + id))
  assert.match(print('15'), /真太陽時の時柱辛丑・夫妻宮亥、主星は太陽.*標準時の時柱壬寅・夫妻宮戌、主星は武曲/)
  assert.match(print('11'), /真太陽時は官禄宮.*巨門.*標準時は官禄宮.*貪狼/)
  assert.match(print('11'), /約4分16秒遅ければ.*寅の刻/)
  assert.match(print('10'), /子女宮戌に武曲.*子女宮酉に天同/)
})

test('出生図の根拠が恋の入口・仕事・友人の見出しに届く', () => {
  const input = {
    ...selectorInput('壬午', '心'),
    birthDate: '1995-02-20', birthTime: '03:02', birthplace: '名古屋市', gender: 'female',
    ...birthShichuDetails(1995, 2, 20, 3, 2, '名古屋市'),
    astrology: calcAstrology(1995, 2, 20, 3, 2, '名古屋市'),
    ziwei: calcZiwei(1995, 2, 20, 3, 'female', '名古屋市', 2),
  }
  const report = buildPersonalityStructuredReport(input)
  const card = (item: string) => report.cards.find(card => card.id === 'personality-' + item)!
  assert.match(card('04').title, /期待.*自分で決める/)
  assert.match(card('07').title, /価値観.*意見/)
  assert.match(card('08').title, /会話のテンポ/)
  assert.match(card('09').title, /約束を守れるか/)
  assert.equal(card('09').evidence.filter(e => e.detail.includes('月と海王星')).length, 1)
  assert.match(card('11').title, /要望.*仕様/)
  assert.doesNotMatch(card('11').sections![0].body, /自然と関わる仕事|旅行や運輸|受付や広報/u)
  assert.match(card('11').sections![0].body, /サービス設計|業務改善/u)
  assert.doesNotMatch(card('02').sections![0].body, /霊感|予知夢/u)
  assert.doesNotMatch(card('08').sections![0].body, /奔放/u)
  assert.match(card('08').evidence.map(e => e.detail).join(''), /双子座.*水星が水瓶座・第2室/)
  assert.match(card('10').sections![0].body, /父の期待.*母や家族の雰囲気/)
  assert.match(card('14').sections![0].body, /受託、講座、相談、制作.*在庫・固定費・共同資金/s)
  assert.match(card('15').sections![0].body, /仕事を介した紹介/)
  assert.match(card('15').sections![0].body, /人前で説明.*技術、管理/s)
  assert.deepEqual(reportContractViolations(withTiming(report)), [])

  const dateOnly = buildPersonalityStructuredReport({ ...input, birthTime: undefined })
  assert.ok(dateOnly.cards.every(card => card.evidence.every(e =>
    e.system !== '西洋占星術' && e.system !== '紫微斗数' && !e.detail.includes('時柱'))))
})

test('対人軸が同じでも支配星の部屋で恋の入口が変わり、西洋の仕事の根拠が本文に届く', () => {
  const calculate = (hour: number, birthplace: string) => buildPersonalityStructuredReport({
    ...selectorInput(),
    birthDate: '1961-06-22', birthTime: `${hour}:20`, birthplace, gender: 'male',
    sukuyo: getSukuyo(1961, 6, 22),
    ...birthShichuDetails(1961, 6, 22, hour, 20, birthplace),
    astrology: calcAstrology(1961, 6, 22, hour, 20, birthplace),
  })
  const both = [calculate(15, '沖縄県'), calculate(16, '沖縄県')]
  const [a, b] = both.map(report => report.cards.find(card => card.id === 'personality-08')!)
  assert.equal(a.title, b.title)
  assert.match(a.evidence.map(e => e.detail).join(''), /軸が牡牛座.*金星が牡牛座・第7室/u)
  assert.match(b.evidence.map(e => e.detail).join(''), /軸が牡牛座.*金星が牡牛座・第6室/u)
  assert.match(a.sections![0].body.split('\n\n')[0], /一対一で予定や希望/u)
  assert.match(b.sections![0].body.split('\n\n')[0], /同じ用事で何度か顔を合わせる/u)

  const work = both[0].cards.find(card => card.id === 'personality-11')!
  assert.match(work.evidence.map(e => e.detail).join(''), /MC）が獅子座.*太陽.*第8室/u)
  assert.match(work.sections![0].body.split('\n\n')[1], /共同で使う費用や情報/u)

  const unknownPlace = calculate(16, '')
  for (const id of ['personality-08', 'personality-11']) {
    const card = unknownPlace.cards.find(card => card.id === id)!
    assert.ok(card.evidence.some(e => e.family === 'personality-chart-context' && e.system === '四柱推命'))
    assert.ok(card.evidence.every(e => e.system !== '西洋占星術'))
  }
  for (const report of [...both, unknownPlace]) assert.deepEqual(reportContractViolations(withTiming(report)), [])
})

test('日付だけでも月支で読み分け、節入り当日は確定する柱だけを根拠にする', () => {
  function calculate(y: number, m: number, d: number) {
    const input = {
      ...selectorInput(), ...birthShichuDetails(y, m, d), sukuyo: getSukuyo(y, m, d), gender: 'female',
    }
    return { input, report: buildPersonalityStructuredReport(input) }
  }
  const sameSelectors = [calculate(1995, 2, 20), calculate(1985, 12, 9)]
  for (const { input } of sameSelectors) {
    assert.equal(input.shichuDay, '壬午')
    assert.equal(input.sukuyo, '心')
  }
  for (const id of ['personality-01', 'personality-02', 'personality-07', 'personality-08', 'personality-11', 'personality-13']) {
    const [a, b] = sameSelectors.map(({ report }) => report.cards.find(card => card.id === id)!)
    assert.notEqual(a.sections![0].body, b.sections![0].body)
    assert.ok([a, b].every(card => card.evidence.every(e => e.system !== '西洋占星術')))
  }
  const { report: boundary } = calculate(2026, 2, 4)
  const love = boundary.cards.find(card => card.id === 'personality-08')!
  assert.match(love.evidence.filter(e => e.family === 'personality-chart-context').map(e => e.detail).join(''), /日柱/u)
  assert.ok(love.evidence.every(e => !e.detail.includes('月柱')))
  for (const item of ['01', '02', '03', '04', '05', '06', '07', '10', '11', '12', '13', '14']) {
    const card = boundary.cards.find(card => card.id === `personality-${item}`)!
    const chartEvidence = card.evidence.filter(e => e.family === 'personality-chart-context')
    assert.ok(chartEvidence.length > 0 && chartEvidence.every(e => /日柱|日支/u.test(e.detail) && !e.detail.includes('月柱')), card.id)
  }
  assert.deepEqual(reportContractViolations(withTiming(boundary)), [])
  const { report: noTime } = calculate(1961, 6, 22)
  const relationship = noTime.cards.find(card => card.id === 'personality-09')!
  assert.match(relationship.title, /二人で気負わず続けられる予定/u)
  assert.ok(relationship.evidence.some(e => e.family === 'personality-chart-context' && e.detail.includes('日柱丙戌')))
  assert.ok(!relationship.sections![0].body.includes('重く受け取られます'))
})

test('確定した命式からの読みを優先し、別々の未統合文を重ねない', () => {
  const inputs = [
    { year: 1988, month: 10, day: 17, hour: 10, minute: 44, birthplace: '大阪府' },
    { year: 1997, month: 8, day: 13, hour: 23, minute: 45, birthplace: '北海道' },
  ]
  for (const { year, month, day, hour, minute, birthplace } of inputs) {
    const report = buildPersonalityStructuredReport({
      ...selectorInput(), ...birthShichuDetails(year, month, day, hour, minute, birthplace),
      birthDate: new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10),
      birthTime: `${hour}:${minute}`, birthplace, sukuyo: getSukuyo(year, month, day),
      astrology: calcAstrology(year, month, day, hour, minute, birthplace),
    })
    for (const id of ['personality-02', 'personality-13']) {
      const card = report.cards.find(card => card.id === id)!
      const section = card.sections![0] as PersonalitySection
      assert.equal(section.personality.headline.method, 'confirmed-chart-sentence-v1')
      assert.ok(section.personality.paragraphs.every(p => p.reviewStatus !== 'legacy_unreviewed'))
      assert.doesNotMatch(section.body, /組織勤務より自分の事業|自由業より堅実な勤め|窓口・旅行・自営|決断が速く、自信/u)
    }
    assert.ok(report.personality.audit.some(item => item.reasons.includes('display_uses_confirmed_chart_and_reviewed_synthesis')))
    assert.deepEqual(reportContractViolations(withTiming(report)), [])
  }
})

test('同じ日でも水星の部屋が変わると考え方と友人の場面が変わる', () => {
  const calculate = (hour: number) => buildPersonalityStructuredReport({
    ...selectorInput(), birthDate: '1961-06-22', birthTime: `${hour}:20`, birthplace: '沖縄県', gender: 'male',
    ...birthShichuDetails(1961, 6, 22, hour, 20, '沖縄県'), sukuyo: getSukuyo(1961, 6, 22),
    astrology: calcAstrology(1961, 6, 22, hour, 20, '沖縄県'),
  })
  const [early, late] = [calculate(15), calculate(16)]
  const card = (report: PersonalityReport, item: string) => report.cards.find(c => c.id === `personality-${item}`)!
  for (const [item, sceneEarly, sceneLate] of [
    ['02', /異なる経験や考え方/u, /共同で使う費用や情報/u],
    ['07', /違う環境で得た経験/u, /共同で任されたこと/u],
  ] as const) {
    const [first, second] = [card(early, item), card(late, item)]
    assert.match(first.title, sceneEarly)
    assert.match(second.title, sceneLate)
    assert.ok(first.evidence.some(e => e.detail.includes('水星') && e.detail.includes('第9室')))
    assert.ok(second.evidence.some(e => e.detail.includes('水星') && e.detail.includes('第8室')))
  }
  for (const [item, placement] of [
    ['03', '第3室'], ['04', '月が天秤座'], ['05', '月が天秤座'], ['06', 'アセンダントは蠍座'],
    ['10', '第4室'], ['12', '月干'], ['13', '第6室'], ['14', '日支'],
  ]) {
    assert.ok(card(early, item).evidence.some(e => e.family === 'personality-chart-context' && e.detail.includes(placement)), item)
  }
  for (const report of [early, late]) assert.deepEqual(reportContractViolations(withTiming(report)), [])
})

test('the same natal day and mansion keep the editorial base and vary the timed chart context', () => {
  const forTime = (hour: number, minute: number) => buildPersonalityStructuredReport({
    ...selectorInput('壬午', '心'),
    birthDate: '1995-02-20', birthTime: `0${hour}:${String(minute).padStart(2, '0')}`,
    gender: 'female', birthplace: '名古屋市',
    fourPillars: birthShichuDetails(1995, 2, 20, hour, minute).fourPillars,
    ziwei: calcZiwei(1995, 2, 20, hour, 'female', '名古屋市'),
  })
  const early = forTime(2, 55), normal = forTime(3, 2)
  const section = (report: PersonalityReport, id: string) =>
    report.cards.find(card => card.id === id)!.sections![0] as PersonalitySection
  const paragraphs = (value: PersonalitySection, supplemental: boolean) =>
    value.body.split('\n\n').filter((_, i) => (value.personality.paragraphs[i].kind === 'birth_chart_context') === supplemental)
  for (const id of ['personality-09', 'personality-11', 'personality-15']) {
    assert.deepEqual(paragraphs(section(early, id), false), paragraphs(section(normal, id), false))
  }
  assert.match(paragraphs(section(normal, 'personality-11'), true).join(''), /要望.*仕様/)
  assert.equal(paragraphs(section(normal, 'personality-11'), true).length, 2)
  assert.equal(paragraphs(section(early, 'personality-11'), true).length, 1)
  assert.match(paragraphs(section(normal, 'personality-09'), true).join(''), /家事・お金・ひとりの時間/)
  assert.ok(section(early, 'personality-15').evidence.some(e => e.detail.includes('夫妻宮亥') && e.detail.includes('太陽')))
  assert.ok(section(normal, 'personality-15').evidence.some(e => e.detail.includes('夫妻宮戌') && e.detail.includes('武曲')))
  assert.deepEqual(reportContractViolations(withTiming(normal)), [])
})

test('personality is explicitly selected and asset/layout versions separate its pipeline identity', () => {
  assert.equal(resolveSelfReportOptions({}).narrativeEngine, 'blocks')
  assert.equal(resolveSelfReportOptions({ NARRATIVE_ENGINE: 'invalid' }).narrativeEngine, 'blocks')
  const options = resolveSelfReportOptions({ NARRATIVE_ENGINE: ' personality ' })
  assert.equal(options.narrativeEngine, 'personality')
  const tag = selfReportPipelineTag(options)
  assert.ok(tag.includes(PERSONALITY_VERSION))
  assert.ok(tag.includes(PERSONALITY_LAYOUT_VERSION))
  assert.ok(tag.includes(PERSONALITY_SPOUSE_VERSION))
  assert.notEqual(tag, selfReportPipelineTag(resolveSelfReportOptions({})))
})

test('the three reviewed selectors retain every source and 15 cards, with traceable wording edits', () => {
  for (const [dayPillar, mansion] of [['丙午', '亢宿'], ['壬午', '心宿'], ['丙申', '箕宿']]) {
    const input = selectorInput(dayPillar, mansion.replace(/宿$/, ''))
    const report = buildPersonalityStructuredReport(input)
    const composition = composePersonality({ dayPillar, mansion, genderSupplement: null })
    assert.deepEqual(report.cards.map(card => card.id), chapterIds)
    assert.deepEqual(report.cards.flatMap(card => (card.sections as PersonalitySection[]).map(s => s.personality.itemId)), itemIds)
    assert.deepEqual(buildPersonalityStructuredReport({ ...input, sukuyo: mansion }), report)
    assert.equal(report.personality.genderSupplement, null)
    assert.equal(report.personality.spouseCalculationConnected, true)
    assert.equal(report.personality.spouseCalculation.status, 'pending')
    assert.ok(report.generatorVersion?.includes(PERSONALITY_VERSION))
    for (const [chapterIndex, card] of report.cards.entries()) {
      assert.equal(card.tab, 'essence')
      assert.equal(card.scope, 'self')
      assert.equal(card.generator, 'deterministic')
      assert.ok(personalityCardShapeIsValid(card))
      for (const [index, section] of (card.sections as PersonalitySection[]).entries()) {
        const original = composition.chapters.flatMap(chapter => chapter.sections)[chapterIndex]
        const displayed = original.paragraphs.map(polishSourceParagraph)
        assert.equal(section.body, displayed.map(p => p.text).join('\n\n'))
        assert.equal(card.pages[index].text, section.body)
        assert.deepEqual(section.personality.paragraphs.map(p => p.refs), original.paragraphs.map(p => p.refs))
        for (const [i, paragraph] of section.personality.paragraphs.entries()) {
          const source = original.paragraphs[i]
          if (displayed[i] === source) assert.deepEqual(paragraph.derivedFrom, source.derivedFrom)
          else {
            assert.equal(paragraph.reviewStatus, 'composition_revised')
            assert.ok(paragraph.derivedFrom?.includes(source.id))
          }
        }
        assert.ok(report.reportText.includes(section.body))
        assert.equal(card.tags[0], original.title)
        assert.notEqual(card.title, original.title)
        const premise = displayed.find(p => p.kind === 'astrological_interpretation') ?? displayed[0]
        assert.equal(card.title, personalityFeatureTitle(premise.text))
        assert.equal(section.personality.headline.paragraphId, premise.id)
        assert.deepEqual(section.personality.headline.refs, premise.refs)
        assert.ok(card.evidence.every(e => !/^(DP|SY|SB)\d/.test(e.detail)))
        if (section.personality.status === 'ready') {
          assert.equal(section.personality.reviewStatus, displayed.some((paragraph, i) => paragraph !== original.paragraphs[i])
            ? 'composition_revised' : 'representative_reviewed')
        }
      }
    }
    assert.deepEqual(reportContractViolations(withTiming(report)), [])
  }
})

test('card titles retain qualifiers and quoted sentences, and mismatched title or source trace fails validation', () => {
  assert.equal(personalityFeatureTitle('あなたは、頼まれた時には「今すぐ決めない。」と伝えてから考えます。続きです。'),
    '頼まれた時には「今すぐ決めない。」と伝えてから考えます')
  assert.equal(personalityFeatureTitle('大切な相手に限って、時間をかけることがあります。'), '大切な相手に限って、時間をかけることがあります')
  const original = buildPersonalityStructuredReport(selectorInput()).cards[0]
  for (const change of ['title', 'trace', 'category'] as const) {
    const card = structuredClone(original)
    if (change === 'title') card.title = '会議で誰も手を挙げないと、内容を確かめず引き受ける'
    if (change === 'trace') (card.sections![0] as PersonalitySection).personality.headline.refs = ['unrelated-source']
    if (change === 'category') card.tags = ['違う項目']
    assert.equal(personalityCardShapeIsValid(card), false)
  }
  const pending = buildPersonalityStructuredReport(selectorInput()).cards.find(c => c.id === 'personality-15')!
  assert.equal(pending.evidence.length, 0)
  assert.ok(personalityCardShapeIsValid(pending))
  const fake = structuredClone(pending)
  ;(fake.sections![0] as PersonalitySection).personality.status = 'ready'
  assert.ok(reportContractViolations({ version: 3, cards: [fake, timingCard], reportText: '' }).some(v => v.code === 'EMPTY_EVIDENCE'))
})

test('birth-chart gender and either sanmei star cannot silently select prose or spouse material', () => {
  const input = { ...selectorInput(), birthDate: '2000-01-01', birthTime: '12:00', gender: 'female' }
  const first = buildPersonalityStructuredReport(input)
  const second = buildPersonalityStructuredReport({ ...input, gender: 'male', sanmeiStar: '司禄星',
    sanmeiChart: { bodyChart: { west: { label: '西', star: '禄存星' } }, subordinateStars: {} } })
  assert.deepEqual(second, first)
  const spouse = first.cards.flatMap(card => card.sections as PersonalitySection[]).find(s => s.personality.itemId === '15_配偶者の人物像')!
  assert.equal(spouse.personality.status, 'pending')
  assert.deepEqual(spouse.personality.paragraphs[0].refs, [])
  assert.match(spouse.body, /出生地の標準時を確認できない/)
  assert.doesNotMatch(spouse.body, /出生情報が未指定/)
  const missing = buildPersonalityStructuredReport(selectorInput()).cards.flatMap(card => card.sections as PersonalitySection[])
    .find(s => s.personality.itemId === '15_配偶者の人物像')!
  assert.match(missing.body, /出生情報が未指定/)
  const fallback = buildPersonalityStructuredReport(selectorInput('乙丑', '氐'))
  assert.ok(fallback.cards.flatMap(card => card.sections as PersonalitySection[]).some(s => s.personality.reviewStatus === 'legacy_unreviewed'))
})

test('bounded material review survives app serialization without promoting composed readings', () => {
  for (const day of ['甲子', '丁卯']) for (const mansion of ['角', '房']) {
    const report = buildPersonalityStructuredReport(selectorInput(day, mansion))
    const composition = composePersonality({ dayPillar: day, mansion, genderSupplement: null })
    const sections = report.cards.flatMap(card => card.sections as PersonalitySection[])
    const sourceSections = composition.chapters.flatMap(chapter => chapter.sections)
    assert.equal(sections.length, 15)
    for (const [index, section] of sections.entries()) {
      assert.equal(section.body, sourceSections[index].paragraphs.map(p => p.text).join('\n\n'))
      if (section.personality.status === 'pending') {
        assert.equal(section.personality.itemId, '15_配偶者の人物像')
        assert.equal(section.personality.paragraphs[0].reviewId, undefined)
        continue
      }
      const revised = day === '丁卯' && (['05_消耗と回復', '09_関係の築き方'].includes(section.personality.itemId)
        || (mansion === '角' && section.personality.itemId === '02_考え方のくせ'))
      assert.equal(section.personality.reviewStatus, revised ? 'composition_revised' : 'material_reviewed')
      for (const [paragraphIndex, paragraph] of section.personality.paragraphs.entries()) {
        assert.equal(paragraph.reviewStatus, revised ? 'composition_revised' : 'material_reviewed')
        assert.match(paragraph.reviewId!, revised ? /^composition-polish-20260924$/ : /^personal-material-20260924:(day|mansion)$/)
        assert.equal(paragraph.reviewId, sourceSections[index].paragraphs[paragraphIndex].reviewId)
      }
    }
    assert.deepEqual(reportContractViolations(withTiming(report)), [])
    const saved = readingSnapshot({ birthData: {}, calculatedData: {}, reportText: report.reportText, structuredReport: report })
    assert.deepEqual(storedReportFromCalculatedData(JSON.parse(JSON.stringify(saved.calculatedData))), report)
  }
})

test('birthplace resolution accepts app selections and refuses unknown or contradictory free text', () => {
  for (const birthplace of ['東京都', '愛知県名古屋市', ' 名古屋 ', '北海道札幌市', '東京都新宿区']) {
    assert.equal(resolveSpouseTimeZone({ birthplace }), 'Asia/Tokyo', birthplace)
  }
  for (const birthplace of ['', '不明', 'Paris', 'ロンドン', '東京都ではない', '東京都新宿区ではない', '東京都, Paris', '東京都付近']) {
    assert.equal(resolveSpouseTimeZone({ birthplace }), undefined, birthplace)
  }
  assert.equal(resolveSpouseTimeZone({ birthplace: '東京都', birthTimeZone: 'Europe/London' }), 'Europe/London')
  assert.equal(resolveSpouseTimeZone({ birthplace: '東京都', birthTimeZone: '' }), '')
})

test('the adopted spouse calculation selects source material and survives stored-report serialization', () => {
  const input = { ...selectorInput('庚辰', '角'), birthDate: '2026-01-06', birthTime: '00:00', birthplace: '東京都', gender: 'female' }
  const report = buildPersonalityStructuredReport(input)
  const spouse = report.cards.flatMap(c => c.sections as PersonalitySection[]).find(s => s.personality.itemId.startsWith('15_'))!
  assert.equal(spouse.personality.status, 'ready')
  assert.equal(spouse.personality.reviewStatus, 'material_revised')
  assert.match(spouse.body, /星の読みからは、誠実で家庭を大切にし/)
  assert.match(spouse.body, /生まれた日の十二支からは、おおらかで存在感/)
  assert.doesNotMatch(spouse.body, /配偶者になります|必ず結婚/)
  assert.deepEqual(report.personality.spouseCalculation, { status: 'ready', methodVersion: PERSONALITY_SPOUSE_VERSION, star: '正財', branch: '辰' })
  assert.deepEqual(buildPersonalityStructuredReport({ ...input, gender: 'male', sanmeiStar: '石門星' }), report)
  assert.deepEqual(reportContractViolations(withTiming(report)), [])
  assert.ok(!JSON.stringify(report).includes(input.birthDate))
  const saved = readingSnapshot({ birthData: {}, calculatedData: {}, reportText: report.reportText, structuredReport: report })
  assert.deepEqual(storedReportFromCalculatedData(JSON.parse(JSON.stringify(saved.calculatedData))), report)
})

test('missing, unsupported, inconsistent and boundary inputs hold only the spouse item', () => {
  const base = { ...selectorInput('庚辰', '角'), birthDate: '2026-01-06', birthTime: '00:00', birthplace: '東京都' }
  const cases: Array<[Partial<ReportInput>, string, RegExp]> = [
    [{ birthTime: '' }, 'missing_birth_time', /出生時刻が未入力/],
    [{ birthplace: 'ロンドン' }, 'missing_time_zone', /出生地の標準時を確認できない/],
    [{ birthTimeZone: 'Europe/London' }, 'unsupported_time_zone', /標準時にはまだ対応/],
    [{ birthDate: '1949-07-01' }, 'unsupported_birth_date', /確認済みの年代/],
    [{ birthDate: '2026-02-30' }, 'invalid_birth_date', /形式を確認できない/],
    [{ birthTime: '24:00' }, 'invalid_birth_time', /形式を確認できない/],
    [{ birthDate: '2026-01-07' }, 'day_pillar_mismatch', /命式と出生情報/],
    [{ birthDate: '2026-02-04', birthTime: '05:01', shichuDay: '己酉' }, 'boundary_uncertain', /境界に近い/],
    [{ birthDate: '2026-01-05', birthTime: '12:00', shichuDay: '己卯' }, 'unresolved_table_convention', /計算方式の根拠を確認中/],
  ]
  for (const [patch, reason, body] of cases) {
    const input = { ...base, ...patch }
    const result = buildPersonalityStructuredReport(input)
    const sections = result.cards.flatMap(c => c.sections as PersonalitySection[])
    const spouse = sections.find(s => s.personality.itemId.startsWith('15_'))!
    assert.equal(result.personality.spouseCalculation.reason, reason)
    assert.equal(spouse.personality.status, 'pending')
    assert.deepEqual(spouse.sourceClaimIds, [])
    assert.match(spouse.body, body)
    const withoutBirth = buildPersonalityStructuredReport(selectorInput(input.shichuDay, input.sukuyo))
    assert.deepEqual(sections.filter(s => !s.personality.itemId.startsWith('15_')),
      withoutBirth.cards.flatMap(c => c.sections as PersonalitySection[]).filter(s => !s.personality.itemId.startsWith('15_')))
    assert.ok(result.cards.every(personalityCardShapeIsValid))
  }
})

test('approved spouse wording is unchanged; its explained term cannot authorize modified prose', () => {
  const report = withTiming(buildPersonalityStructuredReport({ ...selectorInput('壬午', '心'),
    birthDate: '2026-01-08', birthTime: '12:00', birthplace: '東京都' }))
  const section = report.cards.flatMap(c => c.sections ?? []).find(s => s.heading === '配偶者の人物像')!
  const original = composePersonality({ dayPillar: '壬午', mansion: '心宿', spouse: { star: '正官', branch: '午' } })
    .chapters.flatMap(c => c.sections).find(s => s.id.startsWith('15_'))!
  assert.equal(section.body, original.paragraphs.map(p => p.text).join('\n\n'))
  assert.match(section.body, /日支/)
  assert.deepEqual(section.termGloss.map(t => t.term), ['日支'])
  assert.deepEqual(reportContractViolations(report), [])
  section.body = section.body.replace('日支の午からは', '日支の午からは必ず')
  assert.ok(reportContractViolations(report).some(v => v.code === 'JARGON_IN_BODY'))
})

test('long-form allowance requires its own layout, exact item order and matching pages; old length limits remain', () => {
  const report = withTiming(buildPersonalityStructuredReport(selectorInput()))
  assert.ok(report.cards[0].sections![0].body.length > 220)
  assert.deepEqual(reportContractViolations(report), [])
  const legacy = structuredClone(report)
  legacy.cards[0].metadataRefs = legacy.cards[0].metadataRefs!.filter(ref => ref !== PERSONALITY_LAYOUT_VERSION)
  assert.ok(reportContractViolations(legacy).some(v => v.code === 'SECTION_LENGTH' && v.path.startsWith('personality-01')))
  const wrongOrder = structuredClone(report)
  wrongOrder.cards = [wrongOrder.cards[1], wrongOrder.cards[0], ...wrongOrder.cards.slice(2)]
  assert.ok(reportContractViolations(wrongOrder).some(v => v.code === 'SCHEMA' && v.path === 'report'))
  const missingTrace = structuredClone(report)
  delete (missingTrace.cards[0].sections![0] as Partial<PersonalitySection>).personality
  assert.ok(reportContractViolations(missingTrace).some(v => v.code === 'SCHEMA'))
  const differentPage = structuredClone(report)
  differentPage.cards[0].pages[0].text += '異なる本文。'
  assert.ok(reportContractViolations(differentPage).some(v => v.code === 'SCHEMA'))
  const overLimit = structuredClone(report)
  overLimit.cards[0].sections![0].body = 'あ'.repeat(4001)
  overLimit.cards[0].pages[0].text = overLimit.cards[0].sections![0].body
  assert.ok(reportContractViolations(overLimit).some(v => v.code === 'SECTION_LENGTH'))
})

test('a source-gated pending personality item is valid; empty evidence cannot pose as ready prose', () => {
  const card = structuredClone(buildPersonalityStructuredReport(selectorInput()).cards[0])
  const section = card.sections![0] as PersonalitySection
  section.body = 'この項目の文章は、根拠と適用範囲を確認中です。'
  section.evidence = []; section.sourceClaimIds = []
  section.personality.status = 'pending'; section.personality.reviewStatus = 'pending'
  section.personality.paragraphs = [{ id: 'pending:test', refs: [], kind: 'pending_input', reviewStatus: 'pending' }]
  card.pages[0].text = section.body
  card.title = personalityFeatureTitle(section.body)
  section.personality.headline = { paragraphId: 'pending:test', refs: [], method: 'first-interpretation-sentence-v1' }
  assert.ok(personalityCardShapeIsValid(card))
  section.personality.status = 'ready'
  assert.equal(personalityCardShapeIsValid(card), false)
  section.personality.status = 'pending'
  section.personality.paragraphs[0].kind = 'astrological_interpretation'
  assert.equal(personalityCardShapeIsValid(card), false)
})

test('self report swaps only personality chapters, preserves timing and round-trips the complete stored snapshot', () => {
  const input = buildFixtureReportInput(BIRTH_FIXTURES[0])
  const metadata = extractReportMetadata(input)
  const old = buildSelfReport(input, metadata)
  const next = buildSelfReport(input, metadata, { factPipeline: 'v2', narrativeEngine: 'personality' })
  assert.equal(old.report.cards.filter(card => card.kind === 'essence').length, 8)
  assert.deepEqual(next.report.cards.filter(card => card.kind === 'essence').map(card => card.id), chapterIds)
  assert.deepEqual(next.report.cards.filter(card => card.kind === 'timing'), old.report.cards.filter(card => card.kind === 'timing'))
  assert.deepEqual(reportContractViolations(next.report, input), [])
  assert.ok(next.report.generatorVersion?.includes(next.pipelineTag))
  assert.ok(next.report.reportText.length < 60000)
  const serialized = JSON.parse(JSON.stringify(next.report)) as StructuredReport
  const saved = readingSnapshot({ birthData: { birthDate: input.birthDate }, calculatedData: { shichuDay: input.shichuDay },
    reportText: serialized.reportText, structuredReport: serialized })
  assert.deepEqual(storedReportFromCalculatedData(saved.calculatedData), next.report)
  assert.equal(saved.declaredVersions?.generatorVersion, next.report.generatorVersion)
  assert.throws(() => readingSnapshot({ birthData: {}, calculatedData: {}, reportText: serialized.reportText + '改変', structuredReport: serialized }), /REPORT_TEXT_MISMATCH/)
})

class ResponseStub extends EventEmitter {
  destroyed = false; writableEnded = false; headersSent = false; statusCode = 200; text = ''; body: unknown
  status(code: number) { this.statusCode = code; return this }
  json(value: unknown) { this.body = value; return this }
  setHeader() {}
  flushHeaders() { this.headersSent = true }
  write(text: string) { this.text += text; return true }
  end(text = '') { this.text += text; this.writableEnded = true }
}

test('公開Webのゲスト鑑定で本人の読みと将来10年の年表が同じ出生データから出る', async () => {
  const names = ['NARRATIVE_ENGINE', 'ANNUAL_READING_ENGINE'] as const
  const previous = names.map(name => process.env[name])
  process.env.NARRATIVE_ENGINE = 'personality'
  process.env.ANNUAL_READING_ENGINE = 'timeline3'
  try {
    const handler = webGuestRouter.stack.find(layer => layer.route?.path === '/self')!.route!.stack.at(-1)!.handle
    const response = new ResponseStub()
    await handler({
      header: () => undefined, headers: {}, query: {},
      body: { birthDate: '1995-02-20', birthTime: '03:02', birthplace: '名古屋市', gender: 'female' },
    } as any, response as any, () => assert.fail('Unexpected next handler'))
    assert.equal(response.statusCode, 200)
    const { cards, timingCards, decades } = response.body as {
      cards: ReportCard[]; timingCards: ReportCard[]; decades: Array<{ pillar: string; startDate: string; endDate: string; body: string }>
    }
    assert.match(cards.find(c => c.id === 'personality-11')!.title, /要望.*仕様/u)
    assert.match(cards.find(c => c.id === 'personality-08')!.title, /会話のテンポ/u)
    assert.ok(cards.find(c => c.id === 'personality-15')!.evidence.some(e => e.detail.includes('辛丑') && e.detail.includes('壬寅')))
    const year = japanDateParts().year
    assert.equal(timingCards.at(-1)?.id, `turning-year-${year + 10}`)
    assert.ok(timingCards.some(c => c.id === 'turning-year-1999' && c.title.includes('家族')))
    assert.equal(new Set(timingCards.map(c => c.id)).size, timingCards.length)
    assert.ok(decades.every(d => Number(d.endDate.slice(0, 4)) > year + 10))
    assert.deepEqual(decades.map(d => d.pillar), ['壬午', '癸未', '甲申', '乙酉', '丙戌', '丁亥', '戊子'])
    assert.equal(decades[0].startDate, '2029-11-26')
    assert.match(decades.find(d => d.pillar === '戊子')!.body, /判断.*負担/u)
  } finally {
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name]
      else process.env[name] = previous[index]
    })
  }
})

test('generate route keeps 15 item cards in order with a work concern and AI enabled, without an external call', async () => {
  const names = ['NARRATIVE_ENGINE', 'FACT_PIPELINE', 'AI_REPORT_ENABLED', 'DETERMINISTIC_SCOPE'] as const
  const saved = names.map(name => process.env[name]), oldFetch = globalThis.fetch
  process.env.NARRATIVE_ENGINE = 'personality'; process.env.FACT_PIPELINE = 'v2'; process.env.AI_REPORT_ENABLED = 'true'
  delete process.env.DETERMINISTIC_SCOPE
  let fetchCalls = 0
  globalThis.fetch = async () => { fetchCalls++; throw new Error('Unexpected external request') }
  try {
    const handler = (previewRouter as any).stack.find((entry: any) => entry.route?.path === '/generate').route.stack.at(-1).handle
    const response = new ResponseStub()
    await handler({ header: () => '22222222-2222-4222-8222-222222222222', query: { format: 'sse' },
      body: { birthDate: '2000-01-01', birthTime: '12:00', birthplace: '東京都', gender: 'female', currentConcern: 'work' }, headers: {} }, response)
    assert.equal(response.statusCode, 200)
    const complete = response.text.split('\n').filter(line => line.startsWith('data: {')).map(line => JSON.parse(line.slice(6)))
      .find(event => event.type === 'complete')
    assert.ok(complete, response.text)
    const report = complete.report as StructuredReport
    const spouse = report.cards.flatMap(c => c.sections ?? []).find(s => s.heading === '配偶者の人物像') as PersonalitySection
    assert.equal(spouse.personality.status, 'ready')
    assert.deepEqual((report as PersonalityReport).personality.spouseCalculation, {
      status: 'ready', methodVersion: PERSONALITY_SPOUSE_VERSION, star: '印綬', branch: '午',
    })
    assert.deepEqual(report.cards.filter(card => card.kind === 'essence').map(card => card.id), chapterIds)
    assert.equal(fetchCalls, 0)
    assert.equal(report.generator, 'deterministic')
    assert.equal(report.aiCardCount, 0)
    assert.ok(report.generatorVersion?.includes(PERSONALITY_VERSION))
    assert.ok(report.chartSections && report.chartSections.length >= 5)
    assert.match(response.text, /15項目の特徴と詳しい説明/)
    assert.doesNotMatch(response.text, /重複しない8つ/)
    assert.match(response.text, /\[DONE\]/)
  } finally {
    globalThis.fetch = oldFetch
    names.forEach((name, index) => { if (saved[index] === undefined) delete process.env[name]; else process.env[name] = saved[index] })
  }
})
