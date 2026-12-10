export type PersonalManualIdentity = { mansion: string; dayPillar: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function records(value: unknown) {
  return Array.isArray(value) ? value.filter(isRecord) : []
}

function mansionName(value: unknown) {
  if (typeof value !== 'string') return undefined
  const mansion = value.trim().replace(/宿$/, '')
  return /^[昴畢觜参井鬼柳星張翼軫角亢氐房心尾箕斗女虚危室壁奎婁胃]$/.test(mansion) ? mansion : undefined
}

function dayPillarName(value: unknown) {
  if (typeof value !== 'string') return undefined
  const dayPillar = value.trim()
  const stems = '甲乙丙丁戊己庚辛壬癸'
  const branches = '子丑寅卯辰巳午未申酉戌亥'
  const stemIndex = stems.indexOf(dayPillar[0])
  const branchIndex = branches.indexOf(dayPillar[1])
  return dayPillar.length === 2 && stemIndex >= 0 && branchIndex >= 0 && stemIndex % 2 === branchIndex % 2
    ? dayPillar : undefined
}

export function personalManualIdentity(report: { cards?: unknown; chartSections?: unknown }): PersonalManualIdentity | undefined {
  const charts = records(report.chartSections).filter(section => section.owner == null || section.owner === 'self')
  const lunar = charts.find(section => section.id === 'chart-lunar')
  const fourPillars = charts.find(section => section.id === 'chart-four-pillars')
  const rows = isRecord(fourPillars?.table) ? fourPillars.table.rows : undefined
  const chartMansion = mansionName(records(lunar?.list).find(item => item.label === '本命宿')?.value)
  const chartDayPillar = dayPillarName(
    Array.isArray(rows) ? rows.find(row => Array.isArray(row) && row[0] === '日柱')?.[1] : undefined,
  )
  if (chartMansion && chartDayPillar) return { mansion: chartMansion, dayPillar: chartDayPillar }

  // The Web guest response provides the same calendar facts as card evidence.
  const evidence = records(report.cards)
    .filter(card => card.scope === 'self' && card.kind === 'essence' && !(isRecord(card.access) && card.access.locked))
    .flatMap(card => records(card.evidence))
  const mansions = new Set<string>()
  const dayPillars = new Set<string>()
  if (chartMansion) mansions.add(chartMansion)
  if (chartDayPillar) dayPillars.add(chartDayPillar)
  for (const item of evidence) {
    if (typeof item.detail !== 'string') continue
    if (item.family === '宿曜' && item.system === '宿曜' && item.detail.startsWith('宿の分類：')) {
      const mansion = mansionName(item.detail.slice('宿の分類：'.length))
      if (mansion) mansions.add(mansion)
    }
    if (item.family === '干支' && item.system === '四柱推命' && item.detail.startsWith('生まれた日の干支：')) {
      const dayPillar = dayPillarName(item.detail.slice('生まれた日の干支：'.length))
      if (dayPillar) dayPillars.add(dayPillar)
    }
  }

  const [mansion] = mansions
  const [dayPillar] = dayPillars
  if (mansions.size === 1 && dayPillars.size === 1) return { mansion, dayPillar }
}
