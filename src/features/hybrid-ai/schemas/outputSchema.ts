import { Schema } from 'firebase/ai'

export interface HybridStructuredOutput {
  title: string
  category: string
  summary: string
  extractedItems: string[]
  suggestedNextAction: string
}

export const hybridOutputSchema = Schema.object({
  properties: {
    title: Schema.string({ description: 'A short, descriptive title for the response.' }),
    category: Schema.string({ description: 'A concise category label (e.g. engineering, life, design, general).' }),
    summary: Schema.string({ description: 'A clear, concise summary of the input or answer.' }),
    extractedItems: Schema.array({
      description: 'Key items, points, or entities extracted from the input.',
      items: Schema.string(),
    }),
    suggestedNextAction: Schema.string({ description: 'One concrete, actionable next step.' }),
  },
})

/**
 * Standard JSON Schema passed to Chrome Prompt API `responseConstraint`
 * for on-device structured output.
 */
export const hybridOutputJsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    category: { type: 'string' },
    summary: { type: 'string' },
    extractedItems: {
      type: 'array',
      items: { type: 'string' },
    },
    suggestedNextAction: { type: 'string' },
  },
  required: ['title', 'category', 'summary', 'extractedItems', 'suggestedNextAction'],
  additionalProperties: false,
} as const

export interface ParsedHybridOutput {
  data: HybridStructuredOutput | Record<string, unknown> | null
  isValid: boolean
  validationError: string | null
}

const REQUIRED_STRING_FIELDS = ['title', 'category', 'summary', 'suggestedNextAction'] as const

export function parseHybridOutput(rawText: string): ParsedHybridOutput {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch (err) {
    return {
      data: null,
      isValid: false,
      validationError: `Invalid JSON response: ${err instanceof Error ? err.message : 'parse error'}`,
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      data: null,
      isValid: false,
      validationError: 'Expected a JSON object matching the structured output schema.',
    }
  }

  const record = parsed as Record<string, unknown>
  const missingOrInvalid: string[] = []

  for (const field of REQUIRED_STRING_FIELDS) {
    if (typeof record[field] !== 'string' || record[field].trim() === '') {
      missingOrInvalid.push(field)
    }
  }

  if (
    !Array.isArray(record.extractedItems) ||
    !record.extractedItems.every((item) => typeof item === 'string')
  ) {
    missingOrInvalid.push('extractedItems')
  }

  if (missingOrInvalid.length > 0) {
    return {
      data: record,
      isValid: false,
      validationError: `Incomplete or invalid schema fields: ${missingOrInvalid.join(', ')}`,
    }
  }

  return {
    data: record as unknown as HybridStructuredOutput,
    isValid: true,
    validationError: null,
  }
}
