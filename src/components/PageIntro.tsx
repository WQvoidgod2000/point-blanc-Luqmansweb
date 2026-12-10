import type { ReactNode } from 'react'
import { RevealHeading } from './RevealHeading'

export function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: ReactNode; description: string }) {
  return (
    <div className="page-intro">
      <p className="eyebrow"><span className="eyebrow-line" /> {eyebrow}</p>
      <RevealHeading as="h1">{title}</RevealHeading>
      <p className="page-lede">{description}</p>
    </div>
  )
}
