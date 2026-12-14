import { lazy, Suspense, useEffect, type MouseEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SiteHeader } from '../components/SiteHeader'
import { Button, CoconalaBanner, Card, Eyebrow, Footer, LinkButton, NatureImage, Page, SectionHeading } from '../components/ui'
import { IconChevron } from '../components/icons'
import { chapterSections } from '../data/mock'
import { images } from '../data/images'
import { remoteMode } from '../data/paymentConfig'
import { ReadingStatus } from '../components/ReadingStatus'
import { useApp } from '../state/AppState'
import { useCenterCurrent } from '../components/useCenterCurrent'
import { recordGuideReadingResult } from '../data/guideReadingMeasurement.js'
import { readingFocusPages } from '../data/readingFocus.js'
import { personalManual } from '../data/personalManual'
import type { BirthProfile, Chapter, YearReading } from '../data/types'
import type { MarriageTimingContext } from '../data/focusResults'

const PersonalManual = lazy(() => import('../components/PersonalManual'))

export type PersonalFocusReading = {
  profile: BirthProfile
  years: YearReading[]
  chapters: Chapter[]
  personaTitle: string
  context: MarriageTimingContext
  referenceYears: number[]
}

function formatBirth(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return `${y}年${m}月${d}日生まれ`
}

const periodDate = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tokyo' })

export function YouPage({ reading, onSelectYear, onReadAgain }: { reading?: PersonalFocusReading; onSelectYear?: (year: number) => void; onReadAgain?: () => void } = {}) {
  const app = useApp()
  const { profile, partners, years, chapters, personaTitle, readingsStatus, reloadReadings } = reading ? { ...app, ...reading, partners: [], readingsStatus: 'ready' as const } : app
  const focused = Boolean(reading)
  const manualIdentity = focused ? undefined : app.manualIdentity
  const yearHref = (year: number) => focused ? `/uranai/konki#year-${year}` : `/you/years/${year}`
  const openYear = (event: MouseEvent, year: number) => { if (focused && onSelectYear) { event.preventDefault(); onSelectYear(year) } }
  const { state } = useLocation()
  const yearList = [...years].sort((a, b) => a.year - b.year)
  const chapterList = chapters
  const manual = focused ? undefined : personalManual(chapterList)
  const current = yearList.find(y => y.label === '今年') ?? yearList[0]
  const hasYears = yearList.length > 0
  const partner = partners[0]
  const thisYear = reading?.context.referenceYear ?? new Date().getFullYear()
  const futureYears = yearList.filter(y => y.year > thisYear)
  const stripRef = useCenterCurrent<HTMLDivElement>(current?.year)
  const hasResult = (!remoteMode || readingsStatus === 'ready') && Boolean(current || chapterList.length)
  useEffect(() => {
    if (hasResult && !focused) recordGuideReadingResult(state?.guideReadingStartedAt)
  }, [hasResult, state, focused])
  if (remoteMode && readingsStatus !== 'ready') return <ReadingStatus loading={readingsStatus === 'loading'} />
  if (!focused && !current && !chapterList.length) return <ReadingStatus empty />
  return (
    <Page>
      <SiteHeader current="you" />

      <section className="fl-page-title flex flex-col gap-2.5 px-5 pb-2 pt-7">
        {!manualIdentity && <Eyebrow>あなたの読みもの</Eyebrow>}
        <h1 className="m-0 text-[24px] font-medium leading-[1.55]">{focused ? readingFocusPages.konki.resultHeading : manualIdentity ? 'あなたの読みもの' : personaTitle || 'あなたの読みもの'}</h1>
        {profile && <p className="fl-profile-meta m-0 text-sm text-fl-body">{formatBirth(profile.birthDate)}{profile.birthTime ? `・${profile.birthTime}・${profile.birthPlace}` : ''}</p>}
        {!focused && <p className="m-0 text-sm leading-[1.85] text-fl-body">生年月日から、あなたの性格と一年ずつの流れを読み解きます。</p>}
      </section>

      {reading && <section className="flex flex-col gap-3 px-5 pt-5" aria-label="結婚の時期の結果">
        {reading.context.status === 'agreed' && <Card className="flex flex-col gap-2 p-5">
          <h2 className="m-0 text-sm font-medium">二人の合意から見た候補年</h2>
          {reading.context.years.length > 0 ? <>
            <p className="m-0 text-xl font-medium">{reading.context.years.map(year => `${year}年`).join('・')}</p>
            <p className="m-0 text-sm leading-relaxed text-fl-body">二人で結婚を決めた日の翌日から365日間のうち、これからの日付を含む年です。</p>
          </> : <p className="m-0 text-sm leading-relaxed text-fl-body">合意からの目安期間が過ぎています。</p>}
        </Card>}
        {(reading.context.status === 'scheduled' || reading.context.status === 'married') && <Card className="flex flex-col gap-2 p-5">
          <h2 className="m-0 text-sm font-medium">{reading.context.status === 'scheduled' ? '入力した入籍予定' : '入力した入籍の記録'}</h2>
          <p className="m-0 text-xl font-medium">{reading.context.status === 'scheduled' ? `${reading.context.year}年に入籍予定`
            : reading.context.year ? `${reading.context.year}年に入籍` : '入籍済み'}</p>
        </Card>}
        {(reading.context.status === 'chart' || reading.context.status === 'agreed') && <Card className="flex flex-col gap-2 p-5">
          <h2 className="m-0 text-sm font-medium">占術から見た参考年</h2>
          {reading.referenceYears.length > 0
            ? <ul className="m-0 flex list-none flex-wrap gap-x-5 p-0">{reading.referenceYears.map(year => (
              <li key={year}><Link to={yearHref(year)} onClick={e => openYear(e, year)} className="inline-flex min-h-[44px] items-center text-lg font-medium underline underline-offset-4">{year}年</Link></li>
            ))}</ul>
            : <p className="m-0 text-sm leading-relaxed text-fl-body">表示できる参考年はありませんでした。</p>}
        </Card>}
      </section>}

      {!focused && <nav className="fl-reading-contents" aria-labelledby="contents-title">
        <div className="fl-contents-heading">
          <h2 id="contents-title">目次</h2>
          <span>{profile?.nickname ? `${profile.nickname}さんの読みもの` : 'あなたの読みもの'}</span>
        </div>
        <a href="#personality-chapters"><span>01</span><strong>{manual ? 'わたしの とりせつ' : '性格の章'}</strong><small>{manual ? `性格の${manual.chapters.length}章` : `${chapterList.length}の視点`}</small><IconChevron size={14} /></a>
        <a href="#personal-years"><span>02</span><strong>年ごとの流れ</strong><small>{hasYears ? `${yearList[0].year} — ${yearList[yearList.length - 1].year}` : '対象年なし'}</small><IconChevron size={14} /></a>
        {partner && <Link to={`/couple/${partner.id}?view=about`}><span>03</span><strong>相手について</strong><small>{partner.name}</small><IconChevron size={14} /></Link>}
        <Link to={partner ? `/couple/${partner.id}` : '/couple'}><span>{partner ? '04' : '03'}</span><strong>ふたりの年表</strong><small>{partner ? partner.name : '相手を登録する'}</small><IconChevron size={14} /></Link>
      </nav>}

      {!focused && <section id="personality-chapters" className="fl-chapters flex flex-col px-5 pb-2 pt-6">
        {manual && <section aria-label="わたしの とりせつ">
          <SectionHeading>わたしの とりせつ</SectionHeading>
          <Suspense fallback={<p role="status" className="pb-4 text-sm text-fl-body">とりせつを読み込んでいます…</p>}>
            <PersonalManual key={app.selfSourceId} reading={manual} identity={manualIdentity} />
          </Suspense>
        </section>}
        {chapterList.length > 0 && <SectionHeading detail={`${chapterList.length}の視点`}>{manual ? '性格の詳しい鑑定' : '性格の章'}</SectionHeading>}
        {chapterList.map((ch, index) => (
          <Link key={ch.id} to={`/you/chapters/${ch.id}`} className="fl-chapter-row group flex items-center gap-4 border-b border-fl-line py-5">
            <span aria-hidden="true" className="fl-chapter-number self-start pt-1 text-lg text-fl-moss">{String(index + 1).padStart(2, '0')}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="text-xs font-medium tracking-[.08em] text-fl-moss">{ch.sub}</span>
              <span className="fl-chapter-title text-[15px] font-medium leading-[1.85] group-hover:underline">{ch.title}</span>
              {(ch.sections?.[0]?.body || (!remoteMode && chapterSections[ch.id]?.[0]?.body)) && <span className="fl-chapter-preview text-[13px] leading-[1.85] text-fl-body">{(ch.sections?.[0]?.body || chapterSections[ch.id]?.[0]?.body || '').slice(0, 88)}…</span>}
            </span>
            <IconChevron size={16} className="shrink-0 text-fl-muted" />
          </Link>
        ))}
      </section>}

      {(!focused || hasYears) && <section id="personal-years" className="fl-year-section pb-2 pt-5">
        <SectionHeading detail="過去から、これからへ">年ごとの流れ</SectionHeading>
        {current ? <>
          <nav className="fl-year-navigation" aria-label="これからの年を読む">
            <Link to={yearHref(current.year)} onClick={e => openYear(e,current.year)}>{current.label === '今年' && '今年 · '}{current.year}年</Link>
            {futureYears.filter(y => y.year !== current.year).slice(0, 3).map(y => <Link key={y.year} to={yearHref(y.year)} onClick={e => openYear(e,y.year)}>{y.year === thisYear + 1 ? '来年 · ' : ''}{y.year}年 <IconChevron size={12} /></Link>)}
          </nav>
          {!futureYears.length && <p className="mx-6 mb-4 text-xs leading-relaxed text-fl-muted">来年以降の鑑定は現在取得できていません。<button type="button" onClick={() => void reloadReadings()} className="ml-1 inline-flex min-h-[44px] items-center px-2 underline">再読み込み</button></p>}
          <div ref={stripRef} className="fl-year-strip relative flex gap-2.5 overflow-x-auto px-5 pb-2">
            {yearList.map(y => {
              const on = y.year === current.year
              return (
                <Link key={y.year} to={yearHref(y.year)} onClick={e => openYear(e,y.year)} aria-current={on ? 'true' : undefined} data-current={on}
                  className={`flex min-h-[108px] w-[132px] shrink-0 flex-col gap-1.5 rounded-2xl p-3.5 ${on ? 'bg-fl-ink text-white' : 'border border-fl-line bg-white'}`}>
                  <span className={`text-xs ${on ? 'text-fl-line' : 'text-fl-muted'}`}>{y.year}{y.label ? `・${y.label}` : ''}</span>
                  <span className="text-sm font-medium leading-normal">{y.title}</span>
                </Link>
              )
            })}
          </div>
        </> : <p className="mx-6 text-sm leading-relaxed text-fl-body">表示できる年ごとの鑑定はありません。</p>}
      </section>}

      {current && <section className="px-5 pb-2 pt-5">
        <Card className="fl-year-feature flex flex-col gap-3 p-5">
          <NatureImage src={images.nature.pampas} className="h-[132px] rounded-xl" />
          <div className="fl-feature-meta flex items-center justify-between gap-3">
            <span className="text-xs font-medium tracking-[0.15em] text-fl-moss">{current.year}年のあなた</span>
            <span className="flex items-center gap-2 text-xs text-fl-muted">{current.label}</span>
          </div>
          <h2 className="m-0 text-[19px] font-medium leading-relaxed">{current.title}</h2>
          <p className="m-0 text-sm leading-[1.85] text-fl-body">{current.summary}</p>
          <div className="flex gap-2.5 pt-1">
            <Link to={yearHref(current.year)} onClick={e => openYear(e,current.year)} className="flex min-h-[46px] flex-1 items-center justify-center rounded-[14px] border border-fl-line text-sm font-medium">続きを読む</Link>
          </div>
        </Card>
      </section>}

      {!focused && app.decades.length > 0 && <section className="px-5 pb-2 pt-6" aria-labelledby="decade-flow-heading">
        <h2 id="decade-flow-heading" className="mb-3 text-lg font-medium">年表の先の流れ（大運）</h2>
        <div className="divide-y divide-fl-line rounded-2xl border border-fl-line bg-white px-4">
          {app.decades.map(decade => (
            <details key={decade.startDate} className="py-4">
              <summary className="cursor-pointer text-sm font-medium leading-relaxed">
                <span className="mr-2 text-xs text-fl-muted">{decade.startDate.slice(0, 4)}〜{decade.endDate.slice(0, 4)}年</span>
                <span className="mr-2 text-fl-moss">{decade.pillar}</span>{decade.title}
              </summary>
              <p className="mb-1 mt-2 text-xs text-fl-muted">{periodDate.format(new Date(decade.startDate))}から{periodDate.format(new Date(decade.endDate))}の切り替えまで</p>
              <p className="m-0 text-sm leading-relaxed text-fl-body">{decade.body}</p>
              {decade.basis.length > 0 && <p className="mb-0 mt-2 text-xs leading-relaxed text-fl-muted">{decade.basis.join(' ')}</p>}
            </details>
          ))}
        </div>
      </section>}

      {!focused && <section className="px-5 pt-6">
        <Link to="/couple" className="flex items-center gap-3.5 rounded-card bg-fl-cream p-[18px]">
          <span className="flex flex-1 flex-col gap-1">
            <span className="text-[15px] font-medium">相性・相手との年表はこちら</span>
            <span className="text-[13px] text-fl-body">{partner ? 'あなたの年と、ふたりの年を見比べる' : '相手を登録すると、ふたりの関係の流れが読めます'}</span>
          </span>
          <IconChevron size={18} />
        </Link>
      </section>}
      {focused && <section className="px-5 pt-6"><Button variant="secondary" onClick={onReadAgain}>入力し直して、もう一度占う</Button><LinkButton to={readingFocusPages.konki.guide} variant="secondary" reloadDocument>詳しい婚期の見方を読む</LinkButton></section>}

      <CoconalaBanner position="self_result" className="px-5 pt-6" />
      <Footer />
    </Page>
  )
}
