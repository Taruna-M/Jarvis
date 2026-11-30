import type { InferenceSource } from 'firebase/ai'

interface Props {
  source: InferenceSource | 'unknown'
  usedFallback?: boolean
  failedLocalOnly?: boolean
}

export function InferenceBadge({
  source,
  usedFallback = false,
  failedLocalOnly = false,
}: Props) {
  if (failedLocalOnly) {
    return (
      <span className="inference-badge failed_local">
        <span className="status-dot" />
        Local-only failed
      </span>
    )
  }

  const baseLabel =
    source === 'on_device'
      ? 'On-device'
      : source === 'in_cloud'
        ? 'In cloud'
        : 'Source unknown'

  const label = usedFallback ? `${baseLabel} (fallback)` : baseLabel
  const badgeClass = usedFallback ? `${source} fallback` : source

  return (
    <span className={`inference-badge ${badgeClass}`}>
      <span className="status-dot" />
      {label}
    </span>
  )
}
