import { Schema } from 'firebase/ai'
import type { HybridSchemaOverride, ParsedInferencePayload } from '../../hybrid-ai/types'
import type {
  BorderDescriptor,
  BoundingBox,
  DesignElement,
  DesignExtractionOutput,
  GradientDescriptor,
  GradientStop,
  ImageDimensions,
  ShadowDescriptor,
  TypographyDescriptor,
} from '../types'

// ── Shared bounding-box sub-schema ────────────────────────────────────────────

const boundingBoxSchema = Schema.object({
  properties: {
    x: Schema.number({ description: 'Top-left X coordinate.' }),
    y: Schema.number({ description: 'Top-left Y coordinate.' }),
    width: Schema.number({ description: 'Box width.' }),
    height: Schema.number({ description: 'Box height.' }),
  },
})

// ── Cloud (Firebase AI) schema ────────────────────────────────────────────────

export const designExtractionSchema = Schema.object({
  properties: {
    title: Schema.string({ description: 'Concise title describing the photographed subject or interface.' }),
    category: Schema.string({ description: 'Design domain category (e.g. lighting, hardware, ui-screen, packaging, furniture).' }),
    summary: Schema.string({ description: 'Overall visual composition, lighting, and design summary.' }),
    imageDimensions: Schema.object({
      properties: {
        width: Schema.integer({ description: 'Original image width in pixels.' }),
        height: Schema.integer({ description: 'Original image height in pixels.' }),
      },
    }),
    extractedItems: Schema.array({
      description: 'Distinct visual elements localized in the image.',
      items: Schema.object({
        properties: {
          id: Schema.string({ description: 'Unique slug or ID for this element (e.g. elem_1).' }),
          name: Schema.string({ description: 'Human-readable element name (e.g. Brass outer frame).' }),
          category: Schema.string({ description: 'Element role/category (e.g. frame, diffuser, cord, control, typography).' }),
          description: Schema.string({ description: 'Concise visual and structural description.' }),
          boundingBox: boundingBoxSchema,
          normalizedBoundingBox: boundingBoxSchema,
          confidence: Schema.number({ description: 'Localization confidence score between 0 and 1.' }),
          colors: Schema.array({ description: 'Dominant HEX color values (e.g. #C29B38).', items: Schema.string() }),
          shape: Schema.string({ description: 'Primary geometric or silhouette form.' }),
          material: Schema.string({ description: 'Estimated material (e.g. brushed brass, frosted glass).' }),
          texture: Schema.string({ description: 'Surface finish or texture (e.g. matte, satin, ribbed).' }),
          designApplications: Schema.array({ description: 'Potential UI/product design uses.', items: Schema.string() }),

          // CSS-renderable structured fields
          backgroundColor: Schema.string({ description: 'Dominant background color as HEX. Only when clearly distinct from foreground.' }),
          foregroundColor: Schema.string({ description: 'Dominant foreground/surface color as HEX. Omit if same as first colors entry.' }),
          gradient: Schema.object({
            description: 'Gradient on the element surface — only if a genuine color transition is visually present. Never infer from reflectivity alone.',
            properties: {
              type: Schema.string({ description: '"linear" or "radial".' }),
              angle: Schema.number({ description: 'Angle in degrees for linear gradients (e.g. 135).' }),
              directionKeyword: Schema.string({ description: 'CSS direction keyword if no precise angle (e.g. "to bottom right").' }),
              stops: Schema.array({
                description: 'Color stops in gradient order.',
                items: Schema.object({
                  properties: {
                    color: Schema.string({ description: 'HEX color at this stop.' }),
                    position: Schema.number({ description: 'Position 0–100 (percentage). Omit for evenly spaced stops.' }),
                  },
                  optionalProperties: ['position'],
                }),
              }),
            },
            optionalProperties: ['angle', 'directionKeyword'],
          }),
          border: Schema.object({
            description: 'Border/edge — only when a visible border or frame is present.',
            properties: {
              width: Schema.number({ description: 'Border width in px.' }),
              style: Schema.string({ description: '"solid", "dashed", "dotted", "double", or "none".' }),
              color: Schema.string({ description: 'Border color as HEX.' }),
              radius: Schema.number({ description: 'Corner radius in px. Omit for rectangular elements.' }),
            },
            optionalProperties: ['width', 'style', 'color', 'radius'],
          }),
          shadow: Schema.object({
            description: 'Drop or inner shadow — only when clearly visible.',
            properties: {
              x: Schema.number({ description: 'Horizontal offset in px.' }),
              y: Schema.number({ description: 'Vertical offset in px.' }),
              blur: Schema.number({ description: 'Blur radius in px.' }),
              spread: Schema.number({ description: 'Spread radius in px.' }),
              color: Schema.string({ description: 'Shadow color as HEX or rgba string.' }),
              inset: Schema.boolean({ description: 'True for inner shadows.' }),
            },
            optionalProperties: ['x', 'y', 'blur', 'spread', 'color', 'inset'],
          }),
          opacity: Schema.number({ description: 'Approximate opacity 0–1 for translucent elements. Omit for fully opaque elements.' }),
          typography: Schema.object({
            description: 'Typography — only when this element contains legible text.',
            properties: {
              fontFamilyCategory: Schema.string({ description: '"serif", "sans-serif", "monospace", "display", or "handwriting".' }),
              fontWeight: Schema.number({ description: 'Numeric font weight (e.g. 400, 700).' }),
              fontSize: Schema.number({ description: 'Approximate font size in px.' }),
              color: Schema.string({ description: 'Text color as HEX.' }),
            },
            optionalProperties: ['fontFamilyCategory', 'fontWeight', 'fontSize', 'color'],
          }),
        },
        optionalProperties: [
          'confidence',
          'backgroundColor',
          'foregroundColor',
          'gradient',
          'border',
          'shadow',
          'opacity',
          'typography',
        ],
      }),
    }),
    suggestedNextAction: Schema.string({ description: 'Concrete next step for using these extracted elements in a design system.' }),
  },
})

// ── On-device (JSON Schema) ───────────────────────────────────────────────────

const boundingBoxJsonSchema = {
  type: 'object',
  properties: {
    x: { type: 'number' },
    y: { type: 'number' },
    width: { type: 'number' },
    height: { type: 'number' },
  },
  required: ['x', 'y', 'width', 'height'],
  additionalProperties: false,
}

const gradientStopJsonSchema = {
  type: 'object',
  properties: {
    color: { type: 'string' },
    position: { type: 'number', minimum: 0, maximum: 100 },
  },
  required: ['color'],
  additionalProperties: false,
}

const gradientJsonSchema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['linear', 'radial'] },
    angle: { type: 'number' },
    directionKeyword: { type: 'string' },
    stops: { type: 'array', items: gradientStopJsonSchema },
  },
  required: ['type', 'stops'],
  additionalProperties: false,
}

const borderJsonSchema = {
  type: 'object',
  properties: {
    width: { type: 'number', minimum: 0 },
    style: { type: 'string', enum: ['solid', 'dashed', 'dotted', 'double', 'none'] },
    color: { type: 'string' },
    radius: { type: 'number', minimum: 0 },
  },
  additionalProperties: false,
}

const shadowJsonSchema = {
  type: 'object',
  properties: {
    x: { type: 'number' },
    y: { type: 'number' },
    blur: { type: 'number', minimum: 0 },
    spread: { type: 'number' },
    color: { type: 'string' },
    inset: { type: 'boolean' },
  },
  additionalProperties: false,
}

const typographyJsonSchema = {
  type: 'object',
  properties: {
    fontFamilyCategory: { type: 'string', enum: ['serif', 'sans-serif', 'monospace', 'display', 'handwriting'] },
    fontWeight: { type: 'number' },
    fontSize: { type: 'number', minimum: 0 },
    color: { type: 'string' },
  },
  additionalProperties: false,
}

export const designExtractionJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    category: { type: 'string' },
    summary: { type: 'string' },
    imageDimensions: {
      type: 'object',
      properties: {
        width: { type: 'number' },
        height: { type: 'number' },
      },
      required: ['width', 'height'],
      additionalProperties: false,
    },
    extractedItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          category: { type: 'string' },
          description: { type: 'string' },
          boundingBox: boundingBoxJsonSchema,
          normalizedBoundingBox: boundingBoxJsonSchema,
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          colors: { type: 'array', items: { type: 'string' } },
          shape: { type: 'string' },
          material: { type: 'string' },
          texture: { type: 'string' },
          designApplications: { type: 'array', items: { type: 'string' } },
          backgroundColor: { type: 'string' },
          foregroundColor: { type: 'string' },
          gradient: gradientJsonSchema,
          border: borderJsonSchema,
          shadow: shadowJsonSchema,
          opacity: { type: 'number', minimum: 0, maximum: 1 },
          typography: typographyJsonSchema,
        },
        required: [
          'id',
          'name',
          'category',
          'description',
          'boundingBox',
          'normalizedBoundingBox',
          'colors',
          'shape',
          'material',
          'texture',
          'designApplications',
        ],
        additionalProperties: false,
      },
    },
    suggestedNextAction: { type: 'string' },
  },
  required: [
    'title',
    'category',
    'summary',
    'imageDimensions',
    'extractedItems',
    'suggestedNextAction',
  ],
  additionalProperties: false,
}

export const designSchemaOverride: HybridSchemaOverride = {
  cloudSchema: designExtractionSchema,
  onDeviceJsonSchema: designExtractionJsonSchema,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function isFiniteBox(raw: unknown): raw is BoundingBox {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false
  }
  const box = raw as Record<string, unknown>
  return (
    typeof box.x === 'number' &&
    Number.isFinite(box.x) &&
    typeof box.y === 'number' &&
    Number.isFinite(box.y) &&
    typeof box.width === 'number' &&
    Number.isFinite(box.width) &&
    box.width > 0 &&
    typeof box.height === 'number' &&
    Number.isFinite(box.height) &&
    box.height > 0
  )
}

function clampNormalizedBox(box: BoundingBox): BoundingBox | null {
  const x = clamp(box.x, 0, 1)
  const y = clamp(box.y, 0, 1)
  const width = clamp(box.width, 0, 1 - x)
  const height = clamp(box.height, 0, 1 - y)
  if (width <= 0 || height <= 0) {
    return null
  }
  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    width: Number(width.toFixed(4)),
    height: Number(height.toFixed(4)),
  }
}

function clampPixelBox(box: BoundingBox, dims: ImageDimensions): BoundingBox | null {
  if (dims.width <= 0 || dims.height <= 0) {
    return null
  }
  const x = clamp(box.x, 0, dims.width)
  const y = clamp(box.y, 0, dims.height)
  const width = clamp(box.width, 0, dims.width - x)
  const height = clamp(box.height, 0, dims.height - y)
  if (width <= 0 || height <= 0) {
    return null
  }
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  }
}

function looksNormalizedBox(box: BoundingBox): boolean {
  return (
    box.x >= -0.05 &&
    box.y >= -0.05 &&
    box.x <= 1.05 &&
    box.y <= 1.05 &&
    box.width >= 0 &&
    box.width <= 1.05 &&
    box.height >= 0 &&
    box.height <= 1.05
  )
}

function normalizedDistance(a: BoundingBox, b: BoundingBox): number {
  return Math.max(
    Math.abs(a.x - b.x),
    Math.abs(a.y - b.y),
    Math.abs(a.width - b.width),
    Math.abs(a.height - b.height),
  )
}

function pixelBoxToNormalized(box: BoundingBox, reference: ImageDimensions): BoundingBox | null {
  if (reference.width <= 0 || reference.height <= 0) {
    return null
  }

  return clampNormalizedBox({
    x: box.x / reference.width,
    y: box.y / reference.height,
    width: box.width / reference.width,
    height: box.height / reference.height,
  })
}

function resolveBounds(
  rawBox: unknown,
  rawNormalized: unknown,
  actualDims: ImageDimensions,
  pixelReferenceDims: ImageDimensions,
): { boundingBox: BoundingBox | null; normalizedBoundingBox: BoundingBox | null } {
  const normalizedCandidate =
    isFiniteBox(rawNormalized) && looksNormalizedBox(rawNormalized)
      ? clampNormalizedBox(rawNormalized)
      : null

  const hasPixel = isFiniteBox(rawBox)
  const pixelCandidates: BoundingBox[] = []

  // Gemini Vision models return bounding boxes on a 0-1000 scale.
  // We detect this by checking if any coordinate exceeds the 0-1 range
  // but stays within the 0-1000 range, and convert accordingly.
  const GEMINI_SCALE = 1000

  if (hasPixel && looksNormalizedBox(rawBox)) {
    // Values are already in 0-1 range — use directly
    const asNormalized = clampNormalizedBox(rawBox)
    if (asNormalized) {
      pixelCandidates.push(asNormalized)
    }
  } else if (hasPixel) {
    const rawB = rawBox as BoundingBox
    const maxCoord = Math.max(rawB.x + rawB.width, rawB.y + rawB.height)

    // Heuristic: if values look like they come from a 0-1000 scale
    // (max coord ≤ 1100 to allow slight overflows) prefer that interpretation
    const looksGeminiScale =
      maxCoord > 1.05 &&
      maxCoord <= 1100 &&
      rawB.x >= 0 &&
      rawB.y >= 0

    const references = looksGeminiScale
      ? [
          { width: GEMINI_SCALE, height: GEMINI_SCALE },
          pixelReferenceDims,
          actualDims,
        ]
      : [
          pixelReferenceDims,
          actualDims,
          { width: pixelReferenceDims.height, height: pixelReferenceDims.width },
          { width: actualDims.height, height: actualDims.width },
          // Also try 1000-scale as a fallback for pixel coordinates
          { width: GEMINI_SCALE, height: GEMINI_SCALE },
        ]

    for (const reference of references) {
      const candidate = pixelBoxToNormalized(rawBox, reference)
      if (candidate) {
        pixelCandidates.push(candidate)
      }
    }
  }

  let normalizedBoundingBox: BoundingBox | null = normalizedCandidate

  if (pixelCandidates.length > 0) {
    const closestPixelCandidate = normalizedCandidate
      ? pixelCandidates.reduce((closest, candidate) => {
          const closestDistance = normalizedDistance(normalizedCandidate, closest)
          const candidateDistance = normalizedDistance(normalizedCandidate, candidate)
          return candidateDistance < closestDistance ? candidate : closest
        }, pixelCandidates[0])
      : pixelCandidates[0]

    if (!normalizedCandidate) {
      normalizedBoundingBox = closestPixelCandidate
    } else {
      const disagreement = normalizedDistance(normalizedCandidate, closestPixelCandidate)
      normalizedBoundingBox = disagreement <= 0.04
        ? normalizedCandidate
        : closestPixelCandidate
    }
  }

  if (!normalizedBoundingBox) {
    return { boundingBox: null, normalizedBoundingBox: null }
  }

  const boundingBox =
    actualDims.width > 0 && actualDims.height > 0
      ? clampPixelBox(
          {
            x: normalizedBoundingBox.x * actualDims.width,
            y: normalizedBoundingBox.y * actualDims.height,
            width: normalizedBoundingBox.width * actualDims.width,
            height: normalizedBoundingBox.height * actualDims.height,
          },
          actualDims,
        )
      : null

  return { boundingBox, normalizedBoundingBox }
}

function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => entry.trim())
      .filter(Boolean)
  }
  if (typeof value === 'string' && value.trim()) {
    return [value.trim()]
  }
  return []
}

function normalizeHexColors(value: unknown): string[] {
  const hexPattern = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
  return normalizeStringArray(value)
    .map((entry) => (entry.startsWith('#') ? entry : `#${entry}`))
    .filter((entry) => hexPattern.test(entry))
    .map((entry) => entry.toUpperCase())
}

/** Validate and normalize a single HEX color string. Returns undefined if invalid. */
function normalizeHexColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const hex = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)
    ? hex.toUpperCase()
    : undefined
}

/** Normalize a shadow color string (HEX or rgba). */
function normalizeShadowColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (/^rgba?\s*\(/.test(trimmed)) return trimmed
  return normalizeHexColor(trimmed)
}

function parseGradient(raw: unknown): GradientDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const type = r.type === 'radial' ? 'radial' : 'linear'

  if (!Array.isArray(r.stops) || r.stops.length < 2) return undefined

  const stops: GradientStop[] = []
  for (const s of r.stops) {
    if (!s || typeof s !== 'object') continue
    const color = normalizeHexColor((s as Record<string, unknown>).color)
    if (!color) continue
    const posRaw = (s as Record<string, unknown>).position
    const position =
      typeof posRaw === 'number' && Number.isFinite(posRaw)
        ? Math.round(clamp(posRaw, 0, 100))
        : undefined
    stops.push({ color, ...(position !== undefined ? { position } : {}) })
  }
  if (stops.length < 2) return undefined

  const angle =
    typeof r.angle === 'number' && Number.isFinite(r.angle)
      ? Math.round(r.angle)
      : undefined
  const directionKeyword =
    typeof r.directionKeyword === 'string' && r.directionKeyword.trim()
      ? r.directionKeyword.trim()
      : undefined

  return {
    type,
    stops,
    ...(angle !== undefined ? { angle } : {}),
    ...(directionKeyword !== undefined ? { directionKeyword } : {}),
  }
}

function parseBorder(raw: unknown): BorderDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>

  const width =
    typeof r.width === 'number' && Number.isFinite(r.width) && r.width >= 0
      ? r.width
      : undefined
  const validStyles = new Set(['solid', 'dashed', 'dotted', 'double', 'none'])
  const style =
    typeof r.style === 'string' && validStyles.has(r.style)
      ? (r.style as BorderDescriptor['style'])
      : undefined
  const color = normalizeHexColor(r.color)
  const radius =
    typeof r.radius === 'number' && Number.isFinite(r.radius) && r.radius >= 0
      ? r.radius
      : undefined

  if (width === undefined && style === undefined && color === undefined && radius === undefined) {
    return undefined
  }

  return {
    ...(width !== undefined ? { width } : {}),
    ...(style !== undefined ? { style } : {}),
    ...(color !== undefined ? { color } : {}),
    ...(radius !== undefined ? { radius } : {}),
  }
}

function parseShadow(raw: unknown): ShadowDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>

  const finiteOrUndefined = (v: unknown): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) ? v : undefined

  const x = finiteOrUndefined(r.x)
  const y = finiteOrUndefined(r.y)
  const blur = finiteOrUndefined(r.blur)
  const spread = finiteOrUndefined(r.spread)
  const color = normalizeShadowColor(r.color)
  const inset = typeof r.inset === 'boolean' ? r.inset : undefined

  if (x === undefined && y === undefined && blur === undefined && color === undefined) {
    return undefined
  }

  return {
    ...(x !== undefined ? { x } : {}),
    ...(y !== undefined ? { y } : {}),
    ...(blur !== undefined ? { blur } : {}),
    ...(spread !== undefined ? { spread } : {}),
    ...(color !== undefined ? { color } : {}),
    ...(inset !== undefined ? { inset } : {}),
  }
}

function parseTypography(raw: unknown): TypographyDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>

  const validCategories = new Set(['serif', 'sans-serif', 'monospace', 'display', 'handwriting'])
  const fontFamilyCategory =
    typeof r.fontFamilyCategory === 'string' && validCategories.has(r.fontFamilyCategory)
      ? (r.fontFamilyCategory as TypographyDescriptor['fontFamilyCategory'])
      : undefined
  const fontWeight =
    typeof r.fontWeight === 'number' && Number.isFinite(r.fontWeight) && r.fontWeight > 0
      ? Math.round(r.fontWeight)
      : undefined
  const fontSize =
    typeof r.fontSize === 'number' && Number.isFinite(r.fontSize) && r.fontSize > 0
      ? r.fontSize
      : undefined
  const color = normalizeHexColor(r.color)

  if (fontFamilyCategory === undefined && fontWeight === undefined && fontSize === undefined && color === undefined) {
    return undefined
  }

  return {
    ...(fontFamilyCategory !== undefined ? { fontFamilyCategory } : {}),
    ...(fontWeight !== undefined ? { fontWeight } : {}),
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(color !== undefined ? { color } : {}),
  }
}

// ── Main parser ───────────────────────────────────────────────────────────────

export function parseDesignExtractionOutput(
  rawText: string,
  actualDimensions?: ImageDimensions,
): ParsedInferencePayload {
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
      validationError: 'Expected a JSON object matching the design extraction schema.',
    }
  }

  const record = parsed as Record<string, unknown>
  const rawDims = record.imageDimensions as Record<string, unknown> | undefined
  const reportedDims: ImageDimensions = {
    width:
      rawDims && typeof rawDims.width === 'number' && rawDims.width > 0
        ? Math.round(rawDims.width)
        : 0,
    height:
      rawDims && typeof rawDims.height === 'number' && rawDims.height > 0
        ? Math.round(rawDims.height)
        : 0,
  }
  const dims: ImageDimensions =
    actualDimensions && actualDimensions.width > 0 && actualDimensions.height > 0
      ? actualDimensions
      : reportedDims
  const pixelReferenceDims: ImageDimensions =
    reportedDims.width > 0 && reportedDims.height > 0
      ? reportedDims
      : dims

  const title = typeof record.title === 'string' ? record.title.trim() : ''
  const category = typeof record.category === 'string' ? record.category.trim() : ''
  const summary = typeof record.summary === 'string' ? record.summary.trim() : ''
  const suggestedNextAction =
    typeof record.suggestedNextAction === 'string'
      ? record.suggestedNextAction.trim()
      : ''

  if (!title || !category || !summary || !Array.isArray(record.extractedItems)) {
    return {
      data: record,
      isValid: false,
      validationError:
        'Design extraction response is missing required fields (title, category, summary, or extractedItems).',
    }
  }

  const seenIds = new Set<string>()
  const extractedItems: DesignElement[] = record.extractedItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, index) => {
      let id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `elem_${index + 1}`
      while (seenIds.has(id)) {
        id = `${id}_${index + 1}`
      }
      seenIds.add(id)

      const { boundingBox, normalizedBoundingBox } = resolveBounds(
        item.boundingBox,
        item.normalizedBoundingBox,
        dims,
        pixelReferenceDims,
      )

      const confidence =
        typeof item.confidence === 'number' && Number.isFinite(item.confidence)
          ? Number(clamp(item.confidence, 0, 1).toFixed(2))
          : undefined

      const opacity =
        typeof item.opacity === 'number' &&
        Number.isFinite(item.opacity) &&
        item.opacity >= 0 &&
        item.opacity < 1
          ? Number(clamp(item.opacity, 0, 1).toFixed(2))
          : undefined

      const backgroundColor = normalizeHexColor(item.backgroundColor)
      const foregroundColor = normalizeHexColor(item.foregroundColor)
      const gradient = parseGradient(item.gradient)
      const border = parseBorder(item.border)
      const shadow = parseShadow(item.shadow)
      const typography = parseTypography(item.typography)

      return {
        id,
        name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `Element ${index + 1}`,
        category: typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'element',
        description: typeof item.description === 'string' ? item.description.trim() : '',
        boundingBox,
        normalizedBoundingBox,
        ...(confidence !== undefined ? { confidence } : {}),
        colors: normalizeHexColors(item.colors),
        shape: typeof item.shape === 'string' && item.shape.trim() ? item.shape.trim() : 'Unspecified',
        material: typeof item.material === 'string' && item.material.trim() ? item.material.trim() : 'Unspecified',
        texture: typeof item.texture === 'string' && item.texture.trim() ? item.texture.trim() : 'Unspecified',
        designApplications: normalizeStringArray(item.designApplications),
        // CSS-renderable structured fields — only included when present
        ...(backgroundColor !== undefined ? { backgroundColor } : {}),
        ...(foregroundColor !== undefined ? { foregroundColor } : {}),
        ...(gradient !== undefined ? { gradient } : {}),
        ...(border !== undefined ? { border } : {}),
        ...(shadow !== undefined ? { shadow } : {}),
        ...(opacity !== undefined ? { opacity } : {}),
        ...(typography !== undefined ? { typography } : {}),
      }
    })

  const output: DesignExtractionOutput = {
    title,
    category,
    summary,
    imageDimensions: dims,
    extractedItems,
    suggestedNextAction: suggestedNextAction || 'Review extracted elements and refine tokens.',
  }

  return {
    data: output,
    isValid: true,
    validationError: null,
  }
}
