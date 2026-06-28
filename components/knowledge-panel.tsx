'use client'

import { useEffect, useRef, useState } from 'react'
import { BookText, FileUp, Loader2, Trash2, Power, PowerOff, AlertCircle } from 'lucide-react'
import {
  uploadDocumentAction,
  listDocumentsAction,
  deleteDocumentAction,
  toggleDocumentAction,
  type DocumentSummary,
} from '@/app/actions/documents'

// Mirror of KB_MAX_FILE_BYTES from lib/kb-service.ts. We avoid importing the
// service module directly from this client component because it pulls in
// `pg` via lib/db — server-only code that Turbopack would otherwise try
// to bundle for the browser. Keep this number in sync with the server.
const KB_MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB

/**
 * Knowledge Base panel — upload, list, activate/deactivate, and delete
 * user-owned documents used for retrieval-augmented chat.
 *
 * The panel is intentionally self-contained: it owns its own loading and
 * error state, talks to the server via the actions module, and only
 * needs the file <input> ref passed in for the drop zone.
 */
export function KnowledgePanel() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    refresh()
  }, [])

  async function refresh() {
    setLoading(true)
    try {
      const docs = await listDocumentsAction()
      setDocuments(docs)
    } catch (e: any) {
      setError(e?.message || 'Failed to load documents')
    } finally {
      setLoading(false)
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    for (const file of Array.from(files)) {
      if (file.size > KB_MAX_FILE_BYTES) {
        setError(`${file.name} exceeds the 10 MB limit`)
        continue
      }
      await uploadOne(file)
    }
    await refresh()
  }

  async function uploadOne(file: File) {
    setUploading(true)
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const result = reader.result as string
          // Strip the data URL prefix; server only wants raw base64.
          const comma = result.indexOf(',')
          resolve(comma >= 0 ? result.slice(comma + 1) : result)
        }
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })
      await uploadDocumentAction({
        name: file.name,
        mimeType: file.type || 'text/plain',
        sizeBytes: file.size,
        base64,
      })
    } catch (e: any) {
      setError(`Could not upload ${file.name}: ${e?.message || 'unknown error'}`)
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this document and all its chunks?')) return
    try {
      await deleteDocumentAction(id)
      setDocuments((prev) => prev.filter((d) => d.id !== id))
    } catch (e: any) {
      setError(e?.message || 'Delete failed')
    }
  }

  async function handleToggle(d: DocumentSummary) {
    try {
      const next = !d.isActive
      await toggleDocumentAction(d.id, next)
      setDocuments((prev) => prev.map((x) => (x.id === d.id ? { ...x, isActive: next } : x)))
    } catch (e: any) {
      setError(e?.message || 'Toggle failed')
    }
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  }

  return (
    <div className="flex flex-col gap-3 text-slate-800 dark:text-zinc-100">
      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFiles(e.dataTransfer.files)
        }}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        className={`flex flex-col items-center justify-center gap-2 px-4 py-6 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${
          dragOver
            ? 'border-violet-500 bg-violet-500/10'
            : 'border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] hover:border-violet-400 hover:bg-violet-500/5'
        }`}
      >
        {uploading ? (
          <Loader2 size={20} className="animate-spin text-violet-500" />
        ) : (
          <FileUp size={20} className="text-violet-500" />
        )}
        <div className="text-center">
          <p className="text-xs font-bold">
            {uploading ? 'Uploading & chunking…' : 'Drop a file or click to upload'}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-0.5">
            .txt · .md · .csv · .json · .pdf · up to 10 MB
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.csv,.json,.pdf,text/plain,text/markdown,text/csv,application/json,application/pdf"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            // Reset so the same file can be re-picked later
            e.target.value = ''
          }}
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-700/70 hover:text-red-700 dark:text-red-300/70 dark:hover:text-red-300 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center justify-between mt-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
          Your Library
        </span>
        <span className="text-[10px] text-slate-400 dark:text-zinc-600">
          {documents.length} {documents.length === 1 ? 'doc' : 'docs'}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10 text-slate-400 dark:text-zinc-600">
          <Loader2 size={16} className="animate-spin" />
        </div>
      ) : documents.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-8 px-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/50 dark:border-white/5">
          <BookText size={20} className="text-slate-400 dark:text-zinc-600 mb-2" />
          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">No documents yet</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-1 leading-relaxed">
            Upload notes, papers, or PDFs and Nino will cite them when answering.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {documents.map((d) => (
            <li
              key={d.id}
              className={`flex items-start gap-2 px-3 py-2.5 rounded-xl border transition-all ${
                d.isActive
                  ? 'bg-violet-500/5 border-violet-500/20'
                  : 'bg-slate-50 dark:bg-white/[0.02] border-slate-200/50 dark:border-white/5 opacity-70'
              }`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" title={d.name}>
                  {d.name}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-0.5">
                  {formatSize(d.sizeBytes)} · {d.chunkCount} chunk{d.chunkCount === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggle(d)}
                className={`shrink-0 p-1.5 rounded-lg transition-all ${
                  d.isActive
                    ? 'text-emerald-500 hover:bg-emerald-500/10'
                    : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-white/5'
                }`}
                title={d.isActive ? 'Pause retrieval (excluded from search)' : 'Resume retrieval'}
              >
                {d.isActive ? <Power size={12} /> : <PowerOff size={12} />}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(d.id)}
                className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-all"
                title="Delete document"
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}