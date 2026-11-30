import { getGenerativeModel, InferenceMode } from 'firebase/ai'
import type { InferenceMode as InferenceModeType } from 'firebase/ai'
import { ai } from '../../../lib/firebase'
import { hybridOutputJsonSchema, hybridOutputSchema } from '../schemas/outputSchema'
import type { DeviceModelAvailability, HybridSchemaOverride } from '../types'

interface ChromeLanguageModelGlobal {
  availability?: (options?: {
    expectedInputs?: Array<{ type: 'text' | 'image' | 'audio'; languages?: string[] }>
    expectedOutputs?: Array<{ type: 'text'; languages?: string[] }>
  }) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
}

export function createHybridModel(
  mode: InferenceModeType,
  schemaOverride?: HybridSchemaOverride,
) {
  return getGenerativeModel(ai, {
    mode,
    onDeviceParams: {
      promptOptions: {
        responseConstraint:
          schemaOverride?.onDeviceJsonSchema ?? hybridOutputJsonSchema,
      },
    },
    inCloudParams: {
      model: 'gemini-3.5-flash-lite',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: schemaOverride?.cloudSchema ?? hybridOutputSchema,
        temperature: 0.3,
      },
    },
  })
}

export async function getDeviceModelAvailability(
  includeImageInput = false,
): Promise<DeviceModelAvailability> {
  const languageModel = (globalThis as { LanguageModel?: ChromeLanguageModelGlobal })
    .LanguageModel

  if (!languageModel || typeof languageModel.availability !== 'function') {
    return 'unsupported'
  }

  try {
    const expectedInputs: Array<{ type: 'text' | 'image'; languages?: string[] }> = [
      { type: 'text', languages: ['en'] },
    ]
    if (includeImageInput) {
      expectedInputs.push({ type: 'image' })
    }

    return await languageModel.availability({
      expectedInputs,
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    })
  } catch {
    return 'unavailable'
  }
}

export const inferenceModes: Array<{
  value: InferenceModeType
  label: string
  description: string
}> = [
  {
    value: InferenceMode.PREFER_ON_DEVICE,
    label: 'Prefer on-device',
    description: 'Use Chrome Prompt API first, with SDK cloud fallback.',
  },
  {
    value: InferenceMode.ONLY_ON_DEVICE,
    label: 'On-device only',
    description: 'Require Chrome on-device model; fail if unavailable.',
  },
  {
    value: InferenceMode.PREFER_IN_CLOUD,
    label: 'Prefer in cloud',
    description: 'Use cloud Gemini first, with on-device fallback.',
  },
  {
    value: InferenceMode.ONLY_IN_CLOUD,
    label: 'Cloud only',
    description: 'Always run in cloud Gemini; never use on-device.',
  },
]
