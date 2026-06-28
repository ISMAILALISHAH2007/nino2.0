'use client'

import { Code, Compass, Lightbulb, Sparkles } from 'lucide-react'

interface EmptyStateProps {
  userName: string
  onSuggestionSelect: (text: string) => void
}

/**
 * Welcome screen shown when there are no messages yet in the
 * current chat session. Includes the animated orb greeting and
 * four clickable prompt-suggestion cards.
 *
 * Mobile polish:
 *   - Smaller heading sizes below `sm`
 *   - Tighter padding on prompt cards
 *   - max-w-[92vw] safety net for very small phones
 */
export function EmptyState({ userName, onSuggestionSelect }: EmptyStateProps) {
  const suggestions = [
    {
      text: 'Practice conversational French with me',
      desc: 'Starts an interactive dialogue session',
      icon: <Compass className="text-emerald-500" size={18} />,
    },
    {
      text: 'Explain Quantum Computing simply',
      desc: 'Breaks down complex mechanics',
      icon: <Lightbulb className="text-amber-500" size={18} />,
    },
    {
      text: 'Create a responsive web game in HTML',
      desc: 'Generates client-side execution workspace',
      icon: <Code className="text-blue-500" size={18} />,
    },
    {
      text: 'What is your favorite topic to discuss?',
      desc: 'Asks Nino about learning objectives',
      icon: <Sparkles className="text-violet-500" size={18} />,
    },
  ]

  return (
    <div className="flex flex-col items-center justify-center min-h-[72vh] text-center max-w-2xl mx-auto p-4 sm:p-6 font-sans w-full">
      <div className="relative w-20 h-20 sm:w-24 sm:h-24 mb-6 sm:mb-8 group cursor-pointer flex items-center justify-center select-none">
        {/* Glow Backdrop */}
        <div className="absolute inset-0 bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-500 rounded-full blur-xl opacity-60 group-hover:opacity-80 group-hover:scale-110 transition-all duration-500 animate-pulse" />
        {/* Dynamic Morphing Inner Orb */}
        <div className="absolute w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-violet-600 via-pink-500 via-indigo-600 to-cyan-400 animate-spin-slow animate-morph-1 shadow-2xl transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-cyan-500 via-violet-500 to-pink-500 opacity-80 animate-morph-2 mix-blend-screen" />
        <Sparkles size={20} className="relative z-10 text-white animate-pulse" />
      </div>

      {/* Welcome Header — responsive text sizes */}
      <h3 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-2 bg-gradient-to-r from-violet-500 via-pink-500 via-amber-400 to-emerald-400 bg-clip-text text-transparent animate-gradient-flow select-none py-1 break-words max-w-full">
        Hello, {userName}.
      </h3>
      <h4 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-700 dark:text-zinc-300 mb-6 sm:mb-8 tracking-tight break-words max-w-full">
        How can I help you today?
      </h4>

      <p className="text-slate-500 dark:text-zinc-400 text-sm mb-8 sm:mb-10 max-w-md leading-relaxed px-2">
        Type your message below or try a quick macro command using{' '}
        <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 font-mono text-xs font-bold text-violet-500">
          /
        </code>{' '}
        to trigger next-generation learning workflows.
      </p>

      {/* Prompt suggestions — tighter padding on mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 w-full">
        {suggestions.map((item, idx) => (
          <button
            key={idx}
            onClick={() => onSuggestionSelect(item.text)}
            className="flex items-start gap-3 sm:gap-4 p-3 sm:p-4 rounded-2xl text-left transition-all duration-200 group border border-slate-200/50 dark:border-white/5 bg-white/5 hover:bg-white/10 dark:hover:bg-white/10 hover:border-violet-500/30 dark:hover:border-violet-500/20 active:scale-[0.98] shadow-sm cursor-pointer hover:shadow-md hover:shadow-violet-500/5"
          >
            <span className="shrink-0 mt-0.5 p-2 bg-slate-100 dark:bg-white/5 rounded-xl text-slate-600 dark:text-zinc-300 group-hover:bg-violet-600/10 group-hover:text-violet-500 transition-colors">
              {item.icon}
            </span>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 block group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors leading-normal break-words">
                {item.text}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5 block truncate leading-normal">
                {item.desc}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}