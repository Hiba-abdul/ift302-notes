'use client'

import { useRef, useState } from 'react'
import { CheckCircle2, FileUp, Loader2, X } from 'lucide-react'
import { addNote, estimatePages, formatBytes, parseTags } from '@/lib/notes-db'

const EMPTY = {
  title: '',
  course: '',
  tags: '',
  description: '',
  author: '',
}

export default function UploadForm({ onUploaded }) {
  const [form, setForm] = useState(EMPTY)
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('idle') // idle | uploading | done
  const [error, setError] = useState('')
  const inputRef = useRef(null)
  const timerRef = useRef(null)

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function handleFile(f) {
    if (!f) return
    setError('')
    setFile(f)
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files && e.dataTransfer.files[0]
    handleFile(f)
  }

  // Simulate an upload whose duration scales with file size, so a mocked
  // 50MB+ file feels like a genuine large-file transfer.
  function simulateUpload() {
    return new Promise((resolve) => {
      const sizeMb = (file ? file.size : 0) / (1024 * 1024)
      // Bigger files take longer, capped so the demo stays snappy.
      const totalMs = Math.min(6000, 900 + sizeMb * 70)
      const start = performance.now()
      clearInterval(timerRef.current)
      timerRef.current = setInterval(() => {
        const elapsed = performance.now() - start
        const pct = Math.min(99, Math.round((elapsed / totalMs) * 100))
        setProgress(pct)
        if (elapsed >= totalMs) {
          clearInterval(timerRef.current)
          setProgress(100)
          resolve()
        }
      }, 60)
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!form.title.trim()) return setError('Please add a note title.')
    if (!file) return setError('Please attach a file to upload.')

    setStatus('uploading')
    setProgress(0)
    await simulateUpload()

    try {
      await addNote({
        meta: {
          title: form.title.trim(),
          course: form.course.trim(),
          author: form.author.trim(),
          description: form.description.trim(),
          tags: parseTags(form.tags),
          pages: estimatePages(file.size),
        },
        file,
      })
      setStatus('done')
      onUploaded && onUploaded()
      // Reset after a short success beat.
      setTimeout(() => {
        setForm(EMPTY)
        setFile(null)
        setProgress(0)
        setStatus('idle')
        if (inputRef.current) inputRef.current.value = ''
      }, 1400)
    } catch (err) {
      console.log('[v0] upload error:', err && err.message)
      setError('Something went wrong while saving. Please try again.')
      setStatus('idle')
    }
  }

  const uploading = status === 'uploading'

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-card p-6 sm:p-8"
    >
      <div className="mb-6">
        <h2 className="font-serif text-2xl text-card-foreground">
          Contribute a set of notes
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Drop in your lecture notes, summaries, or study guides. Large scans and
          multi-hundred-page PDFs are welcome.
        </p>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-border bg-secondary/40 hover:border-foreground/30'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          onChange={(e) => handleFile(e.target.files && e.target.files[0])}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Choose a file to upload"
        />
        <div className="pointer-events-none flex flex-col items-center">
          <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-card text-primary shadow-sm">
            <FileUp className="size-5" aria-hidden="true" />
          </span>
          {file ? (
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm">
              <span className="max-w-[16rem] truncate font-medium text-card-foreground">
                {file.name}
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                {formatBytes(file.size)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  if (inputRef.current) inputRef.current.value = ''
                }}
                aria-label="Remove file"
                className="rounded p-0.5 text-muted-foreground hover:text-destructive"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm font-medium text-card-foreground">
                Drag &amp; drop a file here, or{' '}
                <span className="text-primary underline underline-offset-2">
                  browse
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                PDF, DOCX, images — supports files of 50MB+
              </p>
            </>
          )}
        </div>
      </div>

      {/* Progress bar */}
      {(uploading || status === 'done') && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-card-foreground">
              {status === 'done' ? (
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
              )}
              {status === 'done' ? 'Upload complete' : `Uploading ${file ? formatBytes(file.size) : ''}…`}
            </span>
            <span className="font-mono text-muted-foreground">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Metadata fields */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Note title" required>
          <input
            type="text"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            placeholder="e.g. Organic Chemistry — Reaction Mechanisms"
            className={inputClass}
          />
        </Field>
        <Field label="Course / subject code">
          <input
            type="text"
            value={form.course}
            onChange={(e) => update('course', e.target.value)}
            placeholder="e.g. CHEM 201"
            className={inputClass}
          />
        </Field>
        <Field label="Author name">
          <input
            type="text"
            value={form.author}
            onChange={(e) => update('author', e.target.value)}
            placeholder="Your name"
            className={inputClass}
          />
        </Field>
        <Field label="Tags (comma-separated)">
          <input
            type="text"
            value={form.tags}
            onChange={(e) => update('tags', e.target.value)}
            placeholder="alkenes, exam-prep, diagrams"
            className={inputClass}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description / summary">
            <textarea
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              rows={4}
              placeholder="What's covered, how detailed, and who it's best for…"
              className={`${inputClass} resize-y`}
            />
          </Field>
        </div>
      </div>

      {error && (
        <p className="mt-4 text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={uploading}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-foreground px-5 py-3 text-sm font-semibold text-background transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
      >
        {uploading ? 'Uploading…' : 'Publish to library'}
      </button>
    </form>
  )
}

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20'

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
        {required && <span className="text-primary"> *</span>}
      </span>
      {children}
    </label>
  )
}
