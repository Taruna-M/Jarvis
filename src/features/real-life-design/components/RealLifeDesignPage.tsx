import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { InferenceMode } from 'firebase/ai'
import type { InferenceMode as InferenceModeType } from 'firebase/ai'
import { EmptyState } from '../../../components/shared/EmptyState'
import { InferenceBadge } from '../../../components/shared/InferenceBadge'
import { InferenceModeSelector } from '../../../components/shared/InferenceModeSelector'
import { SectionCard } from '../../../components/shared/SectionCard'
import { WorkspaceHeader } from '../../../components/shared/WorkspaceHeader'
import { useAuth } from '../../../lib/authContext'
import { runHybridInference } from '../../hybrid-ai/services/inference'
import {
  createItemId,
  saveCapturedItem,
  subscribeWorkspaceItems,
  type SavedCapturedItem,
} from '../../../services/items'
import { isStorageAvailable, uploadReferenceImage } from '../../../services/storage'
import { buildRealLifeDesignPrompt } from '../prompts'
import {
  designSchemaOverride,
  parseDesignExtractionOutput,
} from '../schemas/designSchema'
import {
  exportDesignCss,
  exportDesignJson,
  exportDesignSpecifications,
} from '../exports'
import type {
  DesignExtractionOutput,
  ImageDimensions,
  RealLifeDesignWorkspaceProps,
} from '../types'
import { DesignElementInspector } from './DesignElementInspector'
import { DesignOverlayCanvas } from './DesignOverlayCanvas'

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png'])

async function readImageDimensions(file: File): Promise<ImageDimensions> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    const dims = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return dims
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read image dimensions.'))
    }
    img.src = url
  })
}

export function RealLifeDesignPage({ onOpenPlayground }: RealLifeDesignWorkspaceProps) {
  const { uid, loading: authLoading, error: authError } = useAuth()

  const [mode, setMode] = useState<InferenceModeType>(InferenceMode.PREFER_ON_DEVICE)
  const [notes, setNotes] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [sessionImageUrls, setSessionImageUrls] = useState<Record<string, string>>({})

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [storageNotice, setStorageNotice] = useState<string | null>(null)
  const [exportStatus, setExportStatus] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [lastSavedStatus, setLastSavedStatus] = useState<{
    title: string
    source: SavedCapturedItem['inferenceSource']
    usedFallback: boolean
    elapsedMs: number
  } | null>(null)

  const [items, setItems] = useState<SavedCapturedItem[]>([])
  const [loadedUid, setLoadedUid] = useState<string | null>(null)
  const [itemsError, setItemsError] = useState<string | null>(null)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const itemsLoading = Boolean(uid) && loadedUid !== uid

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  useEffect(() => {
    if (authLoading || !uid) {
      return
    }

    const unsubscribe = subscribeWorkspaceItems(
      uid,
      'real-life-design',
      (nextItems) => {
        setItems(nextItems)
        setItemsError(null)
        setLoadedUid(uid)
      },
      (message) => {
        setItemsError(message)
        setLoadedUid(uid)
      },
    )

    return unsubscribe
  }, [uid, authLoading])

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    setSubmitError(null)

    if (!file) {
      return
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setSubmitError(
        `Unsupported file type "${file.type || 'unknown'}". Please select a JPEG or PNG image.`,
      )
      event.target.value = ''
      return
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  function clearSelectedFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setImageFile(null)
    setPreviewUrl(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!uid || !imageFile || isSubmitting) {
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    setStorageNotice(null)
    setLastSavedStatus(null)

    try {
      const dimensions = await readImageDimensions(imageFile)
      const prompt = buildRealLifeDesignPrompt(notes.trim(), dimensions)

      const result = await runHybridInference({
        prompt,
        mode,
        image: imageFile,
        schemaOverride: designSchemaOverride,
        parseResponse: (rawText) => parseDesignExtractionOutput(rawText, dimensions),
      })

      if (!result.isValidJson || !result.json) {
        throw new Error(
          result.validationError ?? 'Model returned incomplete or unparseable design JSON.',
        )
      }

      const extraction = result.json as unknown as DesignExtractionOutput
      const itemId = createItemId(uid)

      let storagePath: string | undefined
      let imageUrl: string | undefined
      const sessionObjectUrl = URL.createObjectURL(imageFile)

      if (isStorageAvailable()) {
        try {
          const uploaded = await uploadReferenceImage(uid, itemId, imageFile)
          storagePath = uploaded.storagePath
          imageUrl = uploaded.imageUrl
        } catch (storageErr) {
          setStorageNotice(
            `Original image is available only for this session and will not survive a page refresh (Storage upload failed: ${
              storageErr instanceof Error ? storageErr.message : 'unavailable'
            }).`,
          )
        }
      } else {
        setStorageNotice(
          'Original image is available only for the current session and will not survive a page refresh (Firebase Storage is not enabled).',
        )
      }

      await saveCapturedItem(
        uid,
        {
          workspace: 'real-life-design',
          title: extraction.title,
          category: extraction.category,
          summary: extraction.summary,
          extractedItems: extraction.extractedItems.map((el) => el.name),
          suggestedNextAction: extraction.suggestedNextAction,
          inferenceSource: result.source,
          inputType: 'image',
          imageDimensions: extraction.imageDimensions,
          designElements: extraction.extractedItems,
          storagePath,
          imageUrl,
        },
        itemId,
      )

      setSessionImageUrls((prev) => ({
        ...prev,
        [itemId]: imageUrl ?? sessionObjectUrl,
      }))
      setSelectedItemId(itemId)
      setSelectedElementId(extraction.extractedItems[0]?.id ?? null)
      setLastSavedStatus({
        title: extraction.title,
        source: result.source,
        usedFallback: result.usedFallback,
        elapsedMs: result.elapsedMs,
      })
      setNotes('')
      clearSelectedFile()
    } catch (caught) {
      setSubmitError(
        caught instanceof Error ? caught.message : 'Visual extraction failed.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const activeItem = items.find((item) => item.id === selectedItemId) ?? items[0] ?? null
  const activeElements = activeItem?.designElements ?? []
  const activeElement =
    activeElements.find((el) => el.id === selectedElementId) ?? activeElements[0] ?? null
  const activeImageSrc = activeItem
    ? activeItem.imageUrl ?? sessionImageUrls[activeItem.id] ?? null
    : null

  function handleExport(
    label: string,
    exporter: (item: SavedCapturedItem) => void,
  ) {
    if (!activeItem) {
      setExportError('Select or extract a design before exporting.')
      return
    }

    setExportStatus(null)
    setExportError(null)

    try {
      exporter(activeItem)
      setExportStatus(`${label} downloaded successfully.`)
    } catch (caught) {
      setExportError(
        caught instanceof Error
          ? `Could not export ${label.toLowerCase()}: ${caught.message}`
          : `Could not export ${label.toLowerCase()}.`,
      )
    }
  }

  return (
    <section className="workspace-content">
      <WorkspaceHeader
        eyebrow="Workspace 03"
        title="Real Life → UI Design"
        description="Upload a photograph to localize visual elements with bounding boxes, inspect design attributes, and save structured extractions."
        badge={<span className="coming-soon">Visual Extraction + Overlays</span>}
      />

      {authError && (
        <div className="error-message" role="alert">
          <strong>Authentication error: </strong>
          {authError}
        </div>
      )}

      <div className="workspace-grid two-col">
        <SectionCard
          title="Upload & Extract"
          meta={
            onOpenPlayground && (
              <button type="button" className="text-button" onClick={onOpenPlayground}>
                Open Playground
              </button>
            )
          }
        >
          <form onSubmit={(event) => void handleSubmit(event)}>
            <InferenceModeSelector value={mode} onChange={setMode} />

            <div className="field">
              <span>Photograph (JPEG or PNG)</span>
              <div className="upload-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleImageChange}
                  disabled={isSubmitting}
                />
                {imageFile && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={clearSelectedFile}
                    disabled={isSubmitting}
                  >
                    Remove
                  </button>
                )}
              </div>
              {previewUrl && imageFile && (
                <div className="image-preview">
                  <img src={previewUrl} alt={imageFile.name} />
                  <div>
                    <strong>{imageFile.name}</strong>
                    <small>
                      {imageFile.type} · {Math.round(imageFile.size / 1024)} KB
                    </small>
                  </div>
                </div>
              )}
            </div>

            <label className="field">
              <span>Optional design focus</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="e.g., Localize the brass frame, glass globe, cord, and ceiling fitting."
                rows={3}
                disabled={isSubmitting}
              />
            </label>

            <button
              className="primary-button"
              type="submit"
              disabled={authLoading || !uid || !imageFile || isSubmitting}
            >
              {authLoading
                ? 'Signing in…'
                : isSubmitting
                  ? 'Extracting visual elements…'
                  : 'Extract Visual Elements'}
            </button>

            {lastSavedStatus && (
              <div className="success-message" role="status">
                <div>
                  <strong>Extracted:</strong> {lastSavedStatus.title} ({lastSavedStatus.elapsedMs} ms)
                </div>
                <InferenceBadge
                  source={lastSavedStatus.source}
                  usedFallback={lastSavedStatus.usedFallback}
                />
              </div>
            )}

            {storageNotice && (
              <div className="warning-message" role="status">
                {storageNotice}
              </div>
            )}

            {submitError && (
              <div className="error-message" role="alert">
                {submitError}
              </div>
            )}
          </form>
        </SectionCard>

        <SectionCard
          title="Element Inspector"
          meta={activeElement && <span className="meta-pill">{activeElement.category}</span>}
        >
          <DesignElementInspector element={activeElement} />
        </SectionCard>
      </div>

      <div className="workspace-stack">
        <div className="workspace-grid design-col">
          <SectionCard
            title="Interactive Overlay Canvas"
            meta={
              activeItem?.imageDimensions && activeItem.imageDimensions.width > 0 ? (
                <span className="meta-pill">
                  {activeItem.imageDimensions.width} × {activeItem.imageDimensions.height} px
                </span>
              ) : null
            }
          >
            {!activeItem ? (
              <EmptyState
                title="No design reference selected"
                description="Upload and extract a photograph above, or select a saved reference below."
              />
            ) : (
              <DesignOverlayCanvas
                imageSrc={activeImageSrc}
                imageAlt={activeItem.title}
                elements={activeElements}
                selectedElementId={activeElement?.id ?? null}
                onSelectElement={setSelectedElementId}
              />
            )}
          </SectionCard>

          <SectionCard
            title="Extracted Elements"
            meta={<span className="meta-pill">{activeElements.length}</span>}
          >
            {!activeItem ? (
              <EmptyState
                title="No elements yet"
                description="Localized visual elements will appear here after extraction."
              />
            ) : activeElements.length === 0 ? (
              <EmptyState
                title="Legacy or unlocalized record"
                description={
                  activeItem.extractedItems.length > 0
                    ? `Summary items: ${activeItem.extractedItems.join(', ')}`
                    : 'This saved record has no localized bounding boxes.'
                }
              />
            ) : (
              <div className="extracted-elements-list">
                {activeElements.map((element) => {
                  const isSelected = activeElement?.id === element.id
                  return (
                    <button
                      key={element.id}
                      type="button"
                      className={isSelected ? 'saved-item-row active' : 'saved-item-row'}
                      onClick={() => setSelectedElementId(element.id)}
                    >
                      <div className="saved-item-main">
                        <strong>{element.name}</strong>
                        <span>
                          {element.material} · {element.shape}
                        </span>
                      </div>
                      <span className="meta-pill">{element.category}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      <div className="workspace-stack">
        <SectionCard
          title="Saved Design References"
          meta={<span className="meta-pill">{items.length}</span>}
        >
          {itemsLoading ? (
            <p className="inspector-muted">Loading saved design references…</p>
          ) : itemsError ? (
            <div className="error-message" role="alert">
              {itemsError}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="No design references saved yet"
              description="Upload a JPEG or PNG photograph above to extract bounding boxes and design attributes."
            />
          ) : (
            <div className="saved-items-list">
              {items.map((item) => {
                const isSelected = activeItem?.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={isSelected ? 'saved-item-row active' : 'saved-item-row'}
                    onClick={() => {
                      setSelectedItemId(item.id)
                      setSelectedElementId(item.designElements?.[0]?.id ?? null)
                    }}
                  >
                    <div className="saved-item-main">
                      <strong>{item.title}</strong>
                      <span>{item.summary}</span>
                    </div>
                    <div className="saved-item-meta">
                      <span className="meta-pill">
                        {item.designElements?.length ?? item.extractedItems.length} elements
                      </span>
                      <InferenceBadge source={item.inferenceSource} />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="workspace-stack">
        <SectionCard
          title="Design Export"
          meta={<span className="meta-pill">Browser download</span>}
        >
          <div className="export-toolbar">
            <button
              type="button"
              className="secondary-button"
              disabled={!activeItem}
              onClick={() => handleExport('JSON export', exportDesignJson)}
            >
              Export JSON
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={!activeItem}
              onClick={() => handleExport('CSS export', exportDesignCss)}
            >
              Export CSS
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={!activeItem}
              onClick={() => handleExport('Specifications export', exportDesignSpecifications)}
            >
              Export Specifications
            </button>
          </div>

          {exportStatus && (
            <div className="success-message" role="status">
              {exportStatus}
            </div>
          )}
          {exportError && (
            <div className="error-message" role="alert">
              {exportError}
            </div>
          )}
        </SectionCard>
      </div>
    </section>
  )
}
