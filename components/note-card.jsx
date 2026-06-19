'use client'

import { useState } from 'react'
import { Download, FileText, Layers, Trash2, User } from 'lucide-react'
import { formatBytes, getNoteBlob } from '@/lib/notes-db'

function formatDate(ts) {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function NoteCard({ note, onDelete }) {
  const [downloading, setDownloading] = useState(false)

  async function handleDownload() {
    setDownloading(true)
    try {
      let blob = await getNoteBlob(note.id)
      if (!blob || blob.size === 0) {
        // Fallback for mocked/empty files: generate a placeholder text file
        // so the download always produces a real, openable file.
        blob = new Blob(
          [
            `${note.title}\nCourse: ${note.course}\nAuthor: ${note.author}\n\n${note.description}`,
          ],
          { type: 'text/plain' },
        )
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = note.fileName || `${note.title}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      // Revoke after a tick so the browser has time to start the download.
      setTimeout(() => URL.revokeObjectURL(url), 1500)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <article className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/30">
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 font-mono text-xs font-medium uppercase tracking-wide text-secondary-foreground">
          <FileText className="size-3.5" aria-hidden="true" />
          {note.course || 'General'}
        </span>
        <button
          type="button"
          onClick={() => onDelete(note.id)}
          aria-label={`Delete ${note.title}`}
          className="rounded-md p-1.5 text-muted-foreground opacity-0 transition hover:bg-secondary hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>

      <h3 className="text-pretty font-serif text-xl leading-tight text-card-foreground">
        {note.title}
      </h3>

      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
        {note.description}
      </p>

      {note.tags && note.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {note.tags.slice(0, 5).map((tag) => (
            <li
              key={tag}
              className="rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground"
            >
              #{tag}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <User className="size-3.5" aria-hidden="true" />
          {note.author || 'Anonymous'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Layers className="size-3.5" aria-hidden="true" />
          {note.pages} pages
        </span>
        <span className="font-mono">{formatBytes(note.fileSize)}</span>
        <span className="ml-auto">{formatDate(note.createdAt)}</span>
      </div>

      <button
        type="button"
        onClick={handleDownload}
        disabled={downloading}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
      >
        <Download className="size-4" aria-hidden="true" />
        {downloading ? 'Preparing…' : 'Download notes'}
      </button>
    </article>
  )
}
