import type { InferenceMode } from 'firebase/ai'
import { inferenceModes } from '../../features/hybrid-ai/services/model'

interface Props {
  value: InferenceMode
  onChange: (mode: InferenceMode) => void
}

export function InferenceModeSelector({ value, onChange }: Props) {
  return (
    <label className="field">
      <span>Inference mode</span>
      <select value={value} onChange={(event) => onChange(event.target.value as InferenceMode)}>
        {inferenceModes.map((mode) => (
          <option key={mode.value} value={mode.value}>{mode.label}</option>
        ))}
      </select>
      <small>{inferenceModes.find((mode) => mode.value === value)?.description}</small>
    </label>
  )
}
