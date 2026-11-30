import type { ReactNode } from 'react'

interface SectionCardProps {
  title: string
  meta?: ReactNode
  children: ReactNode
  className?: string
}

export function SectionCard({
  title,
  meta,
  children,
  className = '',
}: SectionCardProps) {
  return (
    <section className={`panel section-card ${className}`.trim()}>
      <div className="section-card-header">
        <h2>{title}</h2>
        {meta && <div className="section-card-meta">{meta}</div>}
      </div>
      <div className="section-card-body">{children}</div>
    </section>
  )
}
