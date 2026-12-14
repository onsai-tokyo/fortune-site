import type { ReportInput } from '../../deterministicReport.js'

export type Pillar = NonNullable<ReportInput['fourPillars']>[number]
export type WesternChart = NonNullable<NonNullable<ReportInput['astrology']>['western']>
export type Planet = WesternChart['planets'][number]

export type TopicReading = {
  id: string
  text: string
  detail: string
  system: '四柱推命' | '西洋占星術'
}

export const planetPosition = ({ name, sign, house }: Planet) =>
  `${name}が${sign}${house ? `・第${house}室` : ''}`

// Use the traditional rulers consistently at both western axes.
const westernSigns = {
  牡羊座: { ruler: '火星', attraction: '相手の考えが言葉や行動にまっすぐ出ると、関心を持ちやすい読みです。', exchange: '何から始めたいかを互いに言いやすいと、相手の考えが伝わります。' },
  牡牛座: { ruler: '金星', attraction: 'お互いが無理のないペースで関われるとわかると、ゆっくり興味が育ちやすい読みです。', exchange: '次も続けられそうな過ごし方が一つ見つかると、距離を縮めやすくなります。' },
  双子座: { ruler: '水星', attraction: '会話のテンポが合い、自分なりの考えを話す相手に興味を持ちやすい読みです。', exchange: '一つの話題から別の問いが自然に出てくると、会話そのものを楽しみやすくなります。' },
  蟹座: { ruler: '月', attraction: '身近なことや気になった気持ちを安心して話せる相手に、親しさを感じやすい読みです。', exchange: '普段の生活について短い近況を交わせると、無理のない距離を探りやすくなります。' },
  獅子座: { ruler: '太陽', attraction: '何を楽しんでいるかを率直に見せる相手に興味を持ちやすい読みです。', exchange: 'お互いの好きなことが話題になると、相手が力を注いでいるものにも目が向きやすくなります。' },
  乙女座: { ruler: '水星', attraction: '具体的な気づきやさりげない手助けを交わせると、関心が育ちやすい読みです。', exchange: '気づいた違いを一つずつ伝え合えると、相手とどう協力できるかが見えてきます。' },
  天秤座: { ruler: '金星', attraction: 'どちらの希望も聞いて、一緒に過ごし方を選べる相手に惹かれやすい読みです。', exchange: '候補を出し合う場面では、一方が決め続けるときより、互いに一案ずつ挙げると話しやすくなります。' },
  蠍座: { ruler: '火星', attraction: '会話を重ねて、相手が大切にしていることを深く知れると、関心が続きやすい読みです。', exchange: '互いに話してよい範囲を選べると、言葉の奥にある考えにも耳を傾けやすくなります。' },
  射手座: { ruler: '木星', attraction: '知らなかった考え方や経験を話してくれる相手に、好奇心を持ちやすい読みです。', exchange: '別々の経験を持ち寄ると、自分も試してみたいことが見えてきます。' },
  山羊座: { ruler: '土星', attraction: '小さな約束を実際に守る姿が見えてくると、関心が続きやすい読みです。', exchange: '話したことを次にどう進めるか確認できると、関わり方の見通しが立ちます。' },
  水瓶座: { ruler: '土星', attraction: 'それぞれの考えや時間を尊重しながら、共通の話を楽しめる相手に興味を持ちやすい読みです。', exchange: '答えが一つに決まらない話で、相手ならではの見方を知ると距離が縮まりやすくなります。' },
  魚座: { ruler: '木星', attraction: '感じたことを急がず聞き合えると、相手に親しみが湧きやすい読みです。', exchange: '感想や気がかりを言葉にして返すと、雰囲気から受け取った印象を確かめやすくなります。' },
} as const

type WesternSign = keyof typeof westernSigns
function confirmedSign(value?: string): WesternSign | undefined {
  return value && Object.hasOwn(westernSigns, value) ? value as WesternSign : undefined
}

export function houseRuler(chart: WesternChart | undefined, house: number) {
  const cusp = chart?.houses?.cusps.find(point => point.house === house)
  const sign = confirmedSign(cusp?.sign)
  if (!sign) return
  const planet = chart?.planets.find(point => point.name === westernSigns[sign].ruler)
  if (planet) return { sign, planet }
}

const houseSituations = {
  1: { meeting: '初対面で自分の関心や取り組んでいることを話すときに、互いの反応が見えやすくなります。', work: '自分が一次対応を受け持ち、進め方の見本を先に示す場面で、持ち味を使いやすいでしょう。' },
  2: { meeting: '仕事や学び、共同制作で、使える時間や得意なことを持ち寄る場面が、互いの考えを知るきっかけになります。', work: '使える費用と手間を並べ、続けられる提供範囲や品質を決める場面で生かしやすい読みです。' },
  3: { meeting: '近況や関心を短く交わす機会が続くと、次はどんな話をしたいかが見えてきます。', work: '資料や聞き取りを整理して、別の担当者にも同じ手順で引き継げるようにする場面に向きます。' },
  4: { meeting: 'なじみのある場で、普段の暮らしや落ち着ける過ごし方を話すと、親しさが育ちやすくなります。', work: 'チームが使う道具や情報の置き場を整え、集まった人が安心して仕事に入れるようにする場面に向きます。' },
  5: { meeting: '一緒に楽しむ活動や作品を通じて、相手が何を面白いと感じるかが見えると話が弾みやすくなります。', work: '最初の案を小さく試し、見た人や使った人の反応から、作品や企画の次の形を決める場面に向きます。' },
  6: { meeting: '同じ用事で何度か顔を合わせる場では、日ごろどんなペースでやり取りできるかが見えてきます。', work: '日々繰り返す作業で、つまずく手順を見つけ、誰が担当しても続けられる運用に整える場面に向きます。' },
  7: { meeting: '一対一で予定や希望を相談する場面では、お互いが考えている関わり方を聞きやすくなります。', work: '顧客や協力相手と直接話し、どちらが何を引き受け、どう確認するかまで合意する場面に向きます。' },
  8: { meeting: '互いに話してもよい範囲で、大事な事情や負担を聞き合うと、信頼を置けるかを考えやすくなります。', work: '共同で使う費用や情報を扱い、誰が持ち、どの判断に承認が要るかを決める仕事に生かしやすいでしょう。' },
  9: { meeting: '学んだことや違う環境での経験を持ち寄る場で、考え方の違いを面白いと感じやすくなります。', work: '専門分野の考え方を調べ、初めて扱う人にも使える説明や学びの順番にする場面に向きます。' },
  10: { meeting: '役割を受け持つ場では、相手が何を大切にして判断するかが見えて、会話の糸口になりやすくなります。', work: '成果を外に説明し、次の判断を引き受ける役割で、考えた手順と結果を結び付けやすいでしょう。' },
  11: { meeting: '関心の近いグループで情報や案を出し合うと、個別に聞きたいことが生まれやすくなります。', work: '複数の人が取り組む企画で、必要な情報と役割をそろえ、各自の得意な部分を一つの成果にまとめる場面に向きます。' },
  12: { meeting: '静かに取り組む時間や互いの作業を手伝う場面では、落ち着いたやり取りから親しさが生まれやすくなります。', work: '表に出る前の調査、資料の整理、進行の支援を受け持ち、人が動ける条件を先に整える場面に向きます。' },
} satisfies Record<number, { meeting: string; work: string }>

function houseSituation(house?: number) {
  return house !== undefined && Object.hasOwn(houseSituations, house)
    ? houseSituations[house as keyof typeof houseSituations] : undefined
}

export function romanticEntryFromAxis(chart?: WesternChart): TopicReading | undefined {
  const sign = confirmedSign(chart?.descendant?.sign)
  if (!sign) return
  const theme = westernSigns[sign]
  const ruler = chart?.planets.find(planet => planet.name === theme.ruler)
  const situation = houseSituation(ruler?.house)
  if (!ruler || !situation) return
  const rulerSign = confirmedSign(ruler.sign)
  const exchange = rulerSign && rulerSign !== sign ? westernSigns[rulerSign].exchange : ''
  return {
    id: 'love-entry-axis', system: '西洋占星術',
    text: theme.attraction + situation.meeting + exchange,
    detail: `対人関係の軸が${sign}で、その支配星の${planetPosition(ruler)}。`,
  }
}

const dayAffinities: Readonly<Record<string, { start: string; habit: string }>> = {
  比肩: { start: 'それぞれの都合を伝え、自分の判断も持ったまま話せると、相手をもっと知りたくなりやすい読みです。', habit: '一緒に決めることと各自で選ぶことを分けると、親しさと自分の時間を持ちやすくなります。' },
  劫財: { start: '共同の用事で互いに動くところが見えると、二人でできることに関心を持ちやすい読みです。', habit: '一緒に何かを始めるときは、誰が時間や費用を出すかを先に揃えると続けやすくなります。' },
  食神: { start: '普段楽しんでいる話題を気負わず話し、また続きを聞きたいと自然に思える場面で、関心が育ちやすい読みです。', habit: 'よく行く店や散歩のように、二人で気負わず続けられる予定があると、親しさを育てやすい読みです。会うときは、話を聞いてほしい日か、一緒に気分転換したい日かを伝えると過ごし方を決めやすくなります。' },
  傷官: { start: '細かな違いに気づいたとき、その理由まで聞き合える相手に関心を持ちやすい読みです。', habit: '気づいた点を伝える前に、今ほしいのは感想か提案かを聞くと、率直さを協力に生かせます。' },
  偏財: { start: '予定や行き先の候補をお互いが出し、どれを面白いと思うか聞けると、相手への関心が育ちやすい読みです。', habit: '予定を増やしたときに、どの案にどれだけ時間を使うかまで相談すると、楽しみと負担を揃えやすくなります。' },
  正財: { start: '話して決めた時間や段取りを普段のやり取りで守れると、少しずつ相手への関心が育つ読みです。', habit: '会う時間や暮らしの用事で、実際に引き受けられる範囲を先に出し合うと安心につながります。' },
  偏官: { start: '状況が変わったときに、いま何ができるかを率直に相談できる相手に関心を持ちやすい読みです。', habit: '決め事を急ぐ場面では、いつまでに必要かと、相手が自分で選べる余地を先に示すと話しやすくなります。' },
  正官: { start: '自分の希望を伝えたあと、どんな約束なら互いに守れるかを話せると、距離を縮めやすい読みです。', habit: '続けたい約束と、都合が変わったら改めて話す約束を分けておくと、同じ決まりを無理なく使えます。' },
  偏印: { start: '同じ出来事に違う見方があると気づき、どんな考えで選んだかを聞けると、関心が育ちやすい読みです。', habit: '一人で考えたい時間のあと、どう決めたかを短く共有すると、相手も距離の取り方を決めやすくなります。' },
  正印: { start: '結論を急がず、それぞれの経験やそこに至った事情を聞き合えると、親しさを感じやすい読みです。', habit: '気がかりがあるときは、どういう経緯でそう思ったかを一つずつ話すと、足りなかった理解を補いやすくなります。' },
}

const monthStyles: Readonly<Record<string, { social: string; role: string; method: string }>> = {
  比肩: { social: '各自の案を持ち寄る場', role: '自分で判断する範囲を引き受け、進め方を決める役割', method: '誰が決めるかを早めに明らかにし、一つの担当を最初から最後まで持てると進めやすくなります。' },
  劫財: { social: '同じ課題を進める仲間がいる場', role: '協力する人の得意分野をつなぎ、作業を分ける役割', method: '作業量・担当・手を貸してほしい工程を見えるようにすると、協力を成果に結び付けやすくなります。' },
  食神: { social: '好きなことや考えた案を持ち寄る場', role: '発想を試作品や手順にして、使う人の反応を確かめる役割', method: '最初の案を小さく作り、使った人から話を聞いて、次に残す形を一つ選ぶと持ち味が出ます。' },
  傷官: { social: '作品や進め方について感想を交わす場', role: '曖昧なところや使いにくさを見つけ、直せる条件にする役割', method: '何が困るかとどう直せるかを言葉にし、修正後に同じ問題が起きないか確認する工程を持つと力を使えます。' },
  偏財: { social: '複数の案や協力先を持ち寄る場', role: '相手の困り事を聞き、必要な人や選択肢を提案にまとめる役割', method: '要望・使える人手・受け持つ範囲を先に揃えると、広げた選択肢を実際の仕事に結び付けやすくなります。' },
  正財: { social: '予定や、使える時間を具体的に相談する場', role: '費用、手間、品質を揃え、繰り返せる運用を作る役割', method: '一件に使う作業量を見えるようにしてから、何を同じ手順で続けるかを決めると仕事に生かしやすくなります。' },
  偏官: { social: '期限のある用事を分けて進める場', role: '進行が止まった仕事で、優先する問題と次の判断を決める役割', method: '締め切りまでに必要な決定を先に絞り、どの判断を誰に頼むかを示すと進めやすくなります。' },
  正官: { social: '役割や守りたい時間を相談する場', role: '仕上がりの基準と、判断を引き受ける人を揃える役割', method: '希望を受け取ったあと、確認する人と完成の条件を共有すると、手戻りの少ない進め方を取りやすくなります。' },
  偏印: { social: '一つの課題に違う見方や資料を持ち寄る場', role: '既存のやり方を調べ、別の手段を検証して選べるようにする役割', method: '新しい方法を一部の作業で試し、今までの方法との違いを示すと、検討したことが次の判断につながります。' },
  正印: { social: '互いが知っている経緯や経験を伝え合う場', role: '資料と経験を読み解き、使う人が学べる手順に整理する役割', method: 'なぜその順番で進めるかまで説明し、次の担当者が一人で使える資料にすると力を生かしやすくなります。' },
}

function lookupStyle<T>(choices: Readonly<Record<string, T>>, key?: string) {
  return key && Object.hasOwn(choices, key) ? choices[key] : undefined
}

function stemDetail(pillar: Pillar) {
  return `${pillar.label}${pillar.kanshi}。月干は${pillar.stemTenGod}。`
}

export function leadingHiddenStemDetail(pillar: Pillar, main: Pillar['hiddenStems'][number]) {
  const branch = pillar.label === '日柱' ? '日支' : '月支'
  return `${pillar.label}${pillar.kanshi}。${branch}の主な蔵干${main.stem}は${main.tenGod}。`
}

export function romanticEntryFromPillars(day: Pillar, month?: Pillar): TopicReading | undefined {
  // The birth calculator orders the hidden stems as 本気, 中気, 余気.
  const main = day.hiddenStems[0]
  const affinity = lookupStyle(dayAffinities, main?.tenGod)
  if (!main || !affinity) return
  const monthMain = month?.hiddenStems[0]
  const context = lookupStyle(monthStyles, monthMain?.tenGod)
  return {
    id: 'love-entry-pillars', system: '四柱推命',
    text: affinity.start + (context ? `${context.social}なら、どんなやり取りのあとに「また話したい」と感じたかを振り返ると、自分が大切にする距離感を言葉にしやすくなります。` : ''),
    detail: leadingHiddenStemDetail(day, main) + (month && monthMain && context ? leadingHiddenStemDetail(month, monthMain) : ''),
  }
}

export function relationshipFromDay(day: Pillar): TopicReading | undefined {
  const main = day.hiddenStems[0]
  const affinity = lookupStyle(dayAffinities, main?.tenGod)
  if (!main || !affinity) return
  return { id: 'relationship-day-practice', system: '四柱推命', text: affinity.habit, detail: leadingHiddenStemDetail(day, main) }
}

export function workFromDay(day: Pillar): TopicReading | undefined {
  const hidden = day.hiddenStems[0]
  const style = lookupStyle(monthStyles, hidden?.tenGod)
  if (!hidden || !style) return
  return {
    id: 'work-day-role', system: '四柱推命',
    text: `${style.role}で、持ち味を生かしやすいでしょう。${style.method}`,
    detail: leadingHiddenStemDetail(day, hidden),
  }
}

export function workFromMonth(month: Pillar, expression = month.hiddenStems.find(stem => ['食神', '傷官'].includes(stem.tenGod))): TopicReading | undefined {
  if (expression && ['正官', '偏官'].includes(month.stemTenGod)) return {
    id: 'work-specification', system: '四柱推命',
    text: '人の要望を聞き、期限・手順・完成の条件が伝わる仕様に落とすことに強みがあります。'
      + '顧客と作り手の間で誰が何を決めるかを整理し、品質や価格、納期を具体化する役割で力を使いやすい読みです。',
    detail: `${stemDetail(month)}月支の蔵干${expression.stem}は${expression.tenGod}。`,
  }

  const outward = lookupStyle(monthStyles, month.stemTenGod)
  if (!outward) return
  const main = month.hiddenStems[0]
  const underlying = main && lookupStyle(monthStyles, main.tenGod)
  const method = underlying ?? outward
  return {
    id: 'work-month-role', system: '四柱推命',
    text: `${outward.role}で、力を使いやすい読みです。${method.method}`,
    detail: stemDetail(month) + (main && underlying && underlying !== outward ? `月支の主な蔵干${main.stem}は${main.tenGod}。` : ''),
  }
}

const planetaryWork = {
  太陽: '何を優先するかを決め、その理由を周りに伝える',
  月: '日ごろの困り事や求められている支え方をくみ取る',
  水星: '要望を言葉や手順に整理し、判断に必要な情報を届ける',
  金星: '使う人の視点を受け取り、見せ方や使い方を整える',
  火星: '止まっている作業を分解し、先に動かせる部分を決める',
  木星: '複数の知識や経験を、人が学んだり使ったりできる形にまとめる',
  土星: '締め切りや責任の範囲を具体化し、長く続けられる条件を作る',
}

export function workFromMidheaven(chart?: WesternChart): TopicReading | undefined {
  const sign = confirmedSign(chart?.midheaven?.sign)
  if (!sign) return
  const { ruler } = westernSigns[sign]
  const planet = chart?.planets.find(body => body.name === ruler)
  const situation = houseSituation(planet?.house)
  if (!planet || !situation) return
  return {
    id: 'work-midheaven-role', system: '西洋占星術',
    text: `${planetaryWork[ruler]}働き方が候補です。${situation.work}`,
    detail: `仕事や社会的な役割を読む軸（MC）が${sign}で、その支配星の${planetPosition(planet)}。`,
  }
}
