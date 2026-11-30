import type { ImageDimensions } from './types'

export function buildRealLifeDesignPrompt(
  input: string,
  dimensions?: ImageDimensions,
): string {
  const dimensionNote =
    dimensions && dimensions.width > 0 && dimensions.height > 0
      ? `Original image dimensions: ${dimensions.width}x${dimensions.height} pixels.`
      : 'Use the original image dimensions in pixels.'

  return [
    'You are a precision visual design extraction engine for Real Life to UI Design.',
    'Bounding-box accuracy is more important than producing many extracted elements. Prefer fewer, accurately localized elements over many guessed boxes.',
    dimensionNote,

    'BOUNDING BOX RULES (origin is top-left corner):',
    '1. Each boundingBox must tightly enclose ONLY the specific element being described.',
    '2. Never assign the entire image as a boundingBox unless a single element genuinely occupies it.',
    '3. Do not reuse the same boundingBox for multiple distinct elements.',
    '4. Exclude surrounding background, cast shadows, and unrelated objects from each boundingBox.',
    '5. If an element cannot be reliably isolated, omit it or assign a lower confidence score.',
    '6. COORDINATE SYSTEMS:',
    '   - boundingBox: original image pixel coordinates (x, y, width, height in pixels). Example for a 3024x4032 image: { x: 850, y: 1200, width: 300, height: 600 }',
    '   - normalizedBoundingBox: values strictly in 0.0–1.0 range (x/imageWidth, y/imageHeight, boxWidth/imageWidth, boxHeight/imageHeight). This is the CRITICAL rendering field — accuracy here is essential.',
    '   - Do NOT use a 0-1000 scale, percentage values, or any other coordinate system.',
    '7. Cross-check: normalizedBoundingBox.x must equal boundingBox.x / imageWidth (likewise for y, width, height).',
    '8. Include a confidence value 0–1 reflecting localization certainty.',

    'CSS-RENDERABLE PROPERTY RULES (all optional — only include when visually evident):',
    '- backgroundColor: dominant background HEX color when clearly distinct from foreground. Never from material name.',
    '- foregroundColor: dominant surface/foreground HEX color. Omit if same as first colors entry.',
    '- gradient: include ONLY when a genuine multi-color transition is visible on the element surface.',
    '    type: "linear" or "radial".',
    '    angle: integer degrees for linear (e.g. 180 for top-to-bottom).',
    '    stops: at least 2 entries, each with a valid HEX color and an optional position 0–100.',
    '    Never infer a gradient merely because an element is metallic, reflective, or made of wood.',
    '- border: include only when a visible border, frame, or distinct edge is present.',
    '    width: px value. style: "solid" | "dashed" | "dotted" | "double" | "none". color: HEX. radius: corner radius in px (omit for rectangular).',
    '    Do not invent border radius from a material description.',
    '- shadow: include only when a cast shadow or glow is clearly visible.',
    '    x, y: offsets in px. blur, spread in px. color: HEX or rgba. inset: boolean for inner shadows.',
    '- opacity: 0–1 approximate opacity for translucent/frosted/glass elements. Omit for fully opaque elements.',
    '- typography: include ONLY when this specific element contains legible text.',
    '    fontFamilyCategory: "serif" | "sans-serif" | "monospace" | "display" | "handwriting".',
    '    fontWeight: numeric (e.g. 400, 700). fontSize: approximate px. color: text HEX color.',

    'For each element: provide HEX colors, shape, material, texture, and designApplications.',
    input ? `Additional designer context:\n${input}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}
