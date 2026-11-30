import type { ReactNode } from 'react'

interface WorkspaceHeaderProps {
  eyebrow: string
  title: string
  description?: string
  badge?: ReactNode
}

export function WorkspaceHeader({
  eyebrow,
  title,
  description,
  badge,
}: WorkspaceHeaderProps) {
  return (
    <header className="workspace-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="workspace-description">{description}</p>}
      </div>
      {badge && <div className="header-badges">{badge}</div>}
    </header>
  )
}
