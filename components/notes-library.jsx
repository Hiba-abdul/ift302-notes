'use client'

import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Library, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { deleteNote, formatBytes, getAllNotes } from '@/lib/notes-db'
import UploadForm from './upload-form'
import NoteCard from './note-card'

export default function NotesLibrary() {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [activeCourse, setActiveCourse] = useState('all')
  const [showUpload, setShowUpload] = useState(false)

  async function refresh() {
    try {
      const all = await getAllNotes()
      setNotes(all)
    } catch (err) {
      console.log('[v0] failed to load notes:', err && err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const courses = useMemo(() => {
    const set = new Set()
    notes.forEach((n) => n.course && set.add(n.course))
    return Array.from(set).sort()
  }, [notes])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notes.filter((n) => {
      if (activeCourse !== 'all' && n.course !== activeCourse) return false
      if (!q) return true
      const haystack = [
        n.title,
        n.course,
        n.author,
        n.description,
        (n.tags || []).join(' '),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [notes, query, activeCourse])

  const totalSize = useMemo(
    () => notes.reduce((sum, n) => sum + (n.fileSize || 0), 0),
    [notes],
  )
  const totalPages = useMemo(
    () => notes.reduce((sum, n) => sum + (n.pages || 0), 0),
    [notes],
  )

  async function handleDelete(id) {
    await deleteNote(id)
    refresh()
  }

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
              <Library className="size-4" aria-hidden="true" />
            </span>
            <span className="font-serif text-lg font-medium tracking-tight">
              Marginalia
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowUpload((s) => !s)
              if (!showUpload) {
                setTimeout(
                  () => window.scrollTo({ top: 320, behavior: 'smooth' }),
                  50,
                )
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {showUpload ? (
              <X className="size-4" aria-hidden="true" />
            ) : (
              <Plus className="size-4" aria-hidden="true" />
            )}
            {showUpload ? 'Close' : 'Upload notes'}
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pb-2 pt-14 sm:pt-20">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <BookOpen className="size-3.5 text-primary" aria-hidden="true" />
          A quiet, focused library for student notes
        </p>
        <h1 className="max-w-3xl text-balance font-serif text-5xl leading-[1.05] tracking-tight text-foreground sm:text-6xl">
          Where good notes find their second readers.
        </h1>
        <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground">
          Upload your study material, tag it richly, and let others discover it in
          seconds. Everything lives privately in your browser — no accounts, no
          servers.
        </p>

        <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
          <Stat label="Notes archived" value={notes.length} />
          <Stat label="Total pages" value={totalPages.toLocaleString()} />
          <Stat label="Library size" value={formatBytes(totalSize)} />
        </dl>
      </section>

      {/* Upload panel */}
      {showUpload && (
        <section className="mx-auto mt-8 max-w-6xl px-5">
          <UploadForm
            onUploaded={() => {
              refresh()
              setShowUpload(false)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        </section>
      )}

      {/* Search + filters */}
      <section className="mx-auto mt-12 max-w-6xl px-5">
        <div className="flex flex-col gap-4 border-y border-border py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, tag, description, or course…"
              className="w-full rounded-xl border border-input bg-card py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              aria-label="Search notes"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-sm">
            <SlidersHorizontal
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Chip
              active={activeCourse === 'all'}
              onClick={() => setActiveCourse('all')}
            >
              All
            </Chip>
            {courses.map((c) => (
              <Chip
                key={c}
                active={activeCourse === c}
                onClick={() => setActiveCourse(c)}
              >
                {c}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      {/* Grid */}
      <section className="mx-auto max-w-6xl px-5 pb-24 pt-8">
        {loading ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Loading your library…
          </p>
        ) : filtered.length === 0 ? (
          <EmptyState
            hasNotes={notes.length > 0}
            onUpload={() => setShowUpload(true)}
          />
        ) : (
          <>
            <p className="mb-5 text-sm text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? 'note' : 'notes'}
              {query || activeCourse !== 'all' ? ' found' : ' in your library'}
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((note) => (
                <NoteCard key={note.id} note={note} onDelete={handleDelete} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <dd className="font-serif text-3xl text-foreground">{value}</dd>
      <dt className="mt-0.5 text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
    </div>
  )
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 font-medium transition ${
        active
          ? 'border-foreground bg-foreground text-background'
          : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
      }`}
    >
      {children}
    </button>
  )
}

function EmptyState({ hasNotes, onUpload }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-20 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
        <BookOpen className="size-6" aria-hidden="true" />
      </span>
      <h3 className="font-serif text-2xl text-card-foreground">
        {hasNotes ? 'No matching notes' : 'Your library is empty'}
      </h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {hasNotes
          ? 'Try a different search term or clear the active filter.'
          : 'Upload your first set of notes to start building a searchable, downloadable collection.'}
      </p>
      {!hasNotes && (
        <button
          type="button"
          onClick={onUpload}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" aria-hidden="true" />
          Upload notes
        </button>
      )}
    </div>
  )
}
