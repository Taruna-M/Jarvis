import type { InferenceMode, InferenceSource, Schema } from 'firebase/ai'
import type { HybridStructuredOutput } from './schemas/outputSchema'

export type { InferenceMode, InferenceSource }

export type DeviceModelAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'unsupported'

export interface HybridSchemaOverride {
  cloudSchema: Schema
  onDeviceJsonSchema: Record<string, unknown>
}

export interface ParsedInferencePayload {
  data: unknown
  isValid: boolean
  validationError: string | null
}

export interface InferenceRequestOptions {
  prompt: string
  mode: InferenceMode
  image?: File | null
  onDownloadProgress?: (progress: number) => void
  schemaOverride?: HybridSchemaOverride
  parseResponse?: (rawText: string) => ParsedInferencePayload
}

export interface InferenceResult {
  text: string
  json: HybridStructuredOutput | Record<string, unknown> | null
  isValidJson: boolean
  validationError: string | null
  source: InferenceSource | 'unknown'
  mode: InferenceMode
  usedFallback: boolean
  elapsedMs: number
}
