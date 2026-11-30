import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import type { InferenceSource } from 'firebase/ai'
import { db } from '../lib/firebase'
import type {
  BorderDescriptor,
  DesignElement,
  GradientDescriptor,
  GradientStop,
  ImageDimensions,
  ShadowDescriptor,
  TypographyDescriptor,
} from '../features/real-life-design/types'

export type WorkspaceId = 'dev-context' | 'life-inbox' | 'real-life-design'
export type ItemInputType = 'text' | 'image'

export interface CapturedItemInput {
  workspace: WorkspaceId
  title: string
  category: string
  summary: string
  extractedItems: string[]
  suggestedNextAction: string
  inferenceSource: InferenceSource | 'unknown'
  inputType: ItemInputType
  imageDimensions?: ImageDimensions
  designElements?: DesignElement[]
  storagePath?: string
  imageUrl?: string
}

export interface SavedCapturedItem extends CapturedItemInput {
  id: string
  createdAt: Date | null
}

function getUserItemsCollection(uid: string) {
  return collection(db, 'users', uid, 'items')
}

export function createItemId(uid: string): string {
  return doc(getUserItemsCollection(uid)).id
}

function buildPayload(item: CapturedItemInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    workspace: item.workspace,
    title: item.title,
    category: item.category,
    summary: item.summary,
    extractedItems: item.extractedItems,
    suggestedNextAction: item.suggestedNextAction,
    inferenceSource: item.inferenceSource,
    inputType: item.inputType,
    createdAt: serverTimestamp(),
  }

  if (item.imageDimensions) {
    payload.imageDimensions = item.imageDimensions
  }
  if (item.designElements) {
    payload.designElements = item.designElements
  }
  if (item.storagePath) {
    payload.storagePath = item.storagePath
  }
  if (item.imageUrl) {
    payload.imageUrl = item.imageUrl
  }

  return payload
}

export async function saveCapturedItem(
  uid: string,
  item: CapturedItemInput,
  explicitId?: string,
): Promise<string> {
  const payload = buildPayload(item)

  if (explicitId) {
    await setDoc(doc(db, 'users', uid, 'items', explicitId), payload)
    return explicitId
  }

  const docRef = await addDoc(getUserItemsCollection(uid), payload)
  return docRef.id
}

function parseOptionalDimensions(raw: unknown): ImageDimensions | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined
  }
  const dims = raw as Record<string, unknown>
  if (typeof dims.width === 'number' && typeof dims.height === 'number') {
    return { width: dims.width, height: dims.height }
  }
  return undefined
}

function clampSavedBox(value: unknown): DesignElement['normalizedBoundingBox'] {
  if (!value || typeof value !== 'object') {
    return null
  }

  const box = value as Record<string, unknown>
  if (
    typeof box.x !== 'number' || !Number.isFinite(box.x) ||
    typeof box.y !== 'number' || !Number.isFinite(box.y) ||
    typeof box.width !== 'number' || !Number.isFinite(box.width) || box.width <= 0 ||
    typeof box.height !== 'number' || !Number.isFinite(box.height) || box.height <= 0
  ) {
    return null
  }

  const x = Math.min(1, Math.max(0, box.x))
  const y = Math.min(1, Math.max(0, box.y))
  const width = Math.min(1 - x, Math.max(0, box.width))
  const height = Math.min(1 - y, Math.max(0, box.height))

  return width > 0 && height > 0
    ? { x, y, width, height }
    : null
}

function reconcileSavedBounds(
  rawBoundingBox: unknown,
  rawNormalizedBoundingBox: unknown,
  dimensions: ImageDimensions | undefined,
): {
  boundingBox: DesignElement['boundingBox']
  normalizedBoundingBox: DesignElement['normalizedBoundingBox']
} {
  const normalized = clampSavedBox(rawNormalizedBoundingBox)
  const rawPixel = rawBoundingBox && typeof rawBoundingBox === 'object'
    ? rawBoundingBox as Record<string, unknown>
    : null

  const hasPixel = Boolean(
    rawPixel &&
    typeof rawPixel.x === 'number' && Number.isFinite(rawPixel.x) &&
    typeof rawPixel.y === 'number' && Number.isFinite(rawPixel.y) &&
    typeof rawPixel.width === 'number' && Number.isFinite(rawPixel.width) && rawPixel.width > 0 &&
    typeof rawPixel.height === 'number' && Number.isFinite(rawPixel.height) && rawPixel.height > 0
  )

  let pixelDerived: DesignElement['normalizedBoundingBox'] = null
  if (hasPixel && dimensions?.width && dimensions?.height) {
    const box = rawPixel as Record<string, number>
    pixelDerived = clampSavedBox({
      x: box.x / dimensions.width,
      y: box.y / dimensions.height,
      width: box.width / dimensions.width,
      height: box.height / dimensions.height,
    })
  }

  let resolvedNormalized = normalized

  if (normalized && pixelDerived) {
    const disagreement = Math.max(
      Math.abs(normalized.x - pixelDerived.x),
      Math.abs(normalized.y - pixelDerived.y),
      Math.abs(normalized.width - pixelDerived.width),
      Math.abs(normalized.height - pixelDerived.height),
    )
    if (disagreement > 0.04) {
      resolvedNormalized = pixelDerived
    }
  } else if (!resolvedNormalized) {
    resolvedNormalized = pixelDerived
  }

  let resolvedPixel: DesignElement['boundingBox'] = null
  if (resolvedNormalized && dimensions?.width && dimensions?.height) {
    const x = resolvedNormalized.x * dimensions.width
    const y = resolvedNormalized.y * dimensions.height
    resolvedPixel = {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(resolvedNormalized.width * dimensions.width),
      height: Math.round(resolvedNormalized.height * dimensions.height),
    }
  } else if (hasPixel) {
    resolvedPixel = rawPixel as DesignElement['boundingBox']
  }

  return {
    boundingBox: resolvedPixel,
    normalizedBoundingBox: resolvedNormalized,
  }
}

// ── Helpers for Firestore-hydrated CSS-renderable fields ─────────────────────

function parseSavedHexColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const hex = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)
    ? hex.toUpperCase()
    : undefined
}

function parseSavedGradient(raw: unknown): GradientDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const type = r.type === 'radial' ? 'radial' : 'linear'
  if (!Array.isArray(r.stops) || r.stops.length < 2) return undefined

  const stops: GradientStop[] = []
  for (const s of r.stops) {
    if (!s || typeof s !== 'object') continue
    const color = parseSavedHexColor((s as Record<string, unknown>).color)
    if (!color) continue
    const posRaw = (s as Record<string, unknown>).position
    const position =
      typeof posRaw === 'number' && Number.isFinite(posRaw) ? posRaw : undefined
    stops.push({ color, ...(position !== undefined ? { position } : {}) })
  }
  if (stops.length < 2) return undefined

  const angle =
    typeof r.angle === 'number' && Number.isFinite(r.angle) ? r.angle : undefined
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

function parseSavedBorder(raw: unknown): BorderDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>

  const width =
    typeof r.width === 'number' && Number.isFinite(r.width) && r.width >= 0 ? r.width : undefined
  const validStyles = new Set(['solid', 'dashed', 'dotted', 'double', 'none'])
  const style =
    typeof r.style === 'string' && validStyles.has(r.style)
      ? (r.style as BorderDescriptor['style'])
      : undefined
  const color = parseSavedHexColor(r.color)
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

function parseSavedShadow(raw: unknown): ShadowDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>

  const finiteOrUndefined = (v: unknown): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) ? v : undefined

  const x = finiteOrUndefined(r.x)
  const y = finiteOrUndefined(r.y)
  const blur = finiteOrUndefined(r.blur)
  const spread = finiteOrUndefined(r.spread)
  const color =
    typeof r.color === 'string' && r.color.trim()
      ? r.color.trim()
      : undefined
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

function parseSavedTypography(raw: unknown): TypographyDescriptor | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>

  const validCategories = new Set(['serif', 'sans-serif', 'monospace', 'display', 'handwriting'])
  const fontFamilyCategory =
    typeof r.fontFamilyCategory === 'string' && validCategories.has(r.fontFamilyCategory)
      ? (r.fontFamilyCategory as TypographyDescriptor['fontFamilyCategory'])
      : undefined
  const fontWeight =
    typeof r.fontWeight === 'number' && Number.isFinite(r.fontWeight) && r.fontWeight > 0
      ? r.fontWeight
      : undefined
  const fontSize =
    typeof r.fontSize === 'number' && Number.isFinite(r.fontSize) && r.fontSize > 0
      ? r.fontSize
      : undefined
  const color = parseSavedHexColor(r.color)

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

function parseDesignElements(
  raw: unknown,
  dimensions: ImageDimensions | undefined,
): DesignElement[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined
  }

  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const { boundingBox, normalizedBoundingBox } = reconcileSavedBounds(
        entry.boundingBox,
        entry.normalizedBoundingBox,
        dimensions,
      )

      const baseElement: DesignElement = {
        id: typeof entry.id === 'string' ? entry.id : `elem_${idx + 1}`,
        name: typeof entry.name === 'string' ? entry.name : `Element ${idx + 1}`,
        category: typeof entry.category === 'string' ? entry.category : 'element',
        description: typeof entry.description === 'string' ? entry.description : '',
        boundingBox,
        normalizedBoundingBox,
        ...(typeof entry.confidence === 'number' && Number.isFinite(entry.confidence)
          ? { confidence: entry.confidence }
          : {}),
        colors: Array.isArray(entry.colors)
          ? entry.colors.filter((c): c is string => typeof c === 'string')
          : [],
        shape: typeof entry.shape === 'string' ? entry.shape : 'Unspecified',
        material: typeof entry.material === 'string' ? entry.material : 'Unspecified',
        texture: typeof entry.texture === 'string' ? entry.texture : 'Unspecified',
        designApplications: Array.isArray(entry.designApplications)
          ? entry.designApplications.filter((a): a is string => typeof a === 'string')
          : [],
      }

      // ── CSS-renderable structured fields ──────────────────────────────────
      const backgroundColor = parseSavedHexColor(entry.backgroundColor)
      const foregroundColor = parseSavedHexColor(entry.foregroundColor)
      const gradient = parseSavedGradient(entry.gradient)
      const border = parseSavedBorder(entry.border)
      const shadow = parseSavedShadow(entry.shadow)
      const opacity =
        typeof entry.opacity === 'number' &&
        Number.isFinite(entry.opacity) &&
        entry.opacity >= 0 &&
        entry.opacity <= 1
          ? entry.opacity
          : undefined
      const typography = parseSavedTypography(entry.typography)

      return {
        ...baseElement,
        ...(backgroundColor !== undefined ? { backgroundColor } : {}),
        ...(foregroundColor !== undefined ? { foregroundColor } : {}),
        ...(gradient !== undefined ? { gradient } : {}),
        ...(border !== undefined ? { border } : {}),
        ...(shadow !== undefined ? { shadow } : {}),
        ...(opacity !== undefined ? { opacity } : {}),
        ...(typography !== undefined ? { typography } : {}),
      }
    })
}

export function subscribeWorkspaceItems(
  uid: string,
  workspace: WorkspaceId,
  onItems: (items: SavedCapturedItem[]) => void,
  onError: (message: string) => void,
): () => void {
  const itemsQuery = query(
    getUserItemsCollection(uid),
    orderBy('createdAt', 'desc'),
  )

  return onSnapshot(
    itemsQuery,
    (snapshot) => {
      const filtered: SavedCapturedItem[] = []

      for (const docSnapshot of snapshot.docs) {
        const data = docSnapshot.data()
        if (data.workspace !== workspace) {
          continue
        }

        const createdAtValue = data.createdAt
        const createdAt =
          createdAtValue instanceof Timestamp ? createdAtValue.toDate() : null

        filtered.push({
          id: docSnapshot.id,
          workspace,
          title: typeof data.title === 'string' ? data.title : 'Untitled',
          category: typeof data.category === 'string' ? data.category : 'general',
          summary: typeof data.summary === 'string' ? data.summary : '',
          extractedItems: Array.isArray(data.extractedItems)
            ? data.extractedItems.filter((entry): entry is string => typeof entry === 'string')
            : [],
          suggestedNextAction:
            typeof data.suggestedNextAction === 'string'
              ? data.suggestedNextAction
              : '',
          inferenceSource:
            data.inferenceSource === 'on_device' || data.inferenceSource === 'in_cloud'
              ? data.inferenceSource
              : 'unknown',
          inputType: data.inputType === 'image' ? 'image' : 'text',
          imageDimensions: parseOptionalDimensions(data.imageDimensions),
          designElements: parseDesignElements(data.designElements, parseOptionalDimensions(data.imageDimensions)),
          storagePath:
            typeof data.storagePath === 'string' ? data.storagePath : undefined,
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
          createdAt,
        })
      }

      onItems(filtered)
    },
    (error) => {
      onError(error.message || 'Failed to load saved items from Firestore.')
    },
  )
}
