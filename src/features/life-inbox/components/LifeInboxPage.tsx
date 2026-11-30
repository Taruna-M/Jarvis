import { WorkspaceCaptureFlow } from '../../../components/shared/WorkspaceCaptureFlow'
import { WorkspaceHeader } from '../../../components/shared/WorkspaceHeader'
import { buildLifeInboxPrompt } from '../prompts'
import type { LifeInboxWorkspaceProps } from '../types'

export function LifeInboxPage({ onOpenPlayground }: LifeInboxWorkspaceProps) {
  return (
    <section className="workspace-content">
      <WorkspaceHeader
        eyebrow="Workspace 02"
        title="Life Inbox"
        description="Capture everyday notes, links, reminders, and screenshots. Structured results are saved to Firestore."
        badge={<span className="coming-soon">Firestore + Hybrid AI</span>}
      />

      <WorkspaceCaptureFlow
        workspace="life-inbox"
        captureTitle="Capture to Life Inbox"
        inputLabel="Note, link, reminder, or context"
        inputPlaceholder="e.g., Dentist appointment moved to Thursday at 4:30 PM; bring insurance card and confirm parking."
        submitLabel="Extract & Save to Inbox"
        allowImage
        emptyListTitle="Your Life Inbox is empty"
        emptyListDescription="Capture a note or upload a JPEG/PNG screenshot above to extract actionable items and save them to Firestore."
        buildPrompt={buildLifeInboxPrompt}
        onOpenPlayground={onOpenPlayground}
      />
    </section>
  )
}
