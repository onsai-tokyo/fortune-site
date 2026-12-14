import type { ReportInput } from '../../deterministicReport.js'
import type { ReportCardEvidence } from '../../reportCards.js'
import { clockLabel } from '../../divination/conventionTiming.js'
import { tenGod } from '../../divination/bazi.js'
import { longitudeDelta } from '../../westernSky.js'
import { nearbySolarHourBoundary } from '../../birthClocks.js'
import { personalReadingsFromChart } from './personalReadings.js'
import {
  planetPosition as position, relationshipFromDay, romanticEntryFromAxis, romanticEntryFromPillars,
  workFromDay, workFromMidheaven, workFromMonth, type TopicReading,
} from './topicReadings.js'

export const PERSONALITY_CHART_CONTEXT_VERSION = 'personality-chart-context-v7'

type ChartParagraph = { id: string; text: string; evidence: ReportCardEvidence[]; refs: string[]; lead?: true; beforeSource?: true }

function paragraph(id: string, text: string, detail: string, system = '四柱推命', lead = false): ChartParagraph {
  return { id, text, evidence: [{ family: 'personality-chart-context', system, detail }], refs: [`${system}:${detail}`], ...(lead && { lead: true }) }
}

function topicParagraph(reading: TopicReading, lead = false) {
  return paragraph(reading.id, reading.text, reading.detail, reading.system, lead)
}

function leadReading(reading: TopicReading | undefined) {
  return reading ? [topicParagraph(reading, true)] : []
}

const spouseRoleExamples: Readonly<Record<string, string>> = {
  紫微: '複数の人の希望を聞き、全体を進める順番を決める場面に注目すると伝わりやすい持ち味です。',
  天機: '状況が変わったとき、すぐ選べる案をいくつか考え直す場面に注目すると伝わりやすい持ち味です。',
  太陽: '人前で説明する、教える、代表を担う仕事などに表れる持ち味です。',
  武曲: '技術、管理、数字や予算を扱う役割などに表れる持ち味です。',
  天同: '二人で過ごす時間を、無理のない使い方にする相談から見えやすい持ち味です。',
  廉貞: '何をそれぞれで決めるか、どこまで共同で引き受けるかを話す場面に表れやすい持ち味です。',
  天府: '共同で使う物や時間を、長く使えるように整える場面に表れやすい持ち味です。',
  太陰: '日ごろの小さな変化があったとき、過ごしやすい条件を考える場面に表れやすい持ち味です。',
  貪狼: '一緒に楽しめる予定や人との接点を増やすときに、好みが見えやすい持ち味です。',
  巨門: '疑問が残ったとき、事情や理由を言葉にして確認する場面に表れやすい持ち味です。',
  天相: '都合や負担が違うとき、どちらも納得できる分担を探す場面に表れやすい持ち味です。',
  天梁: '困ったときに、どんな支え方なら続けられるかを話す場面に表れやすい持ち味です。',
  七殺: '予定が変わったとき、いま必要なことを絞って決める場面に表れやすい持ち味です。',
  破軍: '暮らしのやり方が合わなくなったとき、残すことと組み直すことを相談する場面に表れやすい持ち味です。',
}

function spouseRoleExample(stars: readonly { name: string }[]) {
  const role = stars.find(star => Object.hasOwn(spouseRoleExamples, star.name))
  return role ? spouseRoleExamples[role.name] : ''
}

const careerRoles: Readonly<Record<string, string>> = {
  紫微: '関係者の意見を聞き、進む順番や全体の方針を決める',
  天機: '状況を調べ、やり方や手順を組み立て直す',
  太陽: '人前で説明し、成果や仕事の意義を伝える',
  武曲: '技術や数字を扱い、決めたことを着実に進める',
  天同: '一緒に働く人が、無理なく続けられる環境をつくる',
  廉貞: '担当や責任の境目を確認し、合意できる条件を探る',
  天府: '人手や予算を把握し、長く使える仕組みを整える',
  太陰: '細かな変化や困り事に気づき、仕事のしやすさを整える',
  貪狼: '協力先と交渉し、企画や事業を外に広げる',
  巨門: '資料を調べて論点を整理し、説明や設計に落とし込む',
  天相: '立場の違う人をつなぎ、納得できる進め方を決める',
  天梁: '経験を伝え、迷ったときの判断の手がかりをつくる',
  七殺: '変化の中で急ぐ課題を絞り、判断を引き受ける',
  破軍: '現場で試しながら、うまくいかない仕組みを組み直す',
}

function westernPatterns(input: ReportInput) {
  const chart = input.birthTime && input.astrology?.available ? input.astrology.western : undefined
  const planet = (name: string) => chart?.planets.find(body => body.name === name)
  const aspect = (a: string, b: string, angles: readonly number[], limit = 3) => {
    const first = planet(a), second = planet(b)
    if (!first || !second) return
    const separation = Math.abs(longitudeDelta(first.longitude, second.longitude))
    const angle = angles.find(target => Math.abs(target - separation) <= limit)
    if (angle !== undefined) return `${a}と${b}が${angle}度（差${Math.abs(separation - angle).toFixed(2)}度）`
  }
  return { chart, planet, aspect }
}

export function chartContext(input: ReportInput): Partial<Record<string, ChartParagraph[]>> {
  const day = input.fourPillars?.find(pillar => pillar.label === '日柱')
  if (!day || day.kanshi !== input.shichuDay) return {}
  const month = input.fourPillars?.find(pillar => pillar.label === '月柱')
  const hour = input.birthTime ? input.fourPillars?.find(pillar => pillar.label === '時柱') : undefined
  const clocks = input.birthTime ? input.birthClocks : undefined
  const primaryHour = clocks?.primaryHourPillar ?? hour?.kanshi
  const { chart, planet, aspect } = westernPatterns(input)
  const personal = personalReadingsFromChart(day, month, chart)
  const mercury = planet('水星'), moon = planet('月'), pluto = planet('冥王星'), saturn = planet('土星')
  const moonNeptune = aspect('月', '海王星', [90, 180])
  const sunPluto = aspect('太陽', '冥王星', [90, 180])
  const venusSaturn = aspect('金星', '土星', [60, 120], 5)
  const western = '西洋占星術'
  const work: ChartParagraph[] = [], love: ChartParagraph[] = [], spouse: ChartParagraph[] = [], family: ChartParagraph[] = []
  const feelings: ChartParagraph[] = [], publicSelf: ChartParagraph[] = [], friends: ChartParagraph[] = [], firstLove: ChartParagraph[] = []
  const enterprise: ChartParagraph[] = []

  if (moonNeptune && sunPluto) feelings.push(paragraph('feelings-expectations',
    '相手の期待を細かく拾いながら、自分で決める範囲も守りたい人です。場に合わせて先に引き受けたことは、あとから条件を詰め直したくなることがあります。',
    `${moonNeptune}。${sunPluto}。`, western, true))
  if (moon?.house === 10 && moon.sign === '天秤座' && chart?.ascendant?.sign === '射手座') {
    publicSelf.push(paragraph('public-coordination',
      '人前では、違う意見を整理し、必要なことを率直に伝えやすい人です。仕事や共同の場では、誰が何を判断できると進むのかを言葉にすると、持ち味が伝わります。',
      `${position(moon)}。アセンダントは${chart.ascendant.sign}。`, western, true))
  }

  const axisEntry = romanticEntryFromAxis(chart)
  const loveEntry = axisEntry ?? romanticEntryFromPillars(day, month)
  if (loveEntry) firstLove.push(topicParagraph(loveEntry, true))
  // The shared introductory reading describes the reader. This additional
  // example is supported by the already reviewed Mercury-in-house-two pattern.
  if (axisEntry && chart?.descendant?.sign === '双子座' && mercury?.house === 2) spouse.push(paragraph('spouse-meeting',
    '出会いの場は、仕事を介した紹介、学習の場、共同プロジェクトなど、何を作るかやどう進めるかを実際に話せるところが候補です。',
    axisEntry.detail, western))
  if (venusSaturn) love.push(paragraph('love-follow-through',
    '話が合う人と親しくなってからは、約束を守れるか、暮らしの予定を一緒に調整できるかを大切にします。',
    `${venusSaturn}。`, western, true))
  if (moonNeptune) {
    const sharedCosts = saturn?.house === 2 ? saturn : undefined
    love.push(paragraph('love-check-expectations',
      sharedCosts
        ? '相手の希望を先回りして引き受けたくなったら、何を望んでいるか、どこまで引き受けるか、いつまでかを話してみてください。暮らしの分担や仕事の依頼でも、続けられる条件を決めやすくなります。'
        : '相手の可能性を先に思い描いたときは、使える時間やお金の分担を言葉にすると、期待と引き受けられることを合わせやすくなります。',
      `${moonNeptune}。` + (sharedCosts ? `${position(sharedCosts)}。` : ''), western))
  }

  const expression = month?.hiddenStems.find(stem => ['食神', '傷官'].includes(stem.tenGod))
  const monthWork = month && workFromMonth(month, expression)
  const specificWork = monthWork?.id === 'work-specification'
  const westernWork = workFromMidheaven(chart)
  if (monthWork) work.push(topicParagraph(monthWork, true))
  if (specificWork && mercury?.house === 2 && moon?.house === 10) {
    work.push(paragraph('work-domains',
      '企画・編集・教育、サービス設計、業務改善など、人の要望をもとに、判断に使える文章や手順をつくる仕事が候補です。',
      `${position(mercury)}。${position(moon)}。`, western))
  } else if (westernWork) {
    work.push({ ...topicParagraph(westernWork, !monthWork), beforeSource: true })
  } else if (!monthWork) {
    work.push(...leadReading(workFromDay(day)))
  }
  const ziwei = input.birthTime && input.ziwei?.available ? input.ziwei : undefined
  const standard = ziwei?.palaces, solar = ziwei?.apparentSolar?.palaces
  const adoptSolar = clocks?.primaryConvention === 'apparent-solar' && Boolean(solar)
  const mainPalaces = adoptSolar ? solar : standard
  const compareStandard = adoptSolar && clocks?.standardHourPillar !== primaryHour
  type Palace = NonNullable<typeof standard>[number]
  const relevantStars = (palace: Palace | undefined) => palace?.majorStars.filter(star =>
    star.name && star.detail !== 'この宮位のテーマを具体化する主星') ?? []
  const findPalace = (palaces: typeof standard, name: string) => palaces?.find(palace =>
    palace.name.replace(/宮$/, '').replaceAll('祿', '禄').replaceAll('德','徳').replace('僕役','交友') === name)
  const names = (items: ReturnType<typeof relevantStars>) => items.map(star => star.name).join('・')
  const career = findPalace(mainPalaces, '官禄')
  const standardCareer = compareStandard ? findPalace(standard, '官禄') : undefined
  const careerName = relevantStars(career).find(star => Object.hasOwn(careerRoles, star.name))?.name
  const standardCareerName = relevantStars(standardCareer).find(star => Object.hasOwn(careerRoles, star.name))?.name
  if (work.length && career && standardCareer && careerName && standardCareerName && careerName !== standardCareerName) {
    const careerStars = (palace: Palace) => [...palace.majorStars.map(star => star.name), ...palace.minorStars].join('・')
    work.push(paragraph('work-time-palaces',
      `出生地に合わせて時刻を補正して読むと、${careerRoles[careerName]}役割で持ち味を生かしやすいでしょう。日本標準時で見る場合は、${careerRoles[standardCareerName]}役割が候補です。`,
      `真太陽時は官禄宮${career.earthlyBranch}に${careerStars(career)}。日本標準時は官禄宮${standardCareer.earthlyBranch}に${careerStars(standardCareer)}。`, '紫微斗数'))
  }
  if (month && specificWork && !work.some(reading => reading.id === 'work-time-palaces')) {
    if (primaryHour?.[1] === month.kanshi[1]) work.push(paragraph('work-repeated-branch',
      '月柱と時柱に同じ支があるため、目の前の依頼を処理した経験を、次も使える手順へ育てる読みが加わります。',
      `月支${month.kanshi[1]}と時支${primaryHour[1]}が同じ。`))
    if (clocks?.primaryConvention === 'apparent-solar' && primaryHour
      && ['正印', '偏印'].includes(tenGod(day.kanshi[0], primaryHour[0]))) {
      const comparison = clocks.standardHourPillar[1] === month.kanshi[1] && clocks.standardHourPillar !== primaryHour
      work.push(paragraph('work-time-research',
        '出生地で補正した時刻からは、資料や根拠を集めてから設計し、条件を整えて外に出す読みが加わります。'
          + (comparison ? '標準時案では、外で試して得た反応を次の進め方に生かす面に重心が移ります。' : ''),
        `真太陽時の時柱${primaryHour}、時干は${tenGod(day.kanshi[0], primaryHour[0])}。`
          + (comparison ? `標準時の時柱${clocks.standardHourPillar}は月支${month.kanshi[1]}を反復。` : '')))
    }
  }
  const boundary = nearbySolarHourBoundary(clocks)
  if (work.length && boundary) {
    const seconds = Math.abs(boundary.secondsFromBirth)
    const minutes = Math.floor(seconds / 60)
    const delta = `${minutes ? `${minutes}分` : ''}${seconds % 60 ? `${seconds % 60}秒` : ''}`
    const localDate = boundary.standard.date !== clocks?.standard.date ? `${boundary.standard.month}月${boundary.standard.day}日` : ''
    const time = `${localDate}${boundary.standard.hour}時${boundary.standard.minute ? `${boundary.standard.minute}分` : ''}`
    const shift = boundary.secondsFromBirth < 0 ? '早ければ' : '遅ければ'
    const branch = boundary.secondsFromBirth < 0 ? boundary.beforeBranch : boundary.afterBranch
    work.push(paragraph('work-solar-hour-boundary',
      `この出生地では、日本標準時の${time}ごろが${boundary.beforeBranch}の刻と${boundary.afterBranch}の刻の境目です。`
        + (delta ? `記録の時刻が約${delta}${shift}、補正後の時刻は${branch}の刻に入ります。` : '入力した時刻がこの境目にあたります。'),
      `${clocks?.coordinateSource}の代表座標で換算した${boundary.beforeBranch}時から${boundary.afterBranch}時への境目は、日本標準時${boundary.standard.date} ${boundary.standard.time}頃。`))
  }

  const wealth = month?.hiddenStems.find(stem => ['正財', '偏財'].includes(stem.tenGod))
  if (month && expression && wealth && mercury?.house === 2) enterprise.push(paragraph('enterprise-format',
    '得意なことを一つのサービスにまとめ、少ない件数から有料で提供するやり方が合いやすい読みです。受託、講座、相談、制作など、誰のどの課題に応え、どこまで引き受けるかを決められる形が候補です。',
    `月柱${month.kanshi}の蔵干${expression.stem}が${expression.tenGod}、${wealth.stem}が${wealth.tenGod}。${position(mercury)}。`, '四柱推命・西洋占星術', true))
  const jupiterSaturn = aspect('木星','土星',[90,180]), mars = planet('火星')
  if (jupiterSaturn && mars?.house === 8 && mars.retrograde) enterprise.push(paragraph('enterprise-costs',
    '事業を広げる場面では、在庫・固定費・共同資金に負担が先に集まりやすい形を慎重に見る読みです。提供範囲や費用、誰が判断を担うかまで決められると、続け方を比べやすくなります。',
    `${jupiterSaturn}。${position(mars)}で逆行。`, western))

  const money = day.hiddenStems.find(stem => stem.tenGod === '正財')
  const duty = day.hiddenStems.find(stem => stem.tenGod === '正官')
  if (money && duty) {
    const basis = `日支${day.kanshi[1]}。蔵干${money.stem}は正財、${duty.stem}は正官。`
    love.push(paragraph('relationship-household-agreements',
      '親しさが増すほど、暮らしをどう回すかと、決めたことを守れるかを一緒に考えやすい読みです。暮らしを共にする話が出たら、家事・お金・ひとりの時間をどう分けるか、早めに言葉にすると関係を築きやすくなります。',
      basis, '四柱推命', !venusSaturn))
    spouse.push(paragraph('spouse-day-branch',
      '引き受けた約束を日々の行動で守れる相手と、暮らしの土台を作りやすいと読みます。', basis, '四柱推命', true))
  }

  if (!venusSaturn && !(money && duty)) {
    const practice = relationshipFromDay(day)
    if (practice) love.push(topicParagraph(practice, true))
  }

  if (pluto?.house === 11 && sunPluto) friends.push(paragraph('friends-shared-expertise',
    '価値観や関心の深い分野を共有し、率直に意見を返せる人と関係が深まりやすい読みです。'
      + (mercury?.sign === '水瓶座' ? '情報交換や共同制作で、お互いの考え方を知ることが親しくなる入口になります。' : ''),
    [position(pluto), sunPluto, ...(mercury?.sign === '水瓶座' ? [position(mercury)] : [])].join('。') + '。', western, true))

  const partnerPalace = findPalace(mainPalaces, '夫妻')
  const stars = relevantStars(partnerPalace)
  const alternative = compareStandard ? findPalace(standard, '夫妻') : undefined
  const otherStars = relevantStars(alternative)
  const describe = (items: typeof stars) => items.map(star => star.detail.replace('破壊と再構築', 'いったん解いて組み直す力').replace('突破', '難しい局面を切り開く力')).join('、')
  if (primaryHour && partnerPalace && stars.length) {
    const same = alternative?.earthlyBranch === partnerPalace.earthlyBranch && names(stars) === names(otherStars)
    const label = clockLabel(adoptSolar ? 'apparent-solar' : 'jst')
    const readingClock = adoptSolar ? '出生地で補正した時刻' : '日本標準時'
    spouse.push(paragraph('spouse-time-palace',
      `${readingClock}の命盤では、相手の関わり方に「${describe(stars)}」が前に出ます。${spouseRoleExample(stars)}`
        + (alternative && otherStars.length && !same ? `標準時案では、相手の関わり方に「${describe(otherStars)}」が強調されます。${spouseRoleExample(otherStars)}` : ''),
      `${label}の時柱${primaryHour}・夫妻宮${partnerPalace.earthlyBranch}、主星は${names(stars)}。`
        + (alternative && otherStars.length && !same ? `標準時の時柱${clocks?.standardHourPillar}・夫妻宮${alternative.earthlyBranch}、主星は${names(otherStars)}。` : ''),
      '紫微斗数'))
  }

  const friendPalace = findPalace(mainPalaces, '交友')
  const friendNames = names(relevantStars(friendPalace))
  if (adoptSolar && friendPalace && friendNames.includes('廉貞') && friendNames.includes('天相')) {
    const other = compareStandard ? findPalace(standard, '交友') : undefined
    const discussion = names(relevantStars(other)).includes('巨門')
    friends.push(paragraph('friends-clock-palaces',
      '出生地で補正した時刻の命盤では、役割や責任を公平に分けられる関係を重視する読みが加わります。'
        + (discussion ? '標準時の命盤では、率直に議論できることがより強調されます。' : ''),
      `真太陽時は交友宮${friendPalace.earthlyBranch}に${friendNames}。`
        + (discussion ? `標準時は交友宮${other!.earthlyBranch}に${names(relevantStars(other))}。` : ''), '紫微斗数'))
  }

  if (sunPluto || moonNeptune) family.push(paragraph('family-parents',
    '親との関係を振り返るときの問いです。'
      + (sunPluto ? '父の期待や決め事に向き合う場面で、どこまで自分の考えを伝えられたでしょうか。' : '')
      + (moonNeptune ? '母や家族の雰囲気を先に受け取る場面で、自分の希望も話し合えたでしょうか。' : ''),
    [sunPluto, moonNeptune].filter(Boolean).join('。') + '。親との関わり方を振り返る仮説。', western))

  const security = ['田宅', '福徳'].map(name => findPalace(mainPalaces, name)).find(palace =>
    palace?.majorStars.some(star => star.name === '太陰' && star.mutagen.includes('忌')))
  if (adoptSolar && security) {
    const name = security.name.replaceAll('德', '徳')
    const alternativeHome = findPalace(standard, '田宅')
    const changed = name === '福徳' && alternativeHome?.majorStars.some(star => star.name === '太陰' && star.mutagen.includes('忌'))
    family.unshift(paragraph('family-home-clock',
      (name === '福徳' ? '家では、自分のペースで考えられる時間と、家族と無理なく付き合える距離を大切にします。'
        : '自分で住まい方を選び、落ち着ける場所を整えることが家族との距離を考える手がかりです。')
        + (changed ? '標準時案では、住まいの場所や環境を整える読みが強まります。' : ''),
      `真太陽時の${name}宮${security.earthlyBranch}に太陰化忌。`
        + (changed ? `標準時では田宅宮${alternativeHome!.earthlyBranch}に移ります。` : ''), '紫微斗数', true))
  }
  const mentoring: Record<string, string> = {
    武曲: '一緒に手を動かし、任せる範囲を少しずつ広げる',
    天同: '相手のペースを受け止めて、安心して試せる環境をつくる',
  }
  const child = findPalace(mainPalaces, '子女')
  const mentorStar = child?.majorStars.find(star => mentoring[star.name])
  const childAlt = compareStandard ? findPalace(standard, '子女') : undefined
  const mentorAlt = childAlt?.majorStars.find(star => mentoring[star.name] && star.name !== mentorStar?.name)
  if (adoptSolar && child && mentorStar) family.push(paragraph('family-mentoring-clock',
    `人を育てたり教えたりするときは、${mentoring[mentorStar.name]}関わり方が読み取れます。`
      + (mentorAlt ? `標準時案では、${mentoring[mentorAlt.name]}面を強く読みます。` : ''),
    `真太陽時の子女宮${child.earthlyBranch}に${mentorStar.name}。`
      + (childAlt && mentorAlt ? `標準時の子女宮${childAlt.earthlyBranch}に${mentorAlt.name}。` : ''), '紫微斗数'))
  if (!friends.some(reading => reading.lead)) friends.unshift(...leadReading(personal.friends))
  if (!family.some(reading => reading.lead)) family.unshift(...leadReading(personal.family))
  if (!enterprise.some(reading => reading.lead)) enterprise.unshift(...leadReading(personal.finances))
  return {
    '01_人生の軸': leadReading(personal.life),
    '02_考え方のくせ': leadReading(personal.thinking),
    '03_学び方と深め方': leadReading(personal.learning),
    '04_感情の動きと伝え方': feelings.length ? feelings : leadReading(personal.feelings),
    '05_消耗と回復': leadReading(personal.recovery),
    '06_外で見せる自分': publicSelf.length ? publicSelf : leadReading(personal.outer),
    '07_人との距離': friends,
    '08_恋の始まり': firstLove,
    '09_関係の築き方': love,
    '10_家庭での自分': family,
    '11_働き方': work,
    '12_チームでの役割': leadReading(personal.team),
    '13_合う環境': leadReading(personal.setting),
    '14_お金との付き合い方': enterprise,
    '15_配偶者の人物像': spouse,
  }
}
