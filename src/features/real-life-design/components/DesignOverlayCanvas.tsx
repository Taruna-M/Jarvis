import { useState } from 'react'
import type { DesignElement } from '../types'

const OVERLAY_PALETTE = [
  '#4f61bf',
  '#1f9d68',
  '#d97706',
  '#db2777',
  '#0891b2',
  '#7c3aed',
  '#dc2626',
  '#059669',
]

interface DesignOverlayCanvasProps {
  imageSrc: string | null
  imageAlt: string
  elements: DesignElement[]
  selectedElementId: string | null
  onSelectElement: (id: string) => void
}

export function DesignOverlayCanvas({
  imageSrc,
  imageAlt,
  elements,
  selectedElementId,
  onSelectElement,
}: DesignOverlayCanvasProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!imageSrc || failedSrc === imageSrc) {
    return (
      <div className="overlay-empty">
        <strong>Image preview unavailable</strong>
        <p>
          Original images are kept in-memory for the current session only when Firebase Storage is not enabled.
          Saved extraction metadata, bounding-box coordinates, and element attributes remain available in the inspector.
        </p>
      </div>
    )
  }

  const boundedElements = elements.filter((el) => el.normalizedBoundingBox !== null)
  const hoveredElement = boundedElements.find((el) => el.id === hoveredId) ?? null

  return (
    <div className="overlay-canvas-wrapper">
      <div className="overlay-stage">
        <img
          src={imageSrc}
          alt={imageAlt}
          className="overlay-image"
          onError={() => setFailedSrc(imageSrc)}
        />
        <svg
          className="design-overlay-svg"
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          role="img"
          aria-label="Extracted visual element bounding boxes"
        >
          {boundedElements.map((element, index) => {
            const box = element.normalizedBoundingBox
            if (!box) {
              return null
            }
            const color = OVERLAY_PALETTE[index % OVERLAY_PALETTE.length]
            const isSelected = element.id === selectedElementId
            const isHovered = element.id === hoveredId

            return (
              <rect
                key={element.id}
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                fill={isSelected ? `${color}33` : isHovered ? `${color}22` : 'transparent'}
                stroke={color}
                strokeWidth={isSelected ? 3.5 : isHovered ? 2.5 : 2}
                vectorEffect="non-scaling-stroke"
                className={isSelected ? 'overlay-rect selected' : 'overlay-rect'}
                onClick={() => onSelectElement(element.id)}
                onMouseEnter={() => setHoveredId(element.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === element.id ? null : prev))}
              >
                <title>{`${element.name} (${element.category})`}</title>
              </rect>
            )
          })}
        </svg>

        {hoveredElement?.normalizedBoundingBox && (
          <div
            className="overlay-hover-label"
            style={{
              left: `${hoveredElement.normalizedBoundingBox.x * 100}%`,
              top: `${Math.max(0, hoveredElement.normalizedBoundingBox.y * 100)}%`,
            }}
          >
            {hoveredElement.name}
          </div>
        )}
      </div>
    </div>
  )
}
