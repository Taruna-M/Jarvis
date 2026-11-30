import { InferenceMode, InferenceSource } from 'firebase/ai'
import type { Part } from 'firebase/ai'
import { createHybridModel } from './model'
import { parseHybridOutput } from '../schemas/outputSchema'
import type { InferenceRequestOptions, InferenceResult } from '../types'

const SUPPORTED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png'])

async function fileToGenerativePart(file: File): Promise<Part> {
  if (!SUPPORTED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported image type "${file.type || 'unknown'}". Only JPEG and PNG images are supported.`,
    )
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Failed to read image file.'))
        return
      }
      const commaIndex = reader.result.indexOf(',')
      resolve(commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result)
    }
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })

  return {
    type: 'inlineData',
    inlineData: {
      data: base64Data,
      mimeType: file.type,
    },
  }
}

export async function runHybridInference({
  prompt,
  mode,
  image,
  onDownloadProgress,
  schemaOverride,
  parseResponse,
}: InferenceRequestOptions): Promise<InferenceResult> {
  const startedAt = performance.now()
  const model = createHybridModel(mode, schemaOverride)

  if (mode === InferenceMode.ONLY_ON_DEVICE) {
    await model.initializeDeviceModel(onDownloadProgress)
  } else if (mode !== InferenceMode.ONLY_IN_CLOUD) {
    void model.initializeDeviceModel(onDownloadProgress)
  }

  const requestInput: string | Array<string | Part> = image
    ? [prompt, await fileToGenerativePart(image)]
    : prompt

  const result = await model.generateContent(requestInput)
  const source = result.response.inferenceSource ?? 'unknown'

  if (mode === InferenceMode.ONLY_ON_DEVICE && source !== InferenceSource.ON_DEVICE) {
    throw new Error(
      `ONLY_ON_DEVICE requested, but SDK did not confirm on-device execution (reported: ${source}).`,
    )
  }

  const text = result.response.text()
  const parsed = parseResponse ? parseResponse(text) : parseHybridOutput(text)

  const usedFallback =
    (mode === InferenceMode.PREFER_ON_DEVICE && source === InferenceSource.IN_CLOUD) ||
    (mode === InferenceMode.PREFER_IN_CLOUD && source === InferenceSource.ON_DEVICE)

  return {
    text,
    json: (parsed.data as InferenceResult['json']) ?? null,
    isValidJson: parsed.isValid,
    validationError: parsed.validationError,
    source,
    mode,
    usedFallback,
    elapsedMs: Math.round(performance.now() - startedAt),
  }
}
