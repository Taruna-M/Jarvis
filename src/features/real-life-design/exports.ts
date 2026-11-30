import type { SavedCapturedItem } from '../../services/items'
import type { BoundingBox, DesignElement } from './types'

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-')
}

function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function exportDesignJson(item: SavedCapturedItem): void {
  const extraction = {
    title: item.title,
    category: item.category,
    summary: item.summary,
    imageDimensions: item.imageDimensions,
    extractedItems: item.designElements ?? [],
    suggestedNextAction: item.suggestedNextAction,
  }

  downloadTextFile(
    JSON.stringify(extraction, null, 2),
    `design-extraction-${timestamp()}.json`,
    'application/json;charset=utf-8',
  )
}

// ── CSS utilities ─────────────────────────────────────────────────────────────

function sanitizeVariableName(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return normalized || 'element'
}

function cssString(value: string): string {
  const sanitized = Array.from(value)
    .map((character) => {
      const code = character.charCodeAt(0)
      return code <= 31 || code === 127 ? ' ' : character
    })
    .join('')

  return `"${sanitized
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')}"`
}

function cleanCssValue(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function isAvailableMetadata(value: string): boolean {
  const normalized = value.trim().toLowerCase()
  return Boolean(normalized) && normalized !== 'unspecified' && normalized !== 'unknown'
}

/** Deduplicate variable names by appending a counter suffix. */
function uniqueVarName(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base)
    return base
  }
  let counter = 2
  let candidate = `${base}-${counter}`
  while (used.has(candidate)) {
    counter += 1
    candidate = `${base}-${counter}`
  }
  used.add(candidate)
  return candidate
}

// ── CSS property generators ───────────────────────────────────────────────────

function generateColorTokens(
  element: DesignElement,
  baseName: string,
  seenColors: Set<string>,
  usedVars: Set<string>,
): string[] {
  const lines: string[] = []
  const elementColors = element.colors
    .filter((color) => /^#[0-9a-f]{3,8}$/i.test(color))
    .map((color) => color.toUpperCase())

  elementColors.forEach((color, index) => {
    const dedupeKey = color.toLowerCase()
    if (seenColors.has(dedupeKey)) return
    seenColors.add(dedupeKey)
    const varName = uniqueVarName(`${baseName}-color-${index + 1}`, usedVars)
    lines.push(`  --${varName}: ${color};`)
  })

  if (element.backgroundColor) {
    const varName = uniqueVarName(`${baseName}-background-color`, usedVars)
    lines.push(`  --${varName}: ${element.backgroundColor};`)
  }

  if (element.foregroundColor) {
    const varName = uniqueVarName(`${baseName}-foreground-color`, usedVars)
    lines.push(`  --${varName}: ${element.foregroundColor};`)
  }

  return lines
}

function generateGradientToken(
  element: DesignElement,
  baseName: string,
  usedVars: Set<string>,
): string[] {
  if (!element.gradient) return []
  const { type, angle, directionKeyword, stops } = element.gradient

  const stopsStr = stops
    .map((s) => (s.position !== undefined ? `${s.color} ${s.position}%` : s.color))
    .join(', ')

  let direction: string
  if (type === 'radial') {
    direction = 'circle'
  } else if (angle !== undefined) {
    direction = `${angle}deg`
  } else if (directionKeyword) {
    direction = directionKeyword
  } else {
    direction = '135deg'
  }

  const gradientFn = type === 'radial'
    ? `radial-gradient(${direction}, ${stopsStr})`
    : `linear-gradient(${direction}, ${stopsStr})`

  const varName = uniqueVarName(`${baseName}-gradient`, usedVars)
  return [`  --${varName}: ${gradientFn};`]
}

function generateBorderTokens(
  element: DesignElement,
  baseName: string,
  usedVars: Set<string>,
): string[] {
  if (!element.border) return []
  const { width, style, color, radius } = element.border
  const lines: string[] = []

  // Build a shorthand --border if width+style+color are all present
  if (width !== undefined && style !== undefined && color !== undefined) {
    const shorthand = `${width}px ${style} ${color}`
    const varName = uniqueVarName(`${baseName}-border`, usedVars)
    lines.push(`  --${varName}: ${shorthand};`)
  } else {
    if (width !== undefined) {
      const varName = uniqueVarName(`${baseName}-border-width`, usedVars)
      lines.push(`  --${varName}: ${width}px;`)
    }
    if (style !== undefined) {
      const varName = uniqueVarName(`${baseName}-border-style`, usedVars)
      lines.push(`  --${varName}: ${style};`)
    }
    if (color !== undefined) {
      const varName = uniqueVarName(`${baseName}-border-color`, usedVars)
      lines.push(`  --${varName}: ${color};`)
    }
  }

  if (radius !== undefined) {
    const varName = uniqueVarName(`${baseName}-border-radius`, usedVars)
    lines.push(`  --${varName}: ${radius}px;`)
  }

  return lines
}

function generateShadowToken(
  element: DesignElement,
  baseName: string,
  usedVars: Set<string>,
): string[] {
  if (!element.shadow) return []
  const { x = 0, y = 0, blur = 0, spread, color = 'rgba(0,0,0,0.25)', inset } = element.shadow

  const parts: string[] = []
  if (inset) parts.push('inset')
  parts.push(`${x}px`, `${y}px`, `${blur}px`)
  if (spread !== undefined) parts.push(`${spread}px`)
  parts.push(color)

  const varName = uniqueVarName(`${baseName}-box-shadow`, usedVars)
  return [`  --${varName}: ${parts.join(' ')};`]
}

function generateOpacityToken(
  element: DesignElement,
  baseName: string,
  usedVars: Set<string>,
): string[] {
  if (element.opacity === undefined) return []
  const varName = uniqueVarName(`${baseName}-opacity`, usedVars)
  return [`  --${varName}: ${element.opacity};`]
}

function generateTypographyTokens(
  element: DesignElement,
  baseName: string,
  usedVars: Set<string>,
): string[] {
  if (!element.typography) return []
  const { fontFamilyCategory, fontWeight, fontSize, color } = element.typography
  const lines: string[] = []

  if (fontFamilyCategory) {
    // Map category to a sensible CSS generic family
    const familyMap: Record<string, string> = {
      serif: 'Georgia, "Times New Roman", serif',
      'sans-serif': 'system-ui, -apple-system, sans-serif',
      monospace: '"Courier New", Courier, monospace',
      display: '"Georgia", serif',
      handwriting: 'cursive',
    }
    const fontFamily = familyMap[fontFamilyCategory] ?? fontFamilyCategory
    const varName = uniqueVarName(`${baseName}-font-family`, usedVars)
    lines.push(`  --${varName}: ${fontFamily};`)
  }

  if (fontWeight !== undefined) {
    const varName = uniqueVarName(`${baseName}-font-weight`, usedVars)
    lines.push(`  --${varName}: ${fontWeight};`)
  }

  if (fontSize !== undefined) {
    const varName = uniqueVarName(`${baseName}-font-size`, usedVars)
    lines.push(`  --${varName}: ${fontSize}px;`)
  }

  if (color) {
    const varName = uniqueVarName(`${baseName}-text-color`, usedVars)
    lines.push(`  --${varName}: ${color};`)
  }

  return lines
}

function generateMetadataTokens(
  element: DesignElement,
  baseName: string,
  usedVars: Set<string>,
): string[] {
  const lines: string[] = []

  if (isAvailableMetadata(element.shape)) {
    const varName = uniqueVarName(`${baseName}-shape`, usedVars)
    lines.push(`  --${varName}: ${cssString(cleanCssValue(element.shape))};`)
  }
  if (isAvailableMetadata(element.material)) {
    const varName = uniqueVarName(`${baseName}-material`, usedVars)
    lines.push(`  --${varName}: ${cssString(cleanCssValue(element.material))};`)
  }
  if (isAvailableMetadata(element.texture)) {
    const varName = uniqueVarName(`${baseName}-texture`, usedVars)
    lines.push(`  --${varName}: ${cssString(cleanCssValue(element.texture))};`)
  }

  return lines
}

// ── Main CSS export ───────────────────────────────────────────────────────────

export function exportDesignCss(item: SavedCapturedItem): void {
  const lines = [':root {']
  const seenColors = new Set<string>()
  const usedVars = new Set<string>()

  for (const element of item.designElements ?? []) {
    const baseName = sanitizeVariableName(element.name)

    lines.push(`  /* ${cleanCssValue(element.name)} / ${cleanCssValue(element.category)} */`)

    // 1. Colors (existing + new backgroundColor / foregroundColor)
    lines.push(...generateColorTokens(element, baseName, seenColors, usedVars))

    // 2. Gradient
    lines.push(...generateGradientToken(element, baseName, usedVars))

    // 3. Border (radius + shorthand/longhand)
    lines.push(...generateBorderTokens(element, baseName, usedVars))

    // 4. Shadow
    lines.push(...generateShadowToken(element, baseName, usedVars))

    // 5. Opacity
    lines.push(...generateOpacityToken(element, baseName, usedVars))

    // 6. Typography
    lines.push(...generateTypographyTokens(element, baseName, usedVars))

    // 7. Semantic metadata (shape, material, texture) — preserved from original
    lines.push(...generateMetadataTokens(element, baseName, usedVars))

    lines.push('')
  }

  while (lines.at(-1) === '') {
    lines.pop()
  }
  lines.push('}')

  downloadTextFile(
    `${lines.join('\n')}\n`,
    `design-tokens-${timestamp()}.css`,
    'text/css;charset=utf-8',
  )
}

// ── Markdown specification export ─────────────────────────────────────────────

function formatBoundingBox(box: BoundingBox | null): string {
  if (!box) {
    return 'Not available'
  }

  return `x: ${box.x}, y: ${box.y}, width: ${box.width}, height: ${box.height}`
}

export function exportDesignSpecifications(item: SavedCapturedItem): void {
  const lines = [`# ${item.title}`, '', item.summary, '']

  for (const element of item.designElements ?? []) {
    lines.push(`## ${element.name}`, '')
    lines.push(`- **ID:** ${element.id}`)
    lines.push(`- **Name:** ${element.name}`)
    lines.push(`- **Category:** ${element.category}`)

    if (element.description) {
      lines.push(`- **Description:** ${element.description}`)
    } else {
      lines.push('- **Description:** Not available')
    }

    lines.push(`- **Pixel bounding box:** ${formatBoundingBox(element.boundingBox)}`)
    lines.push(`- **Normalized bounding box:** ${formatBoundingBox(element.normalizedBoundingBox)}`)
    lines.push(`- **HEX colors:** ${element.colors.length > 0 ? element.colors.join(', ') : 'Not available'}`)
    lines.push(`- **Shape:** ${element.shape || 'Not available'}`)
    lines.push(`- **Material:** ${element.material || 'Not available'}`)
    lines.push(`- **Texture:** ${element.texture || 'Not available'}`)
    lines.push(`- **Design applications:** ${element.designApplications.length > 0 ? element.designApplications.join(', ') : 'Not available'}`)
    if (element.confidence !== undefined) {
      lines.push(`- **Confidence:** ${element.confidence}`)
    }

    // CSS-renderable structured fields
    if (element.backgroundColor) {
      lines.push(`- **Background color:** ${element.backgroundColor}`)
    }
    if (element.foregroundColor) {
      lines.push(`- **Foreground color:** ${element.foregroundColor}`)
    }
    if (element.gradient) {
      const { type, angle, directionKeyword, stops } = element.gradient
      const dir = angle !== undefined ? `${angle}deg` : (directionKeyword ?? '')
      lines.push(`- **Gradient:** ${type}${dir ? ` ${dir}` : ''}, stops: ${stops.map((s) => s.color + (s.position !== undefined ? ` ${s.position}%` : '')).join(' → ')}`)
    }
    if (element.border) {
      const b = element.border
      const parts = [
        b.width !== undefined ? `${b.width}px` : null,
        b.style ?? null,
        b.color ?? null,
        b.radius !== undefined ? `radius ${b.radius}px` : null,
      ].filter(Boolean)
      lines.push(`- **Border:** ${parts.join(', ') || 'Not available'}`)
    }
    if (element.shadow) {
      const s = element.shadow
      lines.push(`- **Shadow:** x:${s.x ?? 0}px y:${s.y ?? 0}px blur:${s.blur ?? 0}px${s.spread !== undefined ? ` spread:${s.spread}px` : ''}${s.color ? ` ${s.color}` : ''}${s.inset ? ' (inset)' : ''}`)
    }
    if (element.opacity !== undefined) {
      lines.push(`- **Opacity:** ${element.opacity}`)
    }
    if (element.typography) {
      const t = element.typography
      const parts = [
        t.fontFamilyCategory ?? null,
        t.fontWeight !== undefined ? `weight ${t.fontWeight}` : null,
        t.fontSize !== undefined ? `${t.fontSize}px` : null,
        t.color ?? null,
      ].filter(Boolean)
      lines.push(`- **Typography:** ${parts.join(', ') || 'Not available'}`)
    }

    lines.push('')
  }

  downloadTextFile(
    `${lines.join('\n').trimEnd()}\n`,
    `design-specifications-${timestamp()}.md`,
    'text/markdown;charset=utf-8',
  )
}
