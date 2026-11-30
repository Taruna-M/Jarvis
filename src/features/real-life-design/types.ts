export interface ImageDimensions {
  width: number
  height: number
}

export interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

/** A single color stop for a CSS gradient. */
export interface GradientStop {
  color: string
  position?: number // 0–100 (percentage)
}

/** Structured gradient descriptor extracted from the element. */
export interface GradientDescriptor {
  type: 'linear' | 'radial'
  /** Angle in degrees for linear gradients (e.g. 135). */
  angle?: number
  /** Direction keyword for linear gradients when no angle is available (e.g. "to bottom right"). */
  directionKeyword?: string
  stops: GradientStop[]
}

/** Structured border descriptor extracted from the element. */
export interface BorderDescriptor {
  width?: number  // px
  style?: 'solid' | 'dashed' | 'dotted' | 'double' | 'none'
  color?: string  // HEX
  radius?: number // px
}

/** Structured box-shadow descriptor extracted from the element. */
export interface ShadowDescriptor {
  x?: number    // px offset
  y?: number    // px offset
  blur?: number // px
  spread?: number // px
  color?: string  // HEX or rgba
  inset?: boolean
}

/** Structured typography descriptor for elements that contain text. */
export interface TypographyDescriptor {
  fontFamilyCategory?: 'serif' | 'sans-serif' | 'monospace' | 'display' | 'handwriting'
  fontWeight?: number // e.g. 400, 700
  fontSize?: number   // px (approximate)
  color?: string      // HEX foreground text color
}

export interface DesignElement {
  id: string
  name: string
  category: string
  description: string
  boundingBox: BoundingBox | null
  normalizedBoundingBox: BoundingBox | null
  confidence?: number
  colors: string[]
  shape: string
  material: string
  texture: string
  designApplications: string[]

  // ── CSS-renderable structured fields (all optional) ────────────────────────
  /** Dominant background color as HEX (e.g. "#F5F0E8"). */
  backgroundColor?: string
  /** Dominant foreground / surface color as HEX. */
  foregroundColor?: string
  /** Gradient present on the element's surface, if visually evident. */
  gradient?: GradientDescriptor
  /** Border characteristics, if the element has a visible border or edge. */
  border?: BorderDescriptor
  /** Drop or inner shadow, if clearly visible. */
  shadow?: ShadowDescriptor
  /** Approximate opacity (0–1) for translucent elements. */
  opacity?: number
  /** Typography details for elements that contain legible text. */
  typography?: TypographyDescriptor
}

export interface DesignExtractionOutput {
  title: string
  category: string
  summary: string
  imageDimensions: ImageDimensions
  extractedItems: DesignElement[]
  suggestedNextAction: string
}

export interface RealLifeDesignWorkspaceProps {
  onOpenPlayground?: () => void
}
