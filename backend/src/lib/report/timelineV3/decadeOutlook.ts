import { branchRelations, mainHiddenStem, tenGod } from '../../divination/bazi.js'
import { jst, natalContext, type AnnualContext, type Decade } from '../annual3600/engine.js'

const themes: Record<string, [title: string, body: string]> = {
  比肩: ['自分で引き受ける役割を決める', '自分の判断で続けたい活動を選び、引き受ける範囲をはっきりさせる時期です。'],
  劫財: ['協力する人と役割を分ける', '誰と何を一緒にするかを選び、時間や費用をどう分けるかを決める時期です。'],
  食神: ['経験を教える・届ける', '身につけたことを、教える、書く、作品にするなど、人に渡せる形にする時期です。'],
  傷官: ['経験を言葉や手順にする', '気づいた改善点や試してきた方法を、相手が使える言葉や手順にする時期です。'],
  偏財: ['人や資源をつないで企画を進める', '技能や人とのつながりを、誰かの課題に応える企画に生かす時期です。'],
  正財: ['暮らしや活動を続ける条件を整える', '収入や支出、使える時間を見直し、続けたい仕事や活動に必要な条件を整える時期です。'],
  偏官: ['判断を担う範囲を組み直す', '変化がある場で、何を優先し、誰がどの判断を担うかを決める時期です。'],
  正官: ['約束と責任を形にする', '引き受ける役割を明確にし、期限や仕上がりの基準を共有する時期です。'],
  偏印: ['学んだ方法を試し直す', '別の分野で学んだ知識を取り入れ、今のやり方に生かせるところを試す時期です。'],
  正印: ['知識や経験を蓄えて引き継ぐ', '教わったことや蓄えた資料を、自分や次の人が使えるよう整理する時期です。'],
}

function describeDecade(day: string, month: string, decade: Decade) {
  const branch = decade.pillar[1]
  const god = tenGod(day[0], decade.pillar[0])
  const [title, theme] = themes[god]
  const dayRelations = branchRelations(day[1], branch, [month[1]])
  const monthRelations = branchRelations(month[1], branch)
  let body = theme
  const basis = [`日干${day[0]}から見て、大運${decade.pillar}の天干${decade.pillar[0]}は${god}。`]
  if (decade.pillar === day) {
    body += '自分名義の仕事や暮らしを支えるために、収入と責任の分担を具体化すると進めやすくなります。'
    basis.push(`大運と日柱が、ともに${day}。`)
  } else if (dayRelations.includes('冲')) {
    body += '暮らしや活動の条件が変わる場面では、決める権限と実際の負担を分けて話し合うことが手がかりになります。'
    basis.push(`大運の地支${branch}と日支${day[1]}に冲。`)
  } else if (dayRelations.includes('六合')) {
    body += '協力して続けることが増えたら、共有するものと次の人に引き継ぐ仕事を決めておくと進めやすくなります。'
    basis.push(`大運の地支${branch}と日支${day[1]}に六合。`)
  } else if (monthRelations.includes('冲')) {
    body += '学びや仕事を広げる過程で、どこに所属し、どんな形で活動を続けるかも見直す読みです。'
    basis.push(`大運の地支${branch}と月支${month[1]}に冲。`)
  } else if (dayRelations.includes('三合') && day[1] !== month[1] && month[1] !== branch) {
    body += '持っている技能や協力者を、企画や活動の運営にまとめるところにも力を使えます。'
    basis.push(`月支${month[1]}・日支${day[1]}・大運の地支${branch}で三合。`)
  } else {
    const hidden = mainHiddenStem(branch)
    const hiddenGod = tenGod(day[0], hidden)
    if (hiddenGod !== god && ['正印', '偏印'].includes(hiddenGod) && ['食神', '傷官'].includes(god)) {
      body += '知識や経験から大切な理由を選び、次に使う人が自分でも判断できる形にまとめるのが手がかりです。'
      basis.push(`大運の地支${branch}にある${hidden}は${hiddenGod}。`)
    }
  }
  return { pillar: decade.pillar, startDate: jst(decade.start).slice(0, 10), endDate: jst(decade.end).slice(0, 10), title, body, basis }
}

export function decadeOutlook(input: AnnualContext, lastAnnualYear: number) {
  const context = natalContext(input)
  const { year, month, day } = context?.natal ?? {}
  if (!context || !year || !month || !day) return []
  const cutoff = Date.UTC(lastAnnualYear + 1, 0, 1, -9)
  const supportedEnd = Date.UTC(2101, 0, 1, -9)
  return context.decades
    .filter(decade => decade.end > cutoff && decade.end <= supportedEnd)
    .map(decade => describeDecade(day, month, decade))
}
