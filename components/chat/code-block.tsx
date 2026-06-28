'use client'

import { useState } from 'react'
import { Check, Sparkles } from 'lucide-react'

interface CodeBlockProps {
  language: string
  code: string
  onPreview?: (title: string, code: string, lang: string) => void
}

/**
 * Markdown-style code fence with copy button and an optional
 * "preview" button that pushes the snippet into the artifact workspace.
 * Extracted from chat-page.tsx with no behavioral changes.
 */
export function CodeBlock({ language, code, onPreview }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const isRenderable = ['html', 'svg', 'xml', 'javascript', 'js', 'css'].includes(
    language?.toLowerCase()
  )

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-white/10 bg-zinc-950/80 shadow-2xl backdrop-blur-md text-left w-full">
      <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 bg-zinc-900/60 border-b border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 shrink-0" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 shrink-0" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 shrink-0" />
          <span className="text-[10px] font-bold text-zinc-500 uppercase ml-2 tracking-wider truncate">
            {language || 'code'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleCopy}
            type="button"
            aria-label="Copy code"
            className="text-[10px] font-bold text-zinc-400 hover:text-zinc-100 transition-colors flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/5 border border-white/5 active:scale-95"
          >
            {copied ? <Check size={12} className="text-emerald-400" /> : null}
            {copied ? 'COPIED!' : 'COPY'}
          </button>
          {isRenderable && onPreview && (
            <button
              onClick={() => onPreview(`${language.toUpperCase()} Artifact`, code, language)}
              type="button"
              aria-label="Preview code in artifact workspace"
              className="text-[10px] font-bold text-violet-400 hover:text-violet-100 transition-colors flex items-center gap-1.5 px-2.5 py-1 rounded bg-violet-600/10 border border-violet-500/20 active:scale-95"
            >
              <Sparkles size={12} />
              PREVIEW
            </button>
          )}
        </div>
      </div>
      <pre className="p-4 overflow-x-auto font-mono text-[11px] text-zinc-300 leading-relaxed max-w-full">
        <code>{code}</code>
      </pre>
    </div>
  )
}