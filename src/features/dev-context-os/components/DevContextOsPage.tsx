import { WorkspaceCaptureFlow } from '../../../components/shared/WorkspaceCaptureFlow'
import { WorkspaceHeader } from '../../../components/shared/WorkspaceHeader'
import { buildDevContextPrompt } from '../prompts'
import type { DevContextWorkspaceProps } from '../types'

export function DevContextOsPage({ onOpenPlayground }: DevContextWorkspaceProps) {
  return (
    <section className="workspace-content">
      <WorkspaceHeader
        eyebrow="Workspace 01"
        title="Dev Context OS"
        description="Capture technical notes, bugs, decisions, and tasks. Items are structured via Firebase Hybrid AI and saved to Firestore."
        badge={<span className="coming-soon">Firestore + Hybrid AI</span>}
      />

      <WorkspaceCaptureFlow
        workspace="dev-context"
        captureTitle="Capture Engineering Context"
        inputLabel="Technical note, bug, decision, or task"
        inputPlaceholder="e.g., App Check debug token rotates in incognito windows; persist VITE_APP_CHECK_DEBUG_TOKEN in .env.local for team dev."
        submitLabel="Structure & Save Context"
        emptyListTitle="No engineering items saved yet"
        emptyListDescription="Capture a bug, decision, task, or technical note above to structure and persist it to Firestore."
        buildPrompt={(text) => buildDevContextPrompt(text)}
        onOpenPlayground={onOpenPlayground}
      />
    </section>
  )
}
