'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

export interface SlashCommand {
  cmd: string
  desc: string
  icon: React.ReactNode
  prefix?: string
  action?: () => void
}

interface UseSlashCommandsReturn {
  showSlashMenu: boolean
  selectedIndex: number
  filtered: SlashCommand[]
  handleInputChange: (val: string) => void
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void
  executeSelected: (extraHandler?: (cmd: SlashCommand) => void) => void
  close: () => void
}

/**
 * Encapsulates the slash-command menu UX: filtering, keyboard
 * navigation, and command execution. Keeps chat-page.tsx lean.
 */
export function useSlashCommands(
  commands: SlashCommand[],
  onExecute: (cmd: SlashCommand) => void
): UseSlashCommandsReturn {
  const [showSlashMenu, setShowSlashMenu] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef('')

  const filtered = useMemo(() => {
    if (!showSlashMenu) return []
    return commands.filter((c) => c.cmd.startsWith(inputRef.current))
  }, [commands, showSlashMenu])

  const handleInputChange = useCallback(
    (val: string) => {
      inputRef.current = val
      if (val.startsWith('/') && !val.includes(' ')) {
        const matches = commands.filter((c) => c.cmd.startsWith(val))
        if (matches.length > 0) {
          setShowSlashMenu(true)
          setSelectedIndex(0)
        } else {
          setShowSlashMenu(false)
        }
      } else {
        setShowSlashMenu(false)
      }
    },
    [commands]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!showSlashMenu) return
      const matches = commands.filter((c) => c.cmd.startsWith(inputRef.current))
      if (matches.length === 0) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % matches.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + matches.length) % matches.length)
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        const selected = matches[selectedIndex]
        if (selected) {
          onExecute(selected)
          setShowSlashMenu(false)
        }
      } else if (e.key === 'Escape') {
        setShowSlashMenu(false)
      }
    },
    [commands, showSlashMenu, selectedIndex, onExecute]
  )

  const executeSelected = useCallback(
    (extraHandler?: (cmd: SlashCommand) => void) => {
      const matches = filtered
      const selected = matches[selectedIndex]
      if (selected) {
        onExecute(selected)
        if (extraHandler) extraHandler(selected)
        setShowSlashMenu(false)
      }
    },
    [filtered, selectedIndex, onExecute]
  )

  const close = useCallback(() => setShowSlashMenu(false), [])

  return {
    showSlashMenu,
    selectedIndex,
    filtered,
    handleInputChange,
    handleKeyDown,
    executeSelected,
    close,
  }
}