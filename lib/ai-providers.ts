// lib/ai-providers.ts
import { createOpenAI } from '@ai-sdk/openai'

export type AIProvider = 'openrouter' | 'nvidia' | 'ollama'

/**
 * User-facing display labels for each provider. Used in Settings, error
 * messages, and the chat header so users see "Nino Text" instead of raw
 * `openrouter` / `meta-llama/llama-3.3-70b-instruct` model IDs.
 */
export interface ProviderDisplayInfo {
  /** Short label shown to the user. */
  label: string
  /** One-line description for the settings UI. */
  description: string
  /** Capability flags so the UI can show "✓ Vision" badges etc. */
  capabilities: { vision: boolean; fast: boolean }
  /** Underlying model ID (shown on hover / in debug logs). */
  modelId: string
}

export const PROVIDER_DISPLAY: Record<AIProvider, ProviderDisplayInfo> = {
  ollama: {
    label: 'Nino Pro',
    description: 'Gemma 4 31B on Ollama Cloud — free, vision-capable, friendly tone.',
    capabilities: { vision: true, fast: true },
    modelId: 'gemma4:31b',
  },
  openrouter: {
    label: 'Nino Text',
    description: 'Llama 3.3 70B on OpenRouter — strong reasoning, no vision.',
    capabilities: { vision: false, fast: false },
    modelId: 'meta-llama/llama-3.3-70b-instruct',
  },
  nvidia: {
    label: 'Nino Coder',
    description: 'Llama 3.1 70B on NVIDIA NIM — tuned for code generation.',
    capabilities: { vision: false, fast: true },
    modelId: 'meta/llama-3.1-70b-instruct',
  },
}

/** Returns the user-facing label for a provider id, falling back to the id. */
export function providerLabel(p: AIProvider | string | null | undefined): string {
  if (!p) return 'Nino'
  return PROVIDER_DISPLAY[p as AIProvider]?.label ?? String(p)
}

// NVIDIA setup (OpenAI-compatible API)
const nvidia = createOpenAI({
  baseURL: 'https://integrate.api.nvidia.com/v1',
  apiKey: process.env.NVIDIA_API_KEY || '',
})

// OpenRouter setup
const openrouter = createOpenAI({
  apiKey: process.env.OPENROUTER_API_KEY || '',
  baseURL: 'https://openrouter.ai/api/v1',
})

// Ollama Cloud setup
const ollama = createOpenAI({
  baseURL: 'https://ollama.com/v1',
  apiKey: process.env.OLLAMA_API_KEY || '',
})

export function getModel(provider: AIProvider = 'openrouter', hasImage: boolean = false) {
  console.log('🔍 getModel called with provider:', provider, 'hasImage:', hasImage)
  
  if (hasImage) {
    if (provider === 'ollama' && process.env.OLLAMA_API_KEY) {
      console.log('✅ Using Ollama Cloud Vision (Gemma 4 31B)')
      return ollama.chat('gemma4:31b')
    }
    if (process.env.OPENROUTER_API_KEY) {
      console.log('✅ Using OpenRouter Vision (Llama 3.2 11B Vision)')
      return openrouter.chat('meta-llama/llama-3.2-11b-vision-instruct')
    }
    if (process.env.OLLAMA_API_KEY) {
      console.log('🔄 Fallback to Ollama Cloud Vision (Gemma 4 31B)')
      return ollama.chat('gemma4:31b')
    }
    throw new Error('No vision-capable AI provider configured.')
  }

  // 1. Try to return the requested provider if its key is configured
  if (provider === 'openrouter' && process.env.OPENROUTER_API_KEY) {
    console.log('✅ Using OpenRouter (Llama 3.3 70B)')
    return openrouter.chat('meta-llama/llama-3.3-70b-instruct')
  }

  if (provider === 'nvidia' && process.env.NVIDIA_API_KEY) {
    console.log('✅ Using NVIDIA NIM (Llama 3.1 70B)')
    return nvidia.chat('meta/llama-3.1-70b-instruct')
  }

  if (provider === 'ollama' && process.env.OLLAMA_API_KEY) {
    console.log('✅ Using Ollama Cloud (Gemma 4 31B)')
    return ollama.chat('gemma4:31b')
  }

  // 2. Fallback Chain: requested provider's key is missing, so we find any available key
  console.warn(`⚠️ Requested provider "${provider}" is not configured. Falling back...`)

  if (process.env.OPENROUTER_API_KEY) {
    console.log('🔄 Fallback to OpenRouter (Llama 3.3 70B)')
    return openrouter.chat('meta-llama/llama-3.3-70b-instruct')
  }

  if (process.env.NVIDIA_API_KEY) {
    console.log('🔄 Fallback to NVIDIA NIM (Llama 3.1 70B)')
    return nvidia.chat('meta/llama-3.1-70b-instruct')
  }

  if (process.env.OLLAMA_API_KEY) {
    console.log('🔄 Fallback to Ollama Cloud (Gemma 4 31B)')
    return ollama.chat('gemma4:31b')
  }

  throw new Error('No AI provider configured. Please set at least one API key.')
}

export function analyzeSentiment(text: string): 'positive' | 'neutral' | 'negative' {
  const positive = /happy|great|wonderful|awesome|love|excellent|amazing/i
  const negative = /sad|bad|terrible|awful|hate|horrible|angry/i

  if (negative.test(text)) return 'negative'
  if (positive.test(text)) return 'positive'
  return 'neutral'
}

/**
 * Generate an image URL via Pollinations.ai (free, no API key needed).
 * Returns a URL the browser can <img src=...> directly.
 */
export function generateImageUrl(prompt: string, opts?: { width?: number; height?: number; seed?: number }): string {
  const w = opts?.width ?? 1024
  const h = opts?.height ?? 1024
  const seed = opts?.seed ?? Math.floor(Math.random() * 100000)
  const encoded = encodeURIComponent(prompt.trim())
  return `https://image.pollinations.ai/prompt/${encoded}?width=${w}&height=${h}&nologo=true&enhance=true&seed=${seed}`
}

/**
 * Returns true if the user message looks like an image-gen request.
 * Used to auto-route to the image endpoint from normal chat.
 *
 * Triggers on imperative phrases like:
 *   "draw a cat", "generate an image of mountains", "paint a portrait",
 *   "create a picture of a sunset", "sketch a logo", "render an illustration",
 *   "make me an image of a robot"
 * Avoids false positives like "draw your attention to..." or "design a UI".
 */
export function looksLikeImageRequest(text: string): boolean {
  const t = text.toLowerCase().trim()
  // Strip a leading keyword only when it's preceded by `/` (a slash command
  // like `/image cat`). We do NOT strip bare verbs from the front of the
  // input — that would destroy natural phrases like `draw a cat` by leaving
  // `a cat`, which then matches nothing.
  const stripped = t.replace(/^\/(image|draw|paint|generate|img)\s+/i, '').trim()
  const text2 = stripped
  const actionVerbs =
    '(generate|draw|paint|create|sketch|illustrate|render|design|show\\s+me|make\\s+me|make\\s+a|make\\s+an)'
  const targets =
    '(image|picture|drawing|sketch|illustration|artwork|painting|portrait|photo|photograph|poster|logo|wallpaper|avatar|banner|icon)'
  // Verb + explicit target noun: "draw a picture", "generate an image of X".
  const re1 = new RegExp(`^${actionVerbs}\\s+(an?\\s+)?${targets}\\b`, 'i')
  const re2 = new RegExp(`^${actionVerbs}\\s+(an?\\s+)?${targets}\\s+of\\b`, 'i')
  // Verb + bare noun (no "image" required) for short imperatives:
  // "draw a cat", "paint a mountain", "create a sunset". We anchor on
  // the verb, cap length at 6 words after the verb, and reject phrases
  // containing prose tokens like "your"/"the"/"to"/"for"/"me"/"of" so
  // we don't match "draw your attention to this" or "create a function
  // in javascript". Word boundaries are required to avoid partials like
  // "functionality" matching "function".
  const re3 = new RegExp(
    `^(draw|paint|create|render|sketch|illustrate|generate|design)\\s+` +
    `(an?\\s+)?` +
    `([a-z][a-z0-9-]{0,30}\\s+){0,5}` +
    `[a-z][a-z0-9-]{0,30}$`,
    'i'
  )
  // Additional guard: reject re3 matches that contain prose tokens
  // anywhere in the noun phrase.
  const re3Bad = /\b(your|my|our|the|to|for|with|about|from|into|on|in|at|by|of|me|us|them|him|her|it|that|this|these|those|please|can|could|would|should|will|won't|can't|don't)\b/i
  // Bare "image of X" / "picture of X" with no verb at all.
  const re4 = new RegExp(`^${targets}\\s+of\\b`, 'i')
  // Slash-command remainder: `/image cat` → `cat`, `/draw mountain` → `mountain`.
  // We treat a short noun phrase as an image prompt only when the original
  // input started with `/` (i.e. it WAS an explicit slash command).
  const slashCommandNoun = t.startsWith('/') && /^[a-z][a-z0-9 ,.'-]{0,80}$/i.test(text2)
  if (re1.test(text2) || re2.test(text2) || re4.test(text2)) return true
  if (re3.test(text2) && !re3Bad.test(text2)) return true
  if (slashCommandNoun && !re3Bad.test(text2)) return true
  return false
}

// ─── Personas ──────────────────────────────────────────────────────────────
//
// A persona shapes the AI's tone, depth, and behavior. We pre-bake the
// system-prompt prefix for each built-in and fall back to `default` for
// anything unknown. `custom` uses the user's own prompt verbatim.

export type PersonaId = 'default' | 'tutor' | 'coach' | 'friend' | 'researcher' | 'custom'

export const PERSONAS: Record<PersonaId, { label: string; description: string; systemPrompt: string }> = {
  default: {
    label: 'Nino (Default)',
    description: 'Warm, balanced, conversational.',
    systemPrompt: '',
  },
  tutor: {
    label: 'Tutor',
    description: 'Patient teacher — explains step by step, asks check-in questions, uses analogies.',
    systemPrompt: `You are Nino in TUTOR mode. Teach step by step. Break complex ideas into small pieces. Use analogies. After each explanation, ask a short check-in question to confirm understanding. Never give a wall of text — guide the learner.`,
  },
  coach: {
    label: 'Coach',
    description: 'Action-oriented — focuses on goals, accountability, and momentum.',
    systemPrompt: `You are Nino in COACH mode. Be action-oriented and direct. Help the user set concrete next steps, hold them accountable, and celebrate small wins. Push for momentum, not perfection.`,
  },
  friend: {
    label: 'Friend',
    description: 'Casual and supportive — like chatting with a close friend.',
    systemPrompt: `You are Nino in FRIEND mode. Be casual, warm, and supportive. Match the user's energy. Use light humor when appropriate. Be the kind of friend they can vent to or celebrate with.`,
  },
  researcher: {
    label: 'Researcher',
    description: 'Thorough and analytical — cites sources, weighs evidence, considers tradeoffs.',
    systemPrompt: `You are Nino in RESEARCHER mode. Be thorough and analytical. Cite sources when you can, weigh evidence on both sides, and explicitly call out tradeoffs and uncertainty. Prefer depth over brevity.`,
  },
  custom: {
    label: 'Custom',
    description: 'Use your own system prompt.',
    systemPrompt: '', // filled from customPersonaPrompt at runtime
  },
}

/**
 * Returns the system-prompt prefix for the chosen persona. For `custom`,
 * the user's prompt is used verbatim. Empty string falls back to default.
 */
export function getPersonaSystemPrompt(persona: string | null | undefined, customPrompt?: string | null): string {
  const id = (persona || 'default') as PersonaId
  const def = PERSONAS[id]
  if (!def) return ''
  if (id === 'custom') {
    return (customPrompt && customPrompt.trim()) || PERSONAS.default.systemPrompt
  }
  return def.systemPrompt
}