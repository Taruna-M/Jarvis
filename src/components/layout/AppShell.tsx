import type { ReactNode } from 'react'
import { routes, type AppRoute, type RouteGroup } from '../../app/routes'
import { useAuth } from '../../lib/authContext'

interface AppShellProps {
  activeRoute: AppRoute
  onNavigate: (route: AppRoute) => void
  children: ReactNode
}

function renderNavGroup(
  group: RouteGroup,
  label: string,
  activeRoute: AppRoute,
  onNavigate: (route: AppRoute) => void,
) {
  const items = routes.filter((item) => item.group === group)
  if (items.length === 0) {
    return null
  }

  return (
    <div className="nav-group">
      <p className="nav-label">{label}</p>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={activeRoute === item.id ? 'nav-item active' : 'nav-item'}
          onClick={() => onNavigate(item.id)}
          aria-current={activeRoute === item.id ? 'page' : undefined}
        >
          <span className="nav-index">{item.badge}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  )
}

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  const { uid, loading: authLoading, error: authError } = useAuth()

  const authLabel = authLoading
    ? 'Signing in…'
    : authError
      ? 'Auth error'
      : uid
        ? `Session ${uid.slice(0, 6)}…`
        : 'Not signed in'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">J</div>
          <div>
            <strong>Unified Context OS</strong>
            <span>Hybrid AI workspace</span>
          </div>
        </div>

        <nav aria-label="Application navigation">
          {renderNavGroup('workspace', 'Workspaces', activeRoute, onNavigate)}
          {renderNavGroup('developer', 'Developer & Testing', activeRoute, onNavigate)}
        </nav>

        <div className="sidebar-footer" title={uid ?? authError ?? undefined}>
          <span className={`status-dot ${authError ? 'error' : ''}`.trim()} />
          {authLabel}
        </div>
      </aside>

      <main className="main-area">{children}</main>
    </div>
  )
}
