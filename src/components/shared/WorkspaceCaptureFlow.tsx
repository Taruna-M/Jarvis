import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { InferenceMode } from 'firebase/ai'
import type { InferenceMode as InferenceModeType } from 'firebase/ai'
import { useAuth } from '../../lib/authContext'
import {
  saveCapturedItem,
  subscribeWorkspaceItems,
  type SavedCapturedItem,
  type WorkspaceId,
} from '../../services/items'
import { runHybridInference } from '../../features/hybrid-ai/services/inference'
import type { HybridStructuredOutput } from '../../features/hybrid-ai/schemas/outputSchema'
import { EmptyState } from './EmptyState'
import { InferenceBadge } from './InferenceBadge'
import { InferenceModeSelector } from './InferenceModeSelector'
import { SectionCard } from './SectionCard'

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png'])

export interface WorkspaceCaptureConfig {
  workspace: WorkspaceId
  captureTitle: string
  inputLabel: string
  inputPlaceholder: string
  submitLabel: string
  allowImage?: boolean
  requireImage?: boolean
  emptyListTitle: string
  emptyListDescription: string
  buildPrompt: (text: string, hasImage: boolean) => string
  onOpenPlayground?: () => void
}

export function WorkspaceCaptureFlow({
  workspace,
  captureTitle,
  inputLabel,
  inputPlaceholder,
  submitLabel,
  allowImage = false,
  requireImage = false,
  emptyListTitle,
  emptyListDescription,
  buildPrompt,
  onOpenPlayground,
}: WorkspaceCaptureConfig) {
  const { uid, loading: authLoading, error: authError } = useAuth()

  const [mode, setMode] = useState<InferenceModeType>(InferenceMode.PREFER_ON_DEVICE)
  const [textInput, setTextInput] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [lastSaved, setLastSaved] = useState<{
    title: string
    source: SavedCapturedItem['inferenceSource']
    usedFallback: boolean
    elapsedMs: number
  } | null>(null)

  const [items, setItems] = useState<SavedCapturedItem[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [itemsError, setItemsError] = useState<string | null>(null)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const subscriptionKey = uid ? `${uid}:${workspace}` : null
  const itemsLoading = Boolean(subscriptionKey) && loadedKey !== subscriptionKey

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl)
      }
    }
  }, [imagePreviewUrl])

  useEffect(() => {
    if (authLoading || !uid || !subscriptionKey) {
      return
    }

    const unsubscribe = subscribeWorkspaceItems(
      uid,
      workspace,
      (nextItems) => {
        setItems(nextItems)
        setItemsError(null)
        setLoadedKey(subscriptionKey)
      },
      (message) => {
        setItemsError(message)
        setLoadedKey(subscriptionKey)
      },
    )

    return unsubscribe
  }, [uid, authLoading, workspace, subscriptionKey])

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

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl)
    }
    setImageFile(file)
    setImagePreviewUrl(URL.createObjectURL(file))
  }

  function clearImage() {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl)
    }
    setImageFile(null)
    setImagePreviewUrl(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const canSubmit =
    !authLoading &&
    Boolean(uid) &&
    !isSubmitting &&
    (requireImage ? Boolean(imageFile) : Boolean(textInput.trim() || imageFile))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!uid || !canSubmit) {
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    setLastSaved(null)

    try {
      const prompt = buildPrompt(textInput.trim(), Boolean(imageFile))
      const result = await runHybridInference({
        prompt,
        mode,
        image: imageFile,
      })

      if (!result.isValidJson || !result.json) {
        throw new Error(
          result.validationError ?? 'Model returned incomplete or unparseable JSON.',
        )
      }

      const structured = result.json as HybridStructuredOutput
      const savedId = await saveCapturedItem(uid, {
        workspace,
        title: structured.title,
        category: structured.category,
        summary: structured.summary,
        extractedItems: structured.extractedItems,
        suggestedNextAction: structured.suggestedNextAction,
        inferenceSource: result.source,
        inputType: imageFile ? 'image' : 'text',
      })

      setLastSaved({
        title: structured.title,
        source: result.source,
        usedFallback: result.usedFallback,
        elapsedMs: result.elapsedMs,
      })
      setSelectedItemId(savedId)
      setTextInput('')
      clearImage()
    } catch (caught) {
      setSubmitError(
        caught instanceof Error ? caught.message : 'Failed to capture and save item.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const selectedItem = items.find((item) => item.id === selectedItemId) ?? items[0] ?? null

  return (
    <div className="workspace-flow">
      {authError && (
        <div className="error-message" role="alert">
          <strong>Authentication error: </strong>
          {authError}
        </div>
      )}

      <div className="workspace-grid two-col">
        <SectionCard
          title={captureTitle}
          meta={
            onOpenPlayground && (
              <button
                type="button"
                className="text-button"
                onClick={onOpenPlayground}
              >
                Open Playground
              </button>
            )
          }
        >
          <form onSubmit={(event) => void handleSubmit(event)}>
            <InferenceModeSelector value={mode} onChange={setMode} />

            {allowImage && (
              <div className="field">
                <span>
                  {requireImage
                    ? 'Reference image (JPEG or PNG)'
                    : 'Optional image (JPEG or PNG)'}
                </span>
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
                      onClick={clearImage}
                      disabled={isSubmitting}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {imagePreviewUrl && imageFile && (
                  <div className="image-preview">
                    <img src={imagePreviewUrl} alt={imageFile.name} />
                    <div>
                      <strong>{imageFile.name}</strong>
                      <small>
                        {imageFile.type} · {Math.round(imageFile.size / 1024)} KB (not stored in Firestore)
                      </small>
                    </div>
                  </div>
                )}
              </div>
            )}

            <label className="field">
              <span>{inputLabel}</span>
              <textarea
                value={textInput}
                onChange={(event) => setTextInput(event.target.value)}
                placeholder={inputPlaceholder}
                rows={5}
                disabled={isSubmitting}
              />
            </label>

            <button
              className="primary-button"
              type="submit"
              disabled={!canSubmit}
            >
              {authLoading
                ? 'Signing in…'
                : isSubmitting
                  ? 'Running inference & saving…'
                  : submitLabel}
            </button>

            {lastSaved && (
              <div className="success-message" role="status">
                <div>
                  <strong>Saved:</strong> {lastSaved.title} ({lastSaved.elapsedMs} ms)
                </div>
                <InferenceBadge
                  source={lastSaved.source}
                  usedFallback={lastSaved.usedFallback}
                />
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
          title="Inspected Item"
          meta={selectedItem && <InferenceBadge source={selectedItem.inferenceSource} />}
        >
          {!selectedItem ? (
            <EmptyState
              title="No item selected"
              description="Capture a new item or select a saved item below to inspect its structured fields."
            />
          ) : (
            <div className="item-inspector">
              <div className="inspector-header">
                <h3>{selectedItem.title}</h3>
                <div className="inspector-pills">
                  <span className="meta-pill">{selectedItem.category}</span>
                  <span className="meta-pill">{selectedItem.inputType}</span>
                </div>
              </div>

              <p className="inspector-summary">{selectedItem.summary}</p>

              <div className="inspector-block">
                <span className="inspector-label">Extracted items</span>
                {selectedItem.extractedItems.length === 0 ? (
                  <p className="inspector-muted">None extracted.</p>
                ) : (
                  <ul className="inspector-list">
                    {selectedItem.extractedItems.map((entry, idx) => (
                      <li key={`${selectedItem.id}-item-${idx}`}>{entry}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="inspector-block">
                <span className="inspector-label">Suggested next action</span>
                <p className="inspector-action">{selectedItem.suggestedNextAction}</p>
              </div>

              <p className="inspector-timestamp">
                Saved:{' '}
                {selectedItem.createdAt
                  ? selectedItem.createdAt.toLocaleString()
                  : 'Syncing server timestamp…'}
              </p>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="workspace-stack">
        <SectionCard
          title="Saved Items"
          meta={<span className="meta-pill">{items.length}</span>}
        >
          {itemsLoading ? (
            <p className="inspector-muted">Loading saved items from Firestore…</p>
          ) : itemsError ? (
            <div className="error-message" role="alert">
              {itemsError}
            </div>
          ) : items.length === 0 ? (
            <EmptyState title={emptyListTitle} description={emptyListDescription} />
          ) : (
            <div className="saved-items-list">
              {items.map((item) => {
                const isSelected = selectedItem?.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={isSelected ? 'saved-item-row active' : 'saved-item-row'}
                    onClick={() => setSelectedItemId(item.id)}
                  >
                    <div className="saved-item-main">
                      <strong>{item.title}</strong>
                      <span>{item.summary}</span>
                    </div>
                    <div className="saved-item-meta">
                      <span className="meta-pill">{item.category}</span>
                      <span className="meta-pill">{item.inputType}</span>
                      <InferenceBadge source={item.inferenceSource} />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  )
}
