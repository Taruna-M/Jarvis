import { EmptyState } from '../../../components/shared/EmptyState'
import type { DesignElement } from '../types'

interface DesignElementInspectorProps {
  element: DesignElement | null
}

export function DesignElementInspector({ element }: DesignElementInspectorProps) {
  if (!element) {
    return (
      <EmptyState
        title="No element selected"
        description="Click a bounding box on the image or choose an element from the extracted list to inspect its design attributes."
      />
    )
  }

  return (
    <div className="item-inspector">
      <div className="inspector-header">
        <div>
          <h3>{element.name}</h3>
          <span className="inspector-muted">
            ID: {element.id}
            {element.confidence !== undefined
              ? ` · Confidence: ${Math.round(element.confidence * 100)}%`
              : ''}
          </span>
        </div>
        <span className="meta-pill">{element.category}</span>
      </div>

      {element.description && (
        <p className="inspector-summary">{element.description}</p>
      )}

      <div className="inspector-block">
        <span className="inspector-label">Bounding Box</span>
        {element.boundingBox || element.normalizedBoundingBox ? (
          <div className="coords-grid">
            {element.boundingBox && (
              <div className="coord-box">
                <small>Pixels (x, y, w, h)</small>
                <code>
                  {element.boundingBox.x}, {element.boundingBox.y},{' '}
                  {element.boundingBox.width} × {element.boundingBox.height}
                </code>
              </div>
            )}
            {element.normalizedBoundingBox && (
              <div className="coord-box">
                <small>Normalized (0–1)</small>
                <code>
                  {element.normalizedBoundingBox.x}, {element.normalizedBoundingBox.y},{' '}
                  {element.normalizedBoundingBox.width} × {element.normalizedBoundingBox.height}
                </code>
              </div>
            )}
          </div>
        ) : (
          <p className="inspector-muted">No confident bounding box provided.</p>
        )}
      </div>

      <div className="inspector-block">
        <span className="inspector-label">HEX Colors</span>
        {element.colors.length === 0 ? (
          <p className="inspector-muted">No HEX colors extracted.</p>
        ) : (
          <div className="swatch-row">
            {element.colors.map((hex) => (
              <span key={hex} className="swatch-chip">
                <span className="swatch-dot" style={{ backgroundColor: hex }} />
                <code>{hex}</code>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="attributes-grid">
        <div className="attribute-box">
          <span className="inspector-label">Shape</span>
          <strong>{element.shape}</strong>
        </div>
        <div className="attribute-box">
          <span className="inspector-label">Material</span>
          <strong>{element.material}</strong>
        </div>
        <div className="attribute-box">
          <span className="inspector-label">Texture</span>
          <strong>{element.texture}</strong>
        </div>
      </div>

      <div className="inspector-block">
        <span className="inspector-label">Design Applications</span>
        {element.designApplications.length === 0 ? (
          <p className="inspector-muted">No design applications listed.</p>
        ) : (
          <ul className="inspector-list">
            {element.designApplications.map((app, index) => (
              <li key={`${element.id}-app-${index}`}>{app}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
