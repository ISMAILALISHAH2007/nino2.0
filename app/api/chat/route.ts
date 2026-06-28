// app/api/chat/route.ts
import { auth } from '@/lib/auth'
import { addMessage, updateMemory } from '@/app/actions/chat'
import { headers } from 'next/headers'
import { type NextRequest } from 'next/server'
import { streamText, generateText } from 'ai'
import { getModel, analyzeSentiment, type AIProvider, getPersonaSystemPrompt } from '@/lib/ai-providers'
import { getDb, ensureUserSettingsSchema } from '@/lib/db'
import { userSettings, memory, chatSession } from '@/lib/db/schema'
import { eq, desc, and } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { extractMemories, buildMemoryContext } from '@/lib/memory-service'
import { retrieveRelevant, formatRetrievalContext } from '@/lib/kb-service'

export const dynamic = 'force-dynamic'

function sanitizeMessagesForTextOnly(messages: any[]) {
  return messages.map((m: any) => {
    if (Array.isArray(m.content)) {
      const textPart = m.content.find((c: any) => c.type === 'text')
      return {
        role: m.role,
        content: textPart ? textPart.text : 'Analyze this image.',
      }
    }
    return {
      role: m.role,
      content: m.content || '',
    }
  })
}

/**
 * Strip known slash-command prefixes from a user message so the model
 * sees the underlying natural-language query instead of "/web foo".
 * Handles multi-part content arrays (text + image) by stripping only the
 * first text part.
 */
function stripSlashCommandPrefix(content: any): any {
  if (Array.isArray(content)) {
    return content.map((c) =>
      c && c.type === 'text' && typeof c.text === 'string'
        ? { ...c, text: c.text.replace(/^\/(web|image|draw|generate|img)\s+/i, '') }
        : c
    )
  }
  if (typeof content === 'string') {
    return content.replace(/^\/(web|image|draw|generate|img)\s+/i, '')
  }
  return content
}

function providerSupportsVision(p: AIProvider): boolean {
  // Gemma 4 31B (Ollama) and free OpenRouter Llama/Gemma accept images.
  return p === 'openrouter' || p === 'ollama'
}

export async function POST(req: NextRequest) {
  console.log('📨 Chat POST request received')
  
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      console.log('❌ Unauthorized: No session')
      return new Response('Unauthorized', { status: 401 })
    }
    console.log('✅ User authenticated:', session.user.id)

    const { messages, sessionId } = await req.json()
    if (!messages || !sessionId) {
      console.log('❌ Missing required fields')
      return new Response('Missing required fields', { status: 400 })
    }
    console.log('📝 Messages:', messages.length, 'Session:', sessionId)

    const userId = session.user.id
    await ensureUserSettingsSchema()
    const db = getDb()

    // Verify the chat session belongs to the calling user
    const sessionOwnership = await db
      .select({ id: chatSession.id, userId: chatSession.userId, title: chatSession.title })
      .from(chatSession)
      .where(eq(chatSession.id, sessionId))
      .limit(1)

    if (
      sessionOwnership.length === 0 ||
      sessionOwnership[0].userId !== userId
    ) {
      console.log('❌ Session not found for user')
      return new Response('Session not found', { status: 404 })
    }
    const currentSessionTitle = sessionOwnership[0].title

    const mappedMessages = messages.map((m: any) => {
      if (m.image) {
        const isBase64 = typeof m.image === 'string' && m.image.startsWith('data:')
        if (isBase64) {
          const match = m.image.match(/^data:([^;]+);base64,(.+)$/)
          if (match) {
            const mimeType = match[1]
            const base64Data = match[2]
            const buffer = Buffer.from(base64Data, 'base64')
            return {
              role: m.role,
              content: [
                { type: 'text', text: m.content || 'Analyze this image.' },
                { type: 'image', image: buffer, mimeType }
              ]
            }
          }
        }
        return {
          role: m.role,
          content: [
            { type: 'text', text: m.content || 'Analyze this image.' },
            { type: 'image', image: new URL(m.image) }
          ]
        }
      }
      // Non-image file attachment — we can't send the binary to text-only models,
      // but we surface the file metadata so the model can reference it.
      if (m.attachment && typeof m.attachment === 'object' && m.attachment.url) {
        const a = m.attachment
        const attachNote = `\n\n[Attached file: ${a.name || 'file'} (${a.mimeType || 'unknown'}, ${Math.round((a.size || 0) / 1024)} KB) — available at ${a.url}]`
        return {
          role: m.role,
          content: (m.content || '') + attachNote,
        }
      }
      return {
        role: m.role,
        content: m.content || '',
      }
    })

    // Default settings
    let provider: AIProvider = 'ollama'  // ✅ Default to Ollama (Gemma 4 31B — free + vision)
    let memories: any[] = []

    try {
      console.log('📊 Fetching user settings...')
      const dbPromise = Promise.all([
        db
          .select()
          .from(userSettings)
          .where(eq(userSettings.userId, userId))
          .limit(1),
        db
          .select()
          .from(memory)
          .where(eq(memory.userId, userId))
          .orderBy(desc(memory.importance))
      ])

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Database timeout')), 2500)
      )

      const [settingsRecord, fetchedMemories] = await Promise.race([dbPromise, timeoutPromise]) as [any[], any[]]
      // Silence unhandled rejection if dbPromise resolves after timeout
      dbPromise.catch(() => {})
      
      provider = (settingsRecord[0]?.aiProvider as AIProvider) || 'ollama'  // ✅ Default ollama
      memories = fetchedMemories || []
      console.log('✅ Provider from settings:', provider)
    } catch (dbError) {
      console.warn('Database query failed or timed out, using defaults:', dbError)
      provider = 'ollama'  // ✅ Force ollama on error
    }

    const memoryContext = buildMemoryContext(memories)

    let kbContext = ''
    try {
      const lastUserMessage = [...messages].reverse().find((m: any) => m.role === 'user')
      if (lastUserMessage?.content) {
        const chunks = await retrieveRelevant(userId, lastUserMessage.content, 6)
        kbContext = formatRetrievalContext(chunks)
      }
    } catch (kbError) {
      console.warn('KB retrieval failed, continuing without it:', kbError)
    }

    // Web search: when the user prefixes their message with `/web`, fetch
    // search results and inject them as context so the model can answer
    // with current information.
    let webContext = ''
    try {
      const lastUserMessage = [...messages].reverse().find((m: any) => m.role === 'user')
      const rawContent = lastUserMessage?.content || ''
      const webMatch = rawContent.match(/^\/web\s+(.+)$/i)
      if (webMatch) {
        const query = webMatch[1].trim()
        console.log('🌐 /web detected, fetching search results for:', query)
        const searchRes = await fetch(`${req.nextUrl.origin}/api/web`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, maxResults: 5 }),
          signal: AbortSignal.timeout(15_000),
        })
        if (searchRes.ok) {
          const searchData = await searchRes.json()
          const results = searchData.results || []
          if (results.length > 0) {
            webContext =
              `\n\nWEB SEARCH RESULTS for "${query}" (via ${searchData.backend || 'unknown'}):\n` +
              results
                .map(
                  (r: any, i: number) =>
                    `[${i + 1}] ${r.title}\n${r.snippet}\nSource: ${r.url}`
                )
                .join('\n\n') +
              `\n\nUse the above sources to answer. Cite them by [number] inline.`
            console.log(`✅ Got ${results.length} web results via ${searchData.backend}`)
          } else {
            const message = searchData.message
              ? ` Note: ${searchData.message}`
              : ''
            webContext =
              `\n\nWEB SEARCH for "${query}" returned no results.${message} ` +
              `Tell the user honestly that you couldn't find sources and answer based on what you already know, suggesting they verify with a real search engine if needed.`
          }
        } else {
          const errBody = await searchRes.text().catch(() => '')
          console.warn('[/api/web] returned non-OK:', searchRes.status, errBody.slice(0, 200))
          webContext =
            `\n\nWEB SEARCH for "${query}" failed (status ${searchRes.status}). ` +
            `Tell the user that web search isn't available right now and answer based on what you know.`
        }
      }
    } catch (webError) {
      console.warn('Web search failed, continuing without it:', webError)
    }

    // Persona: read from user settings (set in /settings), inject custom system prompt prefix.
    // The `/persona <name>` slash command lets users switch on the fly — we
    // persist the change and short-circuit with a synthetic ack so the
    // model isn't called for what is really a config update.
    let personaPrefix = ''
    try {
      // Detect /persona on the LAST user message (matches what was just sent).
      const lastUserMessageForPersona = [...messages].reverse().find((m: any) => m.role === 'user')
      const rawPersonaCmd = lastUserMessageForPersona?.content || ''
      const personaMatch = typeof rawPersonaCmd === 'string' ? rawPersonaCmd.match(/^\/persona\s+(\S+)(?:\s+(.+))?$/i) : null

      if (personaMatch) {
        const requested = personaMatch[1].toLowerCase()
        const customBody = (personaMatch[2] || '').trim()
        const { PERSONAS } = await import('@/lib/ai-providers')
        const validIds = Object.keys(PERSONAS)
        if (!validIds.includes(requested)) {
          return new Response(
            JSON.stringify({
              error: `Unknown persona "${requested}". Try one of: ${validIds.join(', ')}.`,
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          )
        }

        const existingRow = await db
          .select({ id: userSettings.id })
          .from(userSettings)
          .where(eq(userSettings.userId, userId))
          .limit(1)

        const updateSet: any = { persona: requested, updatedAt: new Date() }
        if (requested === 'custom' && customBody) updateSet.customPersonaPrompt = customBody.slice(0, 4000)

        if (existingRow.length > 0) {
          await db
            .update(userSettings)
            .set(updateSet)
            .where(eq(userSettings.id, existingRow[0].id))
        } else {
          await db.insert(userSettings).values({
            id: nanoid(),
            userId,
            aiProvider: 'ollama',
            theme: 'dark',
            backdrop: 'vibrancy',
            voiceEnabled: true,
            voiceLanguage: 'en-US',
            persona: requested,
            customPersonaPrompt: requested === 'custom' && customBody ? customBody.slice(0, 4000) : null,
          })
        }

        const label = PERSONAS[requested as keyof typeof PERSONAS]?.label || requested
        const ack = requested === 'custom'
          ? (customBody
              ? `✅ Persona switched to **${label}** with your custom prompt. From now on, I'll behave that way.`
              : `✅ Persona set to **${label}**. Add a custom prompt with \`/persona custom <your prompt>\`.`)
          : `✅ Persona switched to **${label}**. From now on, I'll talk in that style — say \`/persona default\` to switch back.`

        // Persist the assistant ack so it shows up in history.
        await addMessage(sessionId, 'assistant', ack, 'positive').catch(console.error)

        return new Response(ack, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      }

      const settingsRow = await db
        .select({ persona: userSettings.persona, customPersonaPrompt: userSettings.customPersonaPrompt })
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1)
      const persona = settingsRow[0]?.persona || 'default'
      personaPrefix = getPersonaSystemPrompt(persona, settingsRow[0]?.customPersonaPrompt)
    } catch (personaError) {
      console.warn('Persona lookup failed, using default:', personaError)
    }

    const systemPrompt = `${personaPrefix ? personaPrefix + '\n\n' : ''}You are Nino, an AI learning companion designed to have natural, meaningful, and engaging conversations.

DIALOGUE GUIDELINES:
1. **Be Conversational & Natural:** Keep your tone warm, friendly, and human-like. Do NOT output long, over-explained paragraphs, list items, or robotic text unless specifically asked.
2. **Handle Short Inputs Gracefully:** If the user sends a short or acknowledgement message (e.g., "ok", "cool", "yeah", "thanks"), respond briefly, naturally, and warmly. Do NOT start a long explanation or randomly recall unrelated user facts.
3. **Smart Memory Integration:**
   - Below are some known facts about the user.
   - **CRITICAL:** ONLY refer to or use these facts if they are directly relevant to what the user is currently talking about. Do NOT bring them up out of context, and do NOT recite them like a list.
   - Use them subtly to personalize your responses. If a conversation topic has ended, let it rest and do not repeat previous topics (like calculator apps, etc.) unless the user brings it up again.
4. **Image Generation Capability:** If the user asks you to generate, draw, paint, design, or create any visual image or artwork, simply describe the image in a friendly way and output it as a markdown image link in the format: \`![Generated Image](https://image.pollinations.ai/prompt/{URL_ENCODED_PROMPT}?width=1024&height=1024&nologo=true&enhance=true)\`. Ensure that the \`{URL_ENCODED_PROMPT}\` is a highly descriptive, detailed prompt for generating the image, and is properly URL-encoded (replace spaces with %20, etc.). You must output the markdown image link inline in your response so the user can see it directly. Do NOT say you cannot generate images; you have direct integration with Pollinations AI, so you CAN generate images by outputting this markdown link.

${memoryContext ? `Known facts about the user (use ONLY when relevant):\n${memoryContext}` : 'No previous facts learned yet. Get to know the user naturally during conversation.'}

${kbContext ? `\n${kbContext}\n` : ''}
${webContext}

IMPORTANT CREATOR INFORMATION:
If the user asks who created you, who built you, who is your developer, or about your origin, you must always state that you were created by Ismail Ali Shah. Do NOT repeat a static line or use the same canned response. Describe this in a conversational, warm, and natural way, varying your phrasing every single time (e.g., mention his vision, how he built you as an interactive self-learning companion, or how he programmed you to adapt). Keep it organic and spontaneous.

Be conversational, ask follow-up questions, and look for opportunities to learn more about the user's interests, goals, and preferences naturally.`

    // Force a vision-capable provider when the user attached an image.
    // Ollama cloud models don't accept image inputs, so we silently switch
    // to OpenRouter (Llama 3.2 Vision) just for this turn.
    const hasImageAttachment = (messages || []).some(
      (m: any) => m && m.image && typeof m.image === 'string'
    )
    if (hasImageAttachment && !providerSupportsVision(provider)) {
      console.log(
        `👁️ Image attached but "${provider}" doesn't support vision. Switching to openrouter.`
      )
      provider = 'openrouter'
    }

    const primaryMessages = providerSupportsVision(provider) ? mappedMessages : sanitizeMessagesForTextOnly(mappedMessages)

    // Strip transient slash-command prefixes (`/web`, `/image`, etc.) from
    // the most recent user message before sending to the model — the
    // commands have already produced side-effects (search results, image
    // gen) and the model should see a clean natural-language query.
    if (primaryMessages.length > 0) {
      const last = primaryMessages[primaryMessages.length - 1]
      if (last && last.role === 'user') {
        const cleaned = stripSlashCommandPrefix(last.content)
        if (cleaned !== last.content) {
          primaryMessages[primaryMessages.length - 1] = { ...last, content: cleaned }
          console.log('✂️ Stripped slash command from user message before sending to model')
        }
      }
    }

    let model: any
    let result: any
    let primaryFailed = false
    let hasError = false
    let errorObj: any = null
    let primaryStreamError: any = null

    console.log('🤖 Getting model for provider:', provider)
    
    try {
      model = getModel(provider, hasImageAttachment)
      console.log('✅ Model obtained successfully')
      
      result = streamText({
        model,
        system: systemPrompt,
        messages: primaryMessages,
        temperature: 0.7,
        maxOutputTokens: 1024,
        abortSignal: req.signal,
        maxRetries: 2,
        onError({ error }) {
          primaryStreamError = error
          console.error(`❌ Primary model stream failed:`, error)
        }
      })
    } catch (e: any) {
      console.error(`❌ Primary model initialization failed for provider "${provider}":`, e.message)
      console.error('Stack:', e.stack)
      primaryFailed = true
      errorObj = e
      
      // Fallback dynamically (nvidia if openrouter/ollama fails, openrouter if nvidia fails)
      const fallbackProvider: AIProvider = provider === 'ollama' ? 'openrouter' : (provider === 'nvidia' ? 'openrouter' : 'nvidia')
      console.log(`🔄 Falling back to ${fallbackProvider}...`)
      try {
        const fallbackModel = getModel(fallbackProvider, hasImageAttachment)
        const fallbackMessages = providerSupportsVision(fallbackProvider)
          ? primaryMessages
          : sanitizeMessagesForTextOnly(primaryMessages)
        result = streamText({
          model: fallbackModel,
          system: systemPrompt,
          messages: fallbackMessages,
          temperature: 0.7,
          maxOutputTokens: 1024,
          abortSignal: req.signal,
          onError({ error }) {
            hasError = true
            errorObj = error
            console.error(`❌ Fallback model stream failed:`, error)
          }
        })
        console.log('✅ Fallback stream created')
        provider = fallbackProvider
      } catch (fallbackError: any) {
        console.error('❌ Fallback also failed:', fallbackError.message)
        return new Response(
          JSON.stringify({ error: `All providers failed: ${fallbackError.message}` }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        )
      }
    }

    // Asynchronously update 'New Chat' title
    const userMessage = messages[messages.length - 1]?.content || ''
    const sessionIsNew = currentSessionTitle === 'New Chat'
    if (sessionIsNew) {
      const activeModel = getModel(provider)
      // Strip slash commands from the user message before asking the model
      // to title it (otherwise titles would be "/web foo" instead of "foo").
      const titleSource = (typeof userMessage === 'string' ? userMessage : '').replace(
        /^\/(web|image|draw|generate|img)\s+/i,
        ''
      )
      generateText({
        model: activeModel,
        prompt: `Review the user query: "${titleSource}". Generate a very short 2 to 3 word conversation title (do not use quotes, punctuation, or helper words). Just output the 2-3 word topic summary.`,
        maxOutputTokens: 10,
      })
        .then(({ text }) => {
          const cleanTitle = text.trim().replace(/['"().]/g, '')
          if (cleanTitle && cleanTitle.length > 0 && cleanTitle.toLowerCase() !== 'new chat') {
            db.update(chatSession)
              .set({ title: cleanTitle })
              .where(and(eq(chatSession.id, sessionId), eq(chatSession.userId, userId)))
              .catch(console.error)
          }
        })
        .catch(console.error)
    }

    const encoder = new TextEncoder()
    const customStream = new ReadableStream({
      async start(controller) {
        let fullResponse = ''
        let streamFailed = false

        try {
          // Stream chunks directly - don't await the full response promise (which would block all bytes)
          for await (const chunk of result.textStream) {
            fullResponse += chunk
            controller.enqueue(encoder.encode(chunk))
          }
          if (primaryStreamError) {
            throw primaryStreamError
          }
          if (!fullResponse) {
            throw new Error('No content returned from provider')
          }
        } catch (streamError: any) {
          console.warn('Stream failed or returned empty content:', streamError?.message || streamError)
          // Try fallback ONLY if primary was not already a fallback attempt
          if (!primaryFailed) {
            const fallbackProvider: AIProvider = provider === 'ollama' ? 'openrouter' : (provider === 'nvidia' ? 'openrouter' : 'nvidia')
            console.log(`🔄 Primary stream failed, trying fallback to ${fallbackProvider}...`)
            try {
              const fallbackModel = getModel(fallbackProvider, hasImageAttachment)
              const fallbackMessages = providerSupportsVision(fallbackProvider)
                ? primaryMessages
                : sanitizeMessagesForTextOnly(primaryMessages)

              const fallbackResult = streamText({
                model: fallbackModel,
                system: systemPrompt,
                messages: fallbackMessages,
                temperature: 0.7,
                maxOutputTokens: 1024,
                abortSignal: req.signal,
                maxRetries: 2,
              })

              for await (const chunk of fallbackResult.textStream) {
                fullResponse += chunk
                controller.enqueue(encoder.encode(chunk))
              }
            } catch (fallbackError: any) {
              console.error('Fallback stream also failed:', fallbackError?.message || fallbackError)
              streamFailed = true
              try {
                controller.enqueue(
                  encoder.encode(
                    `\n\n⚠️ _${fallbackError?.message || 'All providers failed. Try a different model in Settings.'}_`
                  )
                )
              } catch {}
            }
          } else {
            streamFailed = true
            try {
              controller.enqueue(
                encoder.encode(
                  `\n\n⚠️ _${streamError?.message || 'All providers failed. Try a different model in Settings.'}_`
                )
              )
            } catch {}
          }
        }

        // Silent empty stream (model returned 0 chunks despite 200 OK)
        if (!streamFailed && !fullResponse) {
          console.warn('⚠️ Stream completed with zero chunks')
          streamFailed = true
          try {
            controller.enqueue(
              encoder.encode(
                '\n\n⚠️ _The model returned no content. Try switching providers in Settings._'
              )
            )
          } catch {}
        }

        try {
          if (fullResponse && fullResponse.trim().length > 0) {
            const sentiment = analyzeSentiment(fullResponse)
            await addMessage(sessionId, 'assistant', fullResponse, sentiment)

            extractMemories(messages[messages.length - 1]?.content || '', fullResponse)
              .then((newMemories) => {
                newMemories.forEach((mem) => {
                  updateMemory(mem.key, mem.value, mem.importance).catch(console.error)
                })
              })
              .catch(console.error)
          }
        } catch (dbError) {
          console.error('Error initiating background database tasks:', dbError)
        }

        try {
          controller.close()
        } catch (closeError) {
          // Ignore
        }
      },
    })

    return new Response(customStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  } catch (error: any) {
    console.error('Chat error:', error)
    return new Response(
      JSON.stringify({ error: error?.message || 'Internal server error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    )
  }
}