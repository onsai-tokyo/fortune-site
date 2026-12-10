import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CompatibilityChapters } from '../components/CompatibilityChapters'
import { SiteHeader } from '../components/SiteHeader'
import { Button, Footer, Page } from '../components/ui'
import { apiFetch } from '../data/api'
import { webBirthCalculation } from '../data/birthCalculation'
import { compatibilityChapters, type CompatibilityBasis, type CompatibilityChapter, type CompatibilityReport } from '../data/compatibilityChapters'
import type { BirthProfile, Partner } from '../data/types'
import { CoupleBirthForm } from './CoupleBirthForm'

export function CompatibilityPage() {
  const [result, setResult] = useState<{ chapters: CompatibilityChapter[]; basis?: CompatibilityBasis; relation: Partner['relation'] } | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (result) title.current?.focus()
    window.scrollTo(0, 0)
  }, [result])

  async function readCompatibility(self: BirthProfile, partner: Omit<Partner, 'id'>, signal: AbortSignal) {
    const response = await apiFetch<CompatibilityReport>('/api/guest/compatibility', {
      method: 'POST',
      signal,
      body: JSON.stringify({
        self: webBirthCalculation(self),
        partner: { birthDate: partner.birthDate, birthTime: partner.birthTime, birthplace: partner.birthPlace, gender: partner.gender },
        relationshipLabel: partner.relation,
      }),
    })
    if (signal.aborted) return
    const chapters = compatibilityChapters(response.cards ?? [])
    if (chapters.length !== 7) throw new Error('相性の7章を読み込めませんでした。')
    setResult({ chapters, basis: response.compatibilityBasis, relation: partner.relation })
  }

  return <Page>
    <SiteHeader current="compatibility" />
    <section className="fl-page-title space-y-2 px-6 pb-3 pt-8">
      <h1 ref={title} tabIndex={-1} className="m-0 text-[24px] font-medium leading-[1.55]">相性鑑定</h1>
      {result
        ? <p className="m-0 text-sm leading-relaxed text-fl-body">ふたりの関係　{result.relation}</p>
        : <p className="m-0 text-sm leading-relaxed text-fl-body">ふたりの生年月日から、関わり方や一緒に過ごすときの傾向を7章で読みます。</p>}
    </section>
    {result
      ? <section className="space-y-5 px-6 py-4">
          <CompatibilityChapters chapters={result.chapters} basis={result.basis} />
          <Button variant="secondary" onClick={() => setResult(null)}>別の相手との相性を読む</Button>
        </section>
      : <CoupleBirthForm onReadCompatibility={readCompatibility} />}
    <div className="px-6 pt-3">
      <Link to="/couple" className="inline-flex min-h-[44px] items-center text-sm text-fl-moss underline">ふたりの年表を読む</Link>
    </div>
    <Footer />
  </Page>
}
