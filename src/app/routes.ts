export type AppRoute = 'dev-context' | 'life-inbox' | 'real-life-design' | 'hybrid-ai'

export type RouteGroup = 'workspace' | 'developer'

export interface RouteItem {
  id: AppRoute
  label: string
  shortLabel: string
  badge: string
  group: RouteGroup
}

export const DEFAULT_ROUTE: AppRoute = 'dev-context'

export const routes: RouteItem[] = [
  {
    id: 'dev-context',
    label: 'Dev Context OS',
    shortLabel: 'Dev OS',
    badge: '1',
    group: 'workspace',
  },
  {
    id: 'life-inbox',
    label: 'Life Inbox',
    shortLabel: 'Life',
    badge: '2',
    group: 'workspace',
  },
  {
    id: 'real-life-design',
    label: 'Real Life → UI Design',
    shortLabel: 'Design',
    badge: '3',
    group: 'workspace',
  },
  {
    id: 'hybrid-ai',
    label: 'Hybrid AI Playground',
    shortLabel: 'Playground',
    badge: 'AI',
    group: 'developer',
  },
]

const VALID_ROUTES = new Set<string>(routes.map((item) => item.id))

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '')
  return VALID_ROUTES.has(cleaned) ? (cleaned as AppRoute) : DEFAULT_ROUTE
}
