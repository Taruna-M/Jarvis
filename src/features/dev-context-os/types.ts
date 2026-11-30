export type DevContextItemType = 'note' | 'bug' | 'decision' | 'task'

export interface DevContextEntry {
  id: string
  type: DevContextItemType
  title: string
  summary: string
  tags: string[]
  createdAt: string
}

export interface DevContextWorkspaceProps {
  onOpenPlayground?: () => void
}
