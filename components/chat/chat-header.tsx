'use client'

import { BookText, Brain, Menu, Settings, UserCircle } from 'lucide-react'
import { OrbVisualization } from '@/components/orb-visualization'
import { PERSONAS, type PersonaId } from '@/lib/ai-providers'
import type { Sentiment } from './message-bubble'

interface ChatHeaderProps {
  sidebarOpen: boolean
  currentTitle: string
  lastSentiment: Sentiment
  sentimentEmojis: Record<Sentiment, string>
  isListening: boolean
  showMemories: boolean
  showKnowledge: boolean
  activePersona?: PersonaId | null
  onToggleSidebar: () => void
  onActivateVoice: () => void
  onToggleMemories: () => void
  onToggleKnowledge: () => void
  onOpenSettings: () => void
}

/**
 * The header bar above the message thread. Contains the sidebar
 * toggle, current chat title, the sentiment indicator, the voice-mode
 * orb button, and toggles for the memories/knowledge drawers + settings.
 *
 * Mobile polish (fix 2.9):
 *   - Smaller padding on icon-only buttons (p-1.5 sm:p-2)
 *   - Title truncates more aggressively on mobile (max-w-[100px] sm:max-w-xs)
 *   - 44px-min hit targets retained via min-h/min-w
 */
export function ChatHeader({
  sidebarOpen,
  currentTitle,
  lastSentiment,
  sentimentEmojis,
  isListening,
  showMemories,
  showKnowledge,
  activePersona,
  onToggleSidebar,
  onActivateVoice,
  onToggleMemories,
  onToggleKnowledge,
  onOpenSettings,
}: ChatHeaderProps) {
  return (
    <header className="h-14 sm:h-16 glass-header flex items-center justify-between px-3 sm:px-4 md:px-6 z-10 shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {/* Menu button — always visible when sidebar is closed (fix 2.1) */}
        {!sidebarOpen && (
          <button
            onClick={onToggleSidebar}
            aria-label="Open sidebar"
            className="min-w-[36px] min-h-[36px] p-1.5 hover:bg-white/5 rounded-lg text-slate-600 dark:text-zinc-400 transition-colors border border-slate-200/50 dark:border-white/5 shrink-0"
          >
            <Menu size={20} />
          </button>
        )}
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm max-w-[100px] xs:max-w-[140px] sm:max-w-xs truncate">
            {currentTitle || 'Nino Companion'}
          </h2>
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
        </div>
      </div>

      {/* Header Right Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 shrink-0">
        {/* Active persona badge — small chip showing which persona is in use */}
        {activePersona && activePersona !== 'default' && (
          <div
            className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-50/80 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-900/40 text-xs font-semibold text-violet-700 dark:text-violet-300"
            title={`Active persona: ${PERSONAS[activePersona]?.label || activePersona}`}
          >
            <UserCircle size={12} />
            <span>{PERSONAS[activePersona]?.label || activePersona}</span>
          </div>
        )}

        {/* Pulsing sentiment indicator — hidden on mobile */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 text-xs font-semibold border border-white/5">
          <span>Sentiment:</span>
          <span className="text-violet-600 dark:text-violet-400 font-bold capitalize">
            {sentimentEmojis[lastSentiment]} {lastSentiment}
          </span>
        </div>

        {/* Collapsed Orb visualization in the header */}
        <button
          type="button"
          onClick={onActivateVoice}
          aria-label="Activate voice live mode"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-slate-200/50 dark:border-white/10 shadow-sm overflow-hidden flex items-center justify-center bg-white/5 backdrop-blur-md hover:scale-105 active:scale-95 transition-all cursor-pointer focus:outline-none shrink-0"
          title="Activate Voice Live Mode"
        >
          <OrbVisualization
            sentiment={lastSentiment}
            isListening={isListening}
            className="w-9 h-9 sm:w-10 sm:h-10"
          />
        </button>

        {/* Memories toggle */}
        <button
          onClick={onToggleMemories}
          aria-label="Toggle memories panel"
          aria-pressed={showMemories}
          className={`min-w-[36px] min-h-[36px] p-1.5 sm:p-2 rounded-lg border transition-all shrink-0 ${
            showMemories
              ? 'bg-violet-50 border-violet-200 text-violet-600 dark:bg-violet-950/20 dark:border-violet-900/50 dark:text-violet-400'
              : 'border-slate-200/50 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-400'
          }`}
          title="Toggle Nino's Memory Panel"
        >
          <Brain size={18} />
        </button>

        {/* Knowledge Base toggle */}
        <button
          onClick={onToggleKnowledge}
          aria-label="Toggle knowledge base panel"
          aria-pressed={showKnowledge}
          className={`min-w-[36px] min-h-[36px] p-1.5 sm:p-2 rounded-lg border transition-all shrink-0 ${
            showKnowledge
              ? 'bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-emerald-400'
              : 'border-slate-200/50 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-400'
          }`}
          title="Toggle Nino's Knowledge Base"
        >
          <BookText size={18} />
        </button>

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="min-w-[36px] min-h-[36px] p-1.5 sm:p-2 rounded-lg border border-slate-200/50 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-400 transition-all shrink-0"
          title="Settings"
        >
          <Settings size={18} />
        </button>
      </div>
    </header>
  )
}