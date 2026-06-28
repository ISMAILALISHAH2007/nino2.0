import { pgTable, text, timestamp, boolean, integer, bigint, uniqueIndex, primaryKey, index } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// Better Auth tables
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email').unique().notNull(),
  emailVerified: boolean('emailVerified').default(false),
  image: text('image'),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
})

// Nino app tables
export const chatSession = pgTable('chat_sessions', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  title: text('title').notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
})

export const message = pgTable('messages', {
  id: text('id').primaryKey(),
  sessionId: text('sessionId').notNull().references(() => chatSession.id, { onDelete: 'cascade' }),
  userId: text('userId').notNull(),
  role: text('role').notNull(), // 'user' or 'assistant'
  content: text('content').notNull(),
  image: text('image'), // Store base64 image data
  sentiment: text('sentiment'), // 'positive', 'neutral', 'negative'
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
})

export const memory = pgTable('memories', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  key: text('key').notNull(),
  value: text('value').notNull(),
  importance: integer('importance').default(1),
  // 'preference' | 'fact' | 'context' | 'goal'
  category: text('category').default('fact'),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userKeyIdx: uniqueIndex('memories_userId_key_idx').on(table.userId, table.key),
}))

export const userSettings = pgTable('user_settings', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().unique(),
  aiProvider: text('aiProvider').default('ollama'),
  apiKey: text('apiKey'),
  voiceEnabled: boolean('voiceEnabled').default(true),
  voiceLanguage: text('voiceLanguage').default('en-US'),
  theme: text('theme').default('dark'),
  backdrop: text('backdrop').default('vibrancy'),
  // Persona: 'default' | 'tutor' | 'coach' | 'friend' | 'researcher' | 'custom'
  persona: text('persona').default('default'),
  // When persona === 'custom', this is used as the system prompt prefix.
  customPersonaPrompt: text('customPersonaPrompt'),
  // URL of a user-uploaded backdrop image (must live under /uploads/).
  // Used when backdrop === 'custom'.
  customBackdropUrl: text('customBackdropUrl'),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).defaultNow().notNull(),
})

// Relations
export const chatSessionRelations = relations(chatSession, ({ many }) => ({
  messages: many(message),
}))

export const messageRelations = relations(message, ({ one }) => ({
  session: one(chatSession, {
    fields: [message.sessionId],
    references: [chatSession.id],
  }),
}))

// ─── Knowledge Base (Document RAG) ──────────────────────────────────────
//
// `documents` is the user-owned manifest entry: one row per uploaded file.
// `documentChunks` stores overlapping windows of text suitable for
// retrieval. We scope every lookup by userId so chunks from one user
// can never leak into another user's retrieval results.
export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  mimeType: text('mimeType').notNull(),
  sizeBytes: bigint('sizeBytes', { mode: 'number' }).notNull(),
  isActive: boolean('isActive').default(true).notNull(),
  chunkCount: integer('chunkCount').default(0).notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  userIdx: index('documents_user_idx').on(table.userId),
}))

export const documentChunks = pgTable('document_chunks', {
  id: text('id').primaryKey(),
  documentId: text('documentId').notNull().references(() => documents.id, { onDelete: 'cascade' }),
  userId: text('userId').notNull(),
  ordinal: integer('ordinal').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  // Composite index keeps per-document lookups ordered; the userId index
  // speeds up global retrieval queries scoped by user.
  userDocOrdinalIdx: index('chunks_user_doc_ord_idx').on(table.userId, table.documentId, table.ordinal),
  userIdx: index('chunks_user_idx').on(table.userId),
}))

export const documentsRelations = relations(documents, ({ many }) => ({
  chunks: many(documentChunks),
}))

export const documentChunksRelations = relations(documentChunks, ({ one }) => ({
  document: one(documents, {
    fields: [documentChunks.documentId],
    references: [documents.id],
  }),
}))
