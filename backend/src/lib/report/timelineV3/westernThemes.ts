import { resolveCapital } from '../../japanBirthplace.js'
import { westernNatal } from '../../westernSky.js'
import { transitsExactInYear, westernTransitsForYear, type WesternTransit } from '../../westernTransits.js'
import type { MarriageCandidate } from '../../divination/conventionTiming.js'
import type { TimelineContext, YearSignals } from './signals.js'

const JST = 9 * 3_600_000
export const localTransitYear = (instant: string) => new Date(Date.parse(instant) + JST).getUTCFullYear()

export function timelineWesternNatal(ctx: TimelineContext) {
  const clock = ctx.natal.birthClocks
  if (clock) return westernNatal(new Date(clock.instant), resolveCapital(ctx.input.birthplace)?.coordinates)
}

export function timelineWesternTransits(ctx: TimelineContext, year: number) {
  const natal = timelineWesternNatal(ctx)
  return natal ? westernTransitsForYear(natal, year) : []
}

type EventTheme = 'move' | 'job' | 'study' | 'start' | 'other'
export type YearFocus = {
  title: string
  body: string
  reflection: string
  events: EventTheme[]
  transits: WesternTransit[]
  childhood?: boolean
}

type Aspect = Extract<WesternTransit, { kind: 'aspect' }>
const HARD = [0, 90, 180]
const BENEFICIAL = [0, 60, 120]

function aspect(x: WesternTransit, target: string, angles: number[], planets: string[] = []): x is Aspect {
  return x.kind === 'aspect' && x.target === target && angles.includes(x.angle) && (!planets.length || planets.includes(x.planet))
}

function focus(
  title: string, body: string, reflection: string, events: EventTheme[], transits: WesternTransit[], childhood = false,
): YearFocus {
  return { title, body, reflection, events, transits, childhood }
}

/** Exact contacts select what the year is about. Repeat passes describe the same theme across years. */
export function westernYearFocus(
  year: number, transits: readonly WesternTransit[], signals: YearSignals, marriage: MarriageCandidate,
): YearFocus | undefined {
  const current = transitsExactInYear(transits, year)
  const contacts = (target: string, angles: number[], planets?: string[]) => current.filter(x => aspect(x, target, angles, planets))
  const ic = contacts('IC', [0])
  const dsc = contacts('DSC', [0])
  const asc = contacts('ASC', HARD)
  const mc = contacts('MC', [0, 90, 120])
  const jupiterMc = contacts('MC', BENEFICIAL, ['木星'])
  const mercury = contacts('水星', [0, 60, 90, 120, 180], ['天王星', '海王星', '冥王星'])
  const saturnVenus = contacts('金星', HARD, ['土星'])
  const saturnPressure = [...contacts('太陽', HARD, ['土星']), ...contacts('冥王星', HARD, ['土星'])]
  const saturnReview = [...contacts('木星', HARD, ['土星']), ...contacts('土星', HARD, ['土星'])]
  const houseFive = current.filter(x => x.kind === 'house' && x.cusp === 5 && x.planet === '木星'
    && x.exact.some(pass => pass.to === 5 && localTransitYear(pass.at) === year))

  if (signals.age < 18) {
    if (asc.some(x => x.planet === '冥王星' && x.angle === 0)) {
      return focus('関わる人と活動先', '自分が長く参加する集団や、時間を使う活動を選び直す時期です。',
        '自分の希望で、主に過ごす集団、部活や活動先を切り替えましたか。', ['other'], asc, true)
    }
    if (new Set(asc.map(x => x.planet)).size >= 2) {
      return focus('活動と習慣の組み替え', '自分が選んだ活動を続けるため、日々の過ごし方を組み替える時期です。',
        '続けていた活動や毎日の習慣を、自分で選び直しましたか。', ['other'], asc, true)
    }
    const familyMove = ic.filter(x => x.planet === '天王星' || (x.planet === '木星' && signals.age < 13))
    if (familyMove.length) {
      return focus('家族と暮らす場所', '家族の転居や、暮らす拠点の変化がテーマになる年です。',
        '家族の転居によって、自宅の住所が変わりましたか。', ['move'], familyMove, true)
    }
    return
  }

  if (marriage.kind === 'reassessment') {
    const home = ic.some(x => x.planet === '海王星') || saturnVenus.some(x => x.angle === 180)
    return home
      ? focus('暮らしと負担の配分', '大切な人と、住む場所、時間やお金の負担をどう分けるかを具体化する時期です。',
        '住む場所や負担の分け方について、合意を改めたことがありましたか。', ['other'], [...dsc, ...ic, ...saturnVenus])
      : focus('関係の条件を決め直す', '同居・約束・共同資金など、相手と決めてきた条件を交渉し直す時期です。',
        '同居や契約など、相手と交わした約束を見直すことがありましたか。', ['other'], dsc)
  }
  const saturnReturn = saturnReview.filter(x => x.target === '土星' && x.angle === 0)
  if (saturnReturn.length) {
    return focus('引き受ける責任を選ぶ', '仕事や暮らしの継続費用、管理する仕事、約束できる範囲を具体化する時期です。',
      '予算や継続支払い、仕事上の責任を正式に引き受けましたか。', ['job'], saturnReturn)
  }
  const teaching = signals.tenGod === '食神' && mc.some(x => x.planet === '冥王星' && x.angle === 120)
  if (teaching) return focus('教える仕事の裁量',
    '教える・発信する仕事で、何をどこまで引き受けるかを選ぶ時期です。料金や生活費も合わせて点検します。',
    '教える・発信する仕事で決められる範囲が増えましたか。', ['job'], [...mc, ...saturnVenus])

  if (houseFive.length) {
    const publicWork = jupiterMc.some(x => x.angle === 120)
    return focus(publicWork ? '育てたものを外へ届ける' : '住まいと育てたいこと',
      publicWork
        ? '育ててきた活動や作品を人に届け、協力するときのお金や役割を決め直す時期です。'
        : '住まい、創作、教える活動など、何を育て、どんな環境を用意するかを具体化する時期です。',
      '創作や育てる活動を、どんな環境で続けるか決めましたか。', ic.length ? ['move'] : ['other'],
      [...houseFive, ...ic, ...jupiterMc])
  }
  const changeHome = ic.filter(x => x.planet !== '土星')
  if (changeHome.length && (!dsc.length || changeHome.some(x => x.planet === '天王星'))) {
    return focus('住まいの変化', '住む場所や家族との暮らし方を選び直すことがテーマになる年です。',
      '実際に転居したり、暮らす拠点を選び直したりしましたか。', ['move'], changeHome, true)
  }
  if (jupiterMc.some(x => x.angle === 0) || mc.some(x => x.planet === '冥王星')) {
    const reforms = [...contacts('木星', HARD, ['天王星']), ...contacts('土星', HARD, ['天王星'])]
    const startingReform = reforms.some(x => localTransitYear(x.exact[0].at) === year)
    const education = current.filter(x => x.kind === 'house' && x.planet === '土星' && x.cusp === 5
      && x.exact.some(pass => pass.to === 5 && localTransitYear(pass.at) === year))
    return focus(startingReform ? 'やり方を改めて公表' : '仕事の評価と役割',
      startingReform ? '提供のしかたや所属を見直し、試して残った形を公に出す時期です。'
        : '実績が評価や肩書に表れやすく、積み上げた仕事や引き受ける役割を言葉にする時期です。'
          + (education.length ? '創作や育成でも、続けるための予定や責任を具体化します。' : ''),
      '仕事の肩書や、外から見える責任を正式に引き受ける場面がありましたか。', ['job'], [...mc, ...reforms, ...education])
  }
  if (dsc.length) {
    const progress = dsc.every(x => x.planet === '木星')
    return progress
      ? focus('一対一の合意', '交際や協業で、相手と何を一緒に続けるかを言葉にする時期です。',
        '交際や協業を続ける約束を交わしましたか。', ['start'], dsc)
      : focus('人と交わす約束', '契約や身近な関係で、お互いの予定や役割をすり合わせる時期です。',
        '人と交わした合意を、続けられる形に改めましたか。', ['other'], dsc)
  }
  if (mercury.length >= 2 && new Set(mercury.map(x => x.planet)).size >= 2) {
    return focus('試作と暮らしの見直し',
      '専門を伝える言い方や提供のしかたを小さく試す時期です。暮らしにかかる時間と費用、引き受けられる条件も一緒に確かめます。',
      '見せ方や試作品を変え、続けるための暮らしの条件を見直しましたか。', ['other'], [...mercury, ...ic, ...saturnVenus])
  }
  if (asc.some(x => x.planet === '木星' && x.angle === 0)) {
    return focus('見せ方と規模を見直す', '自分名義の活動をどう見せるかを更新し、時間や費用、役割をどこまで引き受けられるかを確かめる時期です。',
      '自分の活動を広げるとき、続けられる規模を決め直しましたか。', ['other'], [...asc, ...saturnReview])
  }
  if (asc.some(x => x.planet === '冥王星' && x.angle === 0)) {
    return focus('関わる人と活動先', '自分が長く参加する集団や、時間を使う活動を選び直す時期です。',
      '自分の希望で、主に過ごす集団、部活や活動先を切り替えましたか。', ['other'], asc, true)
  }
  if (new Set(asc.map(x => x.planet)).size >= 2) {
    return focus('活動と習慣の組み替え', '自分が選んだ活動を続けるため、日々の過ごし方を組み替える時期です。',
      '続けていた活動や毎日の習慣を、自分で選び直しましたか。', ['other'], asc, true)
  }
  if (saturnPressure.length >= 2) {
    return focus('採算と責任を組み直す', '引き受ける仕事と生活費、住まいの条件を照らし合わせ、続けられる範囲を決める時期です。',
      '仕事を続けるため、費用や責任の範囲をあらためて決めましたか。', ['job'], saturnPressure)
  }
}

export function childhoodChapterFocus(signals: YearSignals): YearFocus | undefined {
  if (!signals.chapterStarts.some(start => start.kind === 'daiun') || signals.age < 10) return
  return focus('学びや所属の区切り', '学校や学ぶ分野、続ける活動の区切りをつけることが読みのテーマです。',
    '学校やコース、所属先を変えると正式に決めましたか。', ['study'], [], true)
}

/** Only the first year of a multi-year passage needs its own childhood milestone. */
export function startsChildhoodFocus(focus: YearFocus, year: number) {
  return focus.childhood && (!focus.transits.length
    || focus.transits.some(transit => localTransitYear(transit.exact[0].at) === year))
}
