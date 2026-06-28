'use client'

import { useState, useEffect } from 'react'
import { Monitor, Moon, Play, Sun } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { MemoriesPanel } from '@/components/memories-panel'
import { BackdropSelector } from '@/components/ui/backdrop-selector'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { useTheme, type ThemeMode } from '@/lib/hooks/use-theme'
import { PERSONAS, type PersonaId } from '@/lib/ai-providers'
import { useToast } from '@/lib/toast'

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

const THEME_SEGMENTS = [
  { value: 'light' as ThemeMode, label: 'Light', icon: <Sun size={12} /> },
  { value: 'dark' as ThemeMode, label: 'Dark', icon: <Moon size={12} /> },
  { value: 'system' as ThemeMode, label: 'Auto', icon: <Monitor size={12} /> },
]

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'settings' | 'memories'>('settings')
  const [aiProvider, setAiProvider] = useState('ollama')
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [voiceLanguage, setVoiceLanguage] = useState('en-US')
  const [voiceName, setVoiceName] = useState('')
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voiceRate, setVoiceRate] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.05
    const v = parseFloat(localStorage.getItem('nino-voice-rate') || '1.05')
    return isFinite(v) ? v : 1.05
  })
  const [voicePitch, setVoicePitch] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.0
    const v = parseFloat(localStorage.getItem('nino-voice-pitch') || '1.0')
    return isFinite(v) ? v : 1.0
  })
  const [persona, setPersona] = useState<PersonaId>('default')
  const [customPersonaPrompt, setCustomPersonaPrompt] = useState('')
  const [saving, setSaving] = useState(false)
  const { theme, setTheme } = useTheme()
  const toast = useToast()

  // Load browser voices
  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const loadAvailableVoices = () => {
        setVoices(window.speechSynthesis.getVoices())
      }
      loadAvailableVoices()
      window.speechSynthesis.onvoiceschanged = loadAvailableVoices
    }
  }, [])

  // Fetch settings on open
  useEffect(() => {
    if (isOpen) {
      fetch('/api/settings')
        .then((res) => {
          if (!res.ok) {
            if (res.status === 401) {
              window.location.href = '/sign-in'
              return null
            }
            throw new Error('Failed to load settings')
          }
          return res.json()
        })
        .then((data) => {
          if (data) {
            setAiProvider(data.aiProvider || 'ollama')
            setVoiceEnabled(data.voiceEnabled !== undefined ? data.voiceEnabled : true)
            setVoiceLanguage(data.voiceLanguage || 'en-US')
            setPersona(data.persona || 'default')
            setCustomPersonaPrompt(data.customPersonaPrompt || '')

            const savedVoice = localStorage.getItem('nino-voice') || ''
            setVoiceName(savedVoice)
          }
        })
        .catch(console.error)
    }
  }, [isOpen])

  async function handleLogout() {
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.href = '/sign-in'
          }
        }
      })
    } catch (e) {
      console.error('Logout failed:', e)
    }
  }

  async function handleSave() {
    setSaving(true)
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aiProvider,
          voiceEnabled,
          voiceLanguage,
          theme,
          persona,
          customPersonaPrompt: persona === 'custom' ? customPersonaPrompt : null,
        }),
      })

      if (response.ok) {
        toast.success('Settings saved')
        onClose()
      } else {
        toast.error('Failed to save settings. Please try again.')
      }
    } catch (error) {
      console.error('Failed to save settings:', error)
      toast.error('Failed to save settings. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function handleTestVoice() {
    if (typeof window === 'undefined') return
    const synth = window.speechSynthesis
    if (!synth) return
    try {
      synth.cancel()
      const u = new SpeechSynthesisUtterance(
        "Hi, I'm Nino. This is how I'll sound when reading your messages."
      )
      u.rate = voiceRate
      u.pitch = voicePitch
      u.lang = voiceLanguage
      const allVoices = synth.getVoices() || []
      if (voiceName) {
        const v = allVoices.find((vv) => vv.name === voiceName)
        if (v) u.voice = v
      }
      synth.speak(u)
    } catch (err) {
      console.error('Test voice failed:', err)
      toast.error('Could not preview voice in this browser.')
    }
  }

  function handleRateChange(v: number) {
    setVoiceRate(v)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('nino-voice-rate', String(v))
      } catch {
        /* ignore */
      }
    }
  }

  function handlePitchChange(v: number) {
    setVoicePitch(v)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('nino-voice-pitch', String(v))
      } catch {
        /* ignore */
      }
    }
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-none rounded-3xl border border-slate-200/40 dark:border-white/10 bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 shadow-2xl p-7"
      >
        <h2 className="text-2xl font-extrabold mb-5 tracking-tight bg-gradient-to-r from-violet-500 to-indigo-500 bg-clip-text text-transparent">Settings</h2>

        {/* Tabs */}
        <div className="flex gap-4 mb-6 border-b border-slate-200/50 dark:border-white/5">
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-2 text-sm font-semibold transition-all relative ${
              activeTab === 'settings'
                ? 'text-violet-600 dark:text-violet-400 font-bold'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200'
            }`}
          >
            Preferences
            {activeTab === 'settings' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-violet-500 rounded-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('memories')}
            className={`px-3 py-2 text-sm font-semibold transition-all relative ${
              activeTab === 'memories'
                ? 'text-violet-600 dark:text-violet-400 font-bold'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200'
            }`}
          >
            Memories
            {activeTab === 'memories' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-violet-500 rounded-full" />
            )}
          </button>
        </div>

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <>
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  AI Provider / Model
                </label>
                <select
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white/10 dark:bg-zinc-950/40 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
                >
                  <option value="ollama">Nino Pro (vision-capable)</option>
                  <option value="openrouter">Nino Text (fast)</option>
                  <option value="nvidia">Nino Coder (best for code)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  AI Persona
                </label>
                <select
                  value={persona}
                  onChange={(e) => setPersona(e.target.value as PersonaId)}
                  className="w-full px-3.5 py-2.5 bg-white/10 dark:bg-zinc-950/40 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
                >
                  {Object.entries(PERSONAS).map(([id, def]) => (
                    <option key={id} value={id}>
                      {def.label} — {def.description}
                    </option>
                  ))}
                </select>

                {persona === 'custom' && (
                  <div className="mt-3">
                    <label className="block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                      Custom System Prompt
                    </label>
                    <textarea
                      value={customPersonaPrompt}
                      onChange={(e) => setCustomPersonaPrompt(e.target.value.slice(0, 4000))}
                      rows={4}
                      placeholder="Describe how Nino should behave, what tone to use, what to avoid..."
                      className="w-full px-3.5 py-2.5 bg-white/10 dark:bg-zinc-950/40 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all text-xs resize-none"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      {customPersonaPrompt.length}/4000 characters
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 py-1">
                <input
                  type="checkbox"
                  id="voiceEnabled"
                  checked={voiceEnabled}
                  onChange={(e) => setVoiceEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 border-slate-300"
                />
                <label htmlFor="voiceEnabled" className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                  Enable Voice Companion Mode
                </label>
              </div>

              {voiceEnabled && (
                <div className="space-y-5 p-4 rounded-2xl bg-slate-100/50 dark:bg-white/5 border border-slate-200/40 dark:border-white/5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                      Voice Language
                    </label>
                    <select
                      value={voiceLanguage}
                      onChange={(e) => setVoiceLanguage(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white/20 dark:bg-zinc-950/40 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
                    >
                      <option value="en-US">English (US)</option>
                      <option value="en-GB">English (UK)</option>
                      <option value="es-ES">Spanish</option>
                      <option value="fr-FR">French</option>
                      <option value="de-DE">German</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                      Preferred Voice
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={voiceName}
                        onChange={(e) => {
                          setVoiceName(e.target.value)
                          localStorage.setItem('nino-voice', e.target.value)
                        }}
                        className="flex-1 min-w-0 px-3.5 py-2.5 bg-white/20 dark:bg-zinc-950/40 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-xs"
                      >
                        <option value="">Default Premium Natural Voice</option>
                        {voices
                          .filter((v) => v.lang.startsWith(voiceLanguage))
                          .map((v) => (
                            <option key={v.name} value={v.name}>
                              {v.name} ({v.localService ? 'Local' : 'Cloud'})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleTestVoice}
                        aria-label="Preview selected voice"
                        title="Preview selected voice"
                        className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200/60 dark:border-white/10 bg-violet-500/10 hover:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-bold text-xs active:scale-95 transition-all cursor-pointer"
                      >
                        <Play size={12} />
                        Test
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor="voice-rate"
                        className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider"
                      >
                        Speaking Rate
                      </label>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 tabular-nums">
                        {voiceRate.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      id="voice-rate"
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.05}
                      value={voiceRate}
                      onChange={(e) => handleRateChange(parseFloat(e.target.value))}
                      className="w-full accent-violet-600 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor="voice-pitch"
                        className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider"
                      >
                        Voice Pitch
                      </label>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 tabular-nums">
                        {voicePitch.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="voice-pitch"
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.05}
                      value={voicePitch}
                      onChange={(e) => handlePitchChange(parseFloat(e.target.value))}
                      className="w-full accent-violet-600 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  Theme Mode
                </label>
                <SegmentedControl
                  ariaLabel="Theme mode"
                  segments={THEME_SEGMENTS}
                  value={theme}
                  onChange={setTheme}
                  fullWidth
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  Ambient Backdrop Theme
                </label>
                <p className="text-[10px] text-slate-500 dark:text-zinc-500 -mt-1 mb-1.5">
                  Choose a preset palette or upload your own backdrop image.
                </p>
                <BackdropSelector />
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200/80 dark:border-white/5 text-xs font-bold bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all text-slate-600 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-95 transition-all disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>

            <div className="border-t border-slate-200/50 dark:border-white/5 mt-6 pt-5">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2.5 px-4 rounded-xl border border-red-500/20 text-red-500 hover:bg-red-500/10 active:scale-95 transition-all text-xs font-bold"
              >
                Logout Account
              </button>
            </div>
          </>
        )}

        {/* Memories Tab */}
        {activeTab === 'memories' && (
          <>
            <div className="space-y-4 max-h-[50vh] overflow-y-auto scrollbar-none pr-1">
              <MemoriesPanel activeMessages={[]} />
            </div>
            <div className="mt-8">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-95 transition-all"
              >
                Close Panel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}