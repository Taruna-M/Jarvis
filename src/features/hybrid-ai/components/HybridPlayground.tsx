import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { InferenceMode } from 'firebase/ai'
import type { InferenceMode as InferenceModeType } from 'firebase/ai'
import { InferenceModeSelector } from '../../../components/shared/InferenceModeSelector'
import { InferenceBadge } from '../../../components/shared/InferenceBadge'
import { JsonViewer } from '../../../components/shared/JsonViewer'
import { runHybridInference } from '../services/inference'
import { getDeviceModelAvailability } from '../services/model'
import type { DeviceModelAvailability, InferenceResult } from '../types'

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png'])

const AVAILABILITY_LABELS: Record<DeviceModelAvailability, string> = {
  available: 'Ready on-device',
  downloadable: 'Downloadable (requires user click)',
  downloading: 'Downloading…',
  unavailable: 'Unavailable on this device',
  unsupported: 'Unsupported browser (Prompt API missing)',
}

export function HybridPlayground() {
  const [prompt, setPrompt] = useState(
    'Turn this idea into a structured plan: build a unified workspace for developer, life, and design tasks.',
  )
  const [mode, setMode] = useState<InferenceModeType>(InferenceMode.PREFER_ON_DEVICE)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)
  const [availability, setAvailability] = useState<DeviceModelAvailability>('unsupported')
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null)
  const [result, setResult] = useState<InferenceResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [failedLocalOnly, setFailedLocalOnly] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  async function refreshAvailability(hasImage = Boolean(imageFile)) {
    const status = await getDeviceModelAvailability(hasImage)
    setAvailability(status)
  }

  useEffect(() => {
    let cancelled = false
    void getDeviceModelAvailability(Boolean(imageFile)).then((status) => {
      if (!cancelled) {
        setAvailability(status)
      }
    })
    return () => {
      cancelled = true
    }
  }, [imageFile])

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl)
      }
    }
  }, [imagePreviewUrl])

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    setError(null)

    if (!file) {
      return
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError(`Unsupported file type "${file.type || 'unknown'}". Please select a JPEG or PNG image.`)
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

  async function run() {
    setIsRunning(true)
    setError(null)
    setFailedLocalOnly(false)
    setDownloadProgress(null)

    try {
      const inferenceResult = await runHybridInference({
        prompt,
        mode,
        image: imageFile,
        onDownloadProgress: (progress) => {
          setDownloadProgress(progress)
        },
      })
      setResult(inferenceResult)
    } catch (caught) {
      setResult(null)
      if (mode === InferenceMode.ONLY_ON_DEVICE) {
        setFailedLocalOnly(true)
      }
      setError(caught instanceof Error ? caught.message : 'Inference failed.')
    } finally {
      setIsRunning(false)
      setDownloadProgress(null)
      void refreshAvailability(Boolean(imageFile))
    }
  }

  return (
    <section className="workspace-content">
      <header className="workspace-header">
        <div>
          <p className="eyebrow">Hybrid AI</p>
          <h1>Inference playground</h1>
        </div>
        <div className="header-badges">
          {failedLocalOnly && (
            <InferenceBadge source="unknown" failedLocalOnly />
          )}
          {result && !failedLocalOnly && (
            <InferenceBadge source={result.source} usedFallback={result.usedFallback} />
          )}
        </div>
      </header>

      <div className="playground-grid">
        <div className="panel prompt-panel">
          <InferenceModeSelector value={mode} onChange={setMode} />

          <div className="availability-row">
            <span className="availability-label">Local model:</span>
            <span className={`availability-pill ${availability}`}>
              {AVAILABILITY_LABELS[availability]}
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() => void refreshAvailability()}
              disabled={isRunning}
            >
              Refresh
            </button>
          </div>

          {downloadProgress !== null && (
            <div className="download-progress" aria-live="polite">
              <div className="download-progress-header">
                <span>Downloading on-device model…</span>
                <span>{Math.round(downloadProgress * 100)}%</span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, downloadProgress * 100))}%` }}
                />
              </div>
            </div>
          )}

          <label className="field">
            <span>Prompt</span>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={7}
            />
          </label>

          <div className="field">
            <span>Optional image (JPEG or PNG)</span>
            <div className="upload-row">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleImageChange}
                disabled={isRunning}
              />
              {imageFile && (
                <button
                  type="button"
                  className="text-button"
                  onClick={clearImage}
                  disabled={isRunning}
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
                    {imageFile.type} · {Math.round(imageFile.size / 1024)} KB
                  </small>
                </div>
              </div>
            )}
          </div>

          <button
            className="primary-button"
            type="button"
            onClick={run}
            disabled={isRunning || !prompt.trim()}
          >
            {isRunning ? 'Running inference…' : 'Run inference'}
          </button>

          {error && (
            <div className="error-message" role="alert">
              {failedLocalOnly && <strong>Local-only execution failed: </strong>}
              {error}
            </div>
          )}
        </div>

        <div className="panel response-panel">
          <div className="response-heading">
            <span>Structured response</span>
            <div className="response-meta">
              {result?.usedFallback && (
                <span className="meta-pill fallback-pill">Fallback used</span>
              )}
              {result && <span className="latency">{result.elapsedMs} ms</span>}
            </div>
          </div>

          {result && !result.isValidJson && (
            <div className="warning-message" role="status">
              <strong>JSON validation warning: </strong>
              {result.validationError}
            </div>
          )}

          <JsonViewer value={result ? (result.json ?? { rawText: result.text }) : null} />
        </div>
      </div>
    </section>
  )
}
