export type LifeInboxItemKind = 'note' | 'link' | 'screenshot' | 'document'

export interface LifeInboxEntry {
  id: string
  kind: LifeInboxItemKind
  title: string
  summary: string
  followUpAt?: string
  createdAt: string
}

export interface LifeInboxWorkspaceProps {
  onOpenPlayground?: () => void
}
