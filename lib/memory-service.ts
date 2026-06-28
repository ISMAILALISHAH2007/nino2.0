// lib/memory-service.ts
import { generateText } from 'ai'
import { getModel } from './ai-providers'

export const MEMORY_CATEGORIES = ['preference', 'fact', 'context', 'goal'] as const
export type MemoryCategory = typeof MEMORY_CATEGORIES[number]

export interface Memory {
  key: string
  value: string
  importance: number
  category?: string
}

export async function extractMemories(userMessage: string, assistantResponse: string): Promise<Memory[]> {
  try {
    const model = getModel() // gets the working provider (e.g. OpenRouter)

    const { text } = await generateText({
      model,
      system: `You are a memory extraction system for an AI learning companion.
Your job is to identify and extract important facts and preferences that Nino should remember about the user.

Extract facts like:
- User's name, age, location
- Preferences (food, music, hobbies, work)
- Goals and aspirations
- Important dates and events
- Interests and expertise
- Personal relationships
- Health and lifestyle information

Choose category based on type:
- "preference" — user preferences/likes/dislikes (favorite food, music taste, work style)
- "fact" — biographical info, identity, relationships, work role
- "context" — current situation, recent events, ongoing projects
- "goal" — aspirations, targets, things user wants to achieve

Return a JSON array of memory objects with structure: [{"key": "fact_name", "value": "fact_content", "importance": 1-5, "category": "preference|fact|context|goal"}]
Only return the JSON array, no other text.
If no memorable facts found, return: []`,
      prompt: `User message: "${userMessage}"

Assistant response: "${assistantResponse}"

Extract and remember important facts about the user.`,
      temperature: 0.3,
      maxOutputTokens: 500,
    })

    try {
      // Extract JSON from the response
      const jsonMatch = text.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const memories = JSON.parse(jsonMatch[0])
        if (!Array.isArray(memories)) return []
        // Validate each entry, default missing/garbage category to 'fact'
        return memories
          .filter((m: any) => m && typeof m.key === 'string' && typeof m.value === 'string')
          .map((m: any) => {
            const rawCategory = typeof m.category === 'string' ? m.category.toLowerCase() : ''
            const category = (MEMORY_CATEGORIES as readonly string[]).includes(rawCategory)
              ? rawCategory
              : 'fact'
            const importance = Math.min(5, Math.max(1, Number(m.importance) || 3))
            return {
              key: String(m.key),
              value: String(m.value),
              importance,
              category,
            }
          })
      }
    } catch (e) {
      console.warn('Failed to parse memories:', e)
    }

    return []
  } catch (error) {
    console.error('Memory extraction error:', error)
    return []
  }
}

export function buildMemoryContext(memories: Array<{ key: string; value: string; importance?: number }>): string {
  if (memories.length === 0) return ''

  const memoryText = memories
    .sort((a, b) => (b.importance ?? 1) - (a.importance ?? 1)) // Highest importance first
    .slice(0, 15) // Limit to top 15 facts
    .map((m) => `${m.key}: ${m.value}`)
    .join('\n')

  return `Known facts about the user:\n${memoryText}`
}
