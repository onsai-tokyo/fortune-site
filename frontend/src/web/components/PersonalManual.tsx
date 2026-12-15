import { Link } from 'react-router-dom'
import { Card } from './ui'
import { IconChevron } from './icons'
import type { PersonalManualReading } from '../data/personalManual'

export default function PersonalManual({ reading }: { reading: PersonalManualReading }) {
  return <div className="grid min-w-0 gap-3 pb-7">
    {reading.overview && <Card className="px-4 py-3.5">
      <p className="m-0 break-words text-[15px] leading-[1.85] text-fl-body">{reading.overview}</p>
    </Card>}

    <Card className="divide-y divide-fl-line">
      {reading.items.map(({ label, summary, details }) => (
        <details key={label} className="group min-w-0">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-fl-moss [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium leading-relaxed">{label}</span>
              {summary && <span className="mt-0.5 block break-words text-sm leading-[1.7] text-fl-body">{summary}</span>}
            </span>
            <IconChevron size={16} className="shrink-0 text-fl-muted group-open:rotate-90" />
          </summary>
          <div className="mx-4 grid gap-2 border-t border-fl-line pb-2 pt-3">
            {details.map(({ href, label: subheading, title, body }) => (
              <div key={href}>
                {subheading && <h3 className="m-0 mb-1 text-sm font-medium">{subheading}</h3>}
                {body && <p className="m-0 break-words text-sm leading-[1.85] text-fl-body">{body}</p>}
                <Link to={href} className="inline-flex min-h-[44px] items-center text-sm font-medium text-fl-moss underline underline-offset-4">{title}を詳しく読む</Link>
              </div>
            ))}
          </div>
        </details>
      ))}
    </Card>
  </div>
}
