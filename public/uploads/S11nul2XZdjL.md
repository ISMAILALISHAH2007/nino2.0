# Nino AI — Product Requirements Document
**Version:** 3.0 — Full Rebuild  
**Target Model:** MiniMax / Any frontier LLM  
**Stack:** Next.js 15 App Router · TypeScript · Tailwind CSS v4 · Framer Motion · Prisma · PostgreSQL  
**Design Language:** iOS 26 Liquid Glass × Gemini UI  
**Breakpoints:** Mobile-first (360px → 768px → 1024px → 1440px)

---

## 0. North Star

Build a **premium AI chat companion** that feels like a native Apple app running on iOS 26 — every surface is glass, every motion is spring-physics-driven, every pixel earns its place. The product should feel _faster_, _smoother_, and _more beautiful_ than Gemini, ChatGPT, or Claude.ai, while working flawlessly on both a 360px phone and a 4K desktop monitor.

---

## 1. Design System

### 1.1 Color Tokens

All values as CSS custom properties on `:root`. Dark mode is the **primary** theme; light mode is secondary.

```css
:root {
  /* === BACKGROUND STACK === */
  --bg-base:          #05050A;   /* deepest canvas */
  --bg-elevated:      #0D0D14;   /* cards, panels */
  --bg-overlay:       #12121C;   /* modals, drawers */

  /* === GLASS SURFACES === */
  --glass-bg:         rgba(255,255,255,0.04);
  --glass-bg-hover:   rgba(255,255,255,0.07);
  --glass-bg-active:  rgba(255,255,255,0.10);
  --glass-border:     rgba(255,255,255,0.08);
  --glass-border-strong: rgba(255,255,255,0.14);
  --glass-shine:      rgba(255,255,255,0.06);   /* top highlight line */
  --glass-blur:       20px;
  --glass-blur-heavy: 40px;

  /* === ACCENT — VIOLET/INDIGO (matches existing brand) === */
  --accent-primary:   #7C3AED;   /* violet-600 */
  --accent-secondary: #4F46E5;   /* indigo-600 */
  --accent-soft:      rgba(124,58,237,0.15);
  --accent-glow:      rgba(124,58,237,0.35);
  --accent-gradient:  linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%);

  /* === MESH ORBS (animated background) === */
  --orb-1:  rgba(124,58,237,0.28);   /* violet */
  --orb-2:  rgba(79,70,229,0.20);    /* indigo */
  --orb-3:  rgba(16,185,129,0.12);   /* emerald accent */

  /* === TEXT === */
  --text-primary:   rgba(255,255,255,0.92);
  --text-secondary: rgba(255,255,255,0.55);
  --text-tertiary:  rgba(255,255,255,0.30);
  --text-disabled:  rgba(255,255,255,0.18);

  /* === SEMANTIC === */
  --error:    #F87171;
  --warning:  #FBBF24;
  --success:  #34D399;
  --info:     #60A5FA;

  /* === SPACING SCALE === */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;

  /* === RADIUS === */
  --radius-sm:   8px;
  --radius-md:   14px;
  --radius-lg:   20px;
  --radius-xl:   28px;
  --radius-2xl:  36px;
  --radius-full: 9999px;

  /* === SHADOWS === */
  --shadow-sm:  0 2px 8px rgba(0,0,0,0.3);
  --shadow-md:  0 8px 32px rgba(0,0,0,0.4);
  --shadow-lg:  0 20px 60px rgba(0,0,0,0.5);
  --shadow-glow: 0 0 40px var(--accent-glow);

  /* === TRANSITIONS === */
  --ease-spring: cubic-bezier(0.175, 0.885, 0.32, 1.275);
  --ease-smooth: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-out:    cubic-bezier(0.0, 0.0, 0.2, 1);
  --dur-fast:  150ms;
  --dur-base:  250ms;
  --dur-slow:  400ms;
  --dur-xslow: 600ms;
}

/* Light mode overrides */
@media (prefers-color-scheme: light) {
  :root {
    --bg-base:         #F0F0F7;
    --bg-elevated:     #FAFAFF;
    --bg-overlay:      #FFFFFF;
    --glass-bg:        rgba(255,255,255,0.55);
    --glass-bg-hover:  rgba(255,255,255,0.75);
    --glass-border:    rgba(0,0,0,0.08);
    --glass-border-strong: rgba(0,0,0,0.14);
    --glass-shine:     rgba(255,255,255,0.90);
    --text-primary:    rgba(10,10,20,0.90);
    --text-secondary:  rgba(10,10,20,0.55);
    --text-tertiary:   rgba(10,10,20,0.35);
    --orb-1: rgba(124,58,237,0.14);
    --orb-2: rgba(79,70,229,0.10);
    --orb-3: rgba(16,185,129,0.08);
  }
}
```

### 1.2 Typography

```css
/* Import in layout.tsx */
/* Inter — UI text */
/* Geist Mono — code blocks */
/* Instrument Serif — optional display headings */

:root {
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'Geist Mono', 'JetBrains Mono', monospace;

  /* Scale */
  --text-xs:   11px;
  --text-sm:   13px;
  --text-base: 15px;
  --text-lg:   17px;
  --text-xl:   20px;
  --text-2xl:  24px;
  --text-3xl:  30px;

  --leading-tight:  1.2;
  --leading-normal: 1.5;
  --leading-relaxed: 1.7;

  --tracking-tight: -0.02em;
  --tracking-normal: 0em;
  --tracking-wide:  0.04em;
}
```

### 1.3 The Liquid Glass Mixin

Every surface that needs the glass effect uses this exact CSS pattern:

```css
.glass {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur)) saturate(180%);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(180%);
  border: 1px solid var(--glass-border);
  /* Specular highlight — top edge catches light like real glass */
  box-shadow:
    inset 0 1px 0 var(--glass-shine),
    inset 0 -1px 0 rgba(0,0,0,0.15),
    var(--shadow-md);
}

.glass-heavy {
  backdrop-filter: blur(var(--glass-blur-heavy)) saturate(200%);
  -webkit-backdrop-filter: blur(var(--glass-blur-heavy)) saturate(200%);
}

.glass-interactive:hover {
  background: var(--glass-bg-hover);
  border-color: var(--glass-border-strong);
  transition: background var(--dur-fast) var(--ease-smooth),
              border-color var(--dur-fast) var(--ease-smooth);
}

.glass-interactive:active {
  background: var(--glass-bg-active);
  transform: scale(0.98);
}
```

### 1.4 Animated Mesh Background

This renders behind everything using a fixed `<canvas>` or CSS `@keyframes`:

```css
.mesh-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  background: var(--bg-base);
  overflow: hidden;
  pointer-events: none;
}

.mesh-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.6;
  animation: orb-drift var(--duration) var(--ease) infinite alternate;
  will-change: transform;
}

.orb-1 {
  width: 600px; height: 600px;
  background: var(--orb-1);
  top: -200px; left: -100px;
  animation-duration: 18s;
  animation-timing-function: ease-in-out;
}

.orb-2 {
  width: 500px; height: 500px;
  background: var(--orb-2);
  bottom: -100px; right: -100px;
  animation-duration: 22s;
  animation-delay: -8s;
}

.orb-3 {
  width: 300px; height: 300px;
  background: var(--orb-3);
  top: 40%; left: 50%;
  animation-duration: 26s;
  animation-delay: -14s;
}

@keyframes orb-drift {
  0%   { transform: translate(0, 0) scale(1); }
  33%  { transform: translate(80px, -60px) scale(1.05); }
  66%  { transform: translate(-40px, 80px) scale(0.95); }
  100% { transform: translate(60px, 40px) scale(1.02); }
}

/* Reduce on mobile for perf */
@media (max-width: 768px) {
  .mesh-orb { filter: blur(60px); }
}

/* Respect prefers-reduced-motion */
@media (prefers-reduced-motion: reduce) {
  .mesh-orb { animation: none; }
}
```

---

## 2. Application Architecture

### 2.1 File Structure

```
nino-ai/
├── app/
│   ├── (auth)/
│   │   ├── sign-in/page.tsx
│   │   └── sign-up/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx          ← Shell with sidebar + mesh bg
│   │   ├── page.tsx            ← New chat / home
│   │   └── chat/
│   │       └── [id]/page.tsx   ← Active chat view
│   ├── api/
│   │   ├── chat/route.ts       ← Streaming chat endpoint
│   │   ├── sessions/route.ts   ← CRUD for sessions
│   │   └── auth/[...nextauth]/route.ts
│   ├── globals.css
│   └── layout.tsx              ← Root layout (fonts, providers)
├── components/
│   ├── ui/                     ← Primitives (Button, Input, etc.)
│   ├── chat/
│   │   ├── ChatWindow.tsx
│   │   ├── MessageList.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── InputBar.tsx
│   │   ├── SlashCommandPalette.tsx
│   │   ├── ModelPicker.tsx
│   │   └── SuggestedPrompts.tsx
│   ├── sidebar/
│   │   ├── Sidebar.tsx
│   │   ├── SessionList.tsx
│   │   └── SessionItem.tsx
│   ├── layout/
│   │   ├── MeshBackground.tsx
│   │   ├── AppShell.tsx
│   │   └── MobileHeader.tsx
│   └── shared/
│       ├── GlassPanel.tsx
│       ├── Avatar.tsx
│       └── Toast.tsx
├── lib/
│   ├── providers/
│   │   ├── anthropic.ts
│   │   ├── openai.ts
│   │   ├── gemini.ts
│   │   └── index.ts            ← Unified provider interface
│   ├── db.ts                   ← Prisma client
│   ├── auth.ts                 ← NextAuth config
│   └── utils.ts
├── hooks/
│   ├── useChat.ts
│   ├── useSessions.ts
│   ├── useMediaQuery.ts
│   └── useLocalStorage.ts
├── store/
│   └── chatStore.ts            ← Zustand
├── types/
│   └── index.ts
└── prisma/
    └── schema.prisma
```

### 2.2 Database Schema (Prisma + PostgreSQL)

```prisma
model User {
  id           String    @id @default(cuid())
  email        String    @unique
  name         String?
  avatar       String?
  apiKeys      ApiKey[]
  sessions     Session[]
  preferences  Json      @default("{}")
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}

model ApiKey {
  id        String   @id @default(cuid())
  userId    String
  provider  String   // "anthropic" | "openai" | "gemini" | "mistral" | "github"
  key       String   // encrypted
  label     String?
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
}

model Session {
  id        String    @id @default(cuid())
  userId    String
  title     String    @default("New Chat")
  model     String    @default("claude-sonnet-4-6")
  provider  String    @default("anthropic")
  messages  Message[]
  pinned    Boolean   @default(false)
  archived  Boolean   @default(false)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
}

model Message {
  id         String   @id @default(cuid())
  sessionId  String
  role       String   // "user" | "assistant" | "system"
  content    String   @db.Text
  model      String?
  tokens     Int?
  attachments Json?   // array of { type, url, name }
  session    Session  @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  createdAt  DateTime @default(now())
}
```

### 2.3 State Management (Zustand)

```typescript
// store/chatStore.ts
interface ChatStore {
  // Sessions
  sessions: Session[];
  activeSessionId: string | null;
  
  // Messages
  messages: Record<string, Message[]>;  // sessionId → messages
  
  // Streaming
  streamingMessageId: string | null;
  streamingContent: string;
  isStreaming: boolean;
  
  // UI State
  sidebarOpen: boolean;
  inputValue: string;
  attachments: Attachment[];
  
  // Settings
  selectedModel: ModelOption;
  systemPrompt: string;
  contextWindow: number;  // 0–1 ratio of max context
  temperature: number;
  
  // Actions
  createSession: () => Promise<string>;
  deleteSession: (id: string) => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  stopStreaming: () => void;
  clearAttachments: () => void;
}
```

---

## 3. Layout & Responsive Design

### 3.1 Breakpoint Behavior

| Zone | Mobile (< 768px) | Tablet (768–1023px) | Desktop (≥ 1024px) |
|------|-----------------|--------------------|--------------------|
| Sidebar | Bottom drawer (swipe-up) or hidden | Collapsible overlay (hamburger) | Fixed 260px left panel |
| Chat area | Full width | Full width | Remaining width after sidebar |
| Input bar | Fixed bottom, safe-area-aware | Fixed bottom | Fixed bottom inside chat area |
| Model picker | Sheet modal | Dropdown | Inline header pill |
| Settings | Full-screen sheet | Full-screen sheet | Right panel or modal |

### 3.2 App Shell Layout

```tsx
// components/layout/AppShell.tsx
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <MeshBackground />
      
      {/* Desktop sidebar */}
      <aside className="sidebar" role="navigation" aria-label="Chat history">
        <Sidebar />
      </aside>
      
      {/* Main content */}
      <main className="main-content" role="main">
        {children}
      </main>
      
      {/* Mobile sidebar drawer */}
      <MobileSidebarDrawer />
    </div>
  );
}
```

```css
.app-shell {
  display: flex;
  height: 100dvh;         /* dynamic viewport height — critical for mobile */
  width: 100vw;
  overflow: hidden;
  position: relative;
}

.sidebar {
  display: none;          /* hidden on mobile */
  width: 260px;
  flex-shrink: 0;
  height: 100dvh;
  position: relative;
  z-index: 10;
  border-right: 1px solid var(--glass-border);
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
}

.main-content {
  flex: 1;
  min-width: 0;           /* prevents flex overflow */
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  z-index: 5;
}

@media (min-width: 1024px) {
  .sidebar { display: flex; flex-direction: column; }
}
```

### 3.3 Mobile Header

Shown only on mobile. Replaces the desktop sidebar header.

```tsx
// components/layout/MobileHeader.tsx
export function MobileHeader() {
  return (
    <header className="mobile-header glass">
      {/* Left: hamburger */}
      <button aria-label="Open menu" className="icon-btn">
        <MenuIcon size={20} />
      </button>

      {/* Center: model pill */}
      <ModelPicker compact />

      {/* Right: new chat */}
      <button aria-label="New chat" className="icon-btn">
        <PenSquareIcon size={20} />
      </button>
    </header>
  );
}
```

```css
.mobile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--space-4);
  height: 56px;
  position: sticky;
  top: 0;
  z-index: 20;
  flex-shrink: 0;
  border-bottom: 1px solid var(--glass-border);
}

@media (min-width: 1024px) {
  .mobile-header { display: none; }
}
```

---

## 4. Sidebar Component

### 4.1 Structure

```tsx
// components/sidebar/Sidebar.tsx
export function Sidebar() {
  return (
    <div className="sidebar-inner">
      {/* Header */}
      <div className="sidebar-header">
        <Logo />
        <button className="icon-btn icon-btn-sm" title="New chat">
          <PenSquareIcon size={16} />
        </button>
      </div>

      {/* Search */}
      <div className="sidebar-search">
        <SearchInput placeholder="Search chats..." />
      </div>

      {/* Session list */}
      <nav className="session-list" role="list">
        <SessionGroup label="Pinned" sessions={pinnedSessions} />
        <SessionGroup label="Today" sessions={todaySessions} />
        <SessionGroup label="Yesterday" sessions={yesterdaySessions} />
        <SessionGroup label="Last 7 days" sessions={weekSessions} />
        <SessionGroup label="Older" sessions={olderSessions} />
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <UserProfileChip user={user} />
        <button className="icon-btn" title="Settings">
          <SettingsIcon size={16} />
        </button>
      </div>
    </div>
  );
}
```

### 4.2 Session Item

```tsx
// components/sidebar/SessionItem.tsx
export function SessionItem({ session, isActive }: Props) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className={`session-item glass-interactive ${isActive ? 'session-item--active' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span className="session-title">{session.title}</span>
      
      <AnimatePresence>
        {hovered && (
          <motion.div
            className="session-actions"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ duration: 0.15 }}
          >
            <button title="Rename"><PencilIcon size={13} /></button>
            <button title="Delete"><TrashIcon size={13} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

```css
.session-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  cursor: pointer;
  position: relative;
  min-height: 36px;
  transition: background var(--dur-fast) var(--ease-smooth);
}

.session-item--active {
  background: var(--accent-soft);
  border: 1px solid rgba(124,58,237,0.25);
}

.session-title {
  flex: 1;
  font-size: var(--text-sm);
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-item--active .session-title {
  color: var(--text-primary);
}

.session-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.session-actions button {
  padding: 4px;
  border-radius: 6px;
  color: var(--text-tertiary);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: color var(--dur-fast), background var(--dur-fast);
}

.session-actions button:hover {
  color: var(--text-primary);
  background: var(--glass-bg-hover);
}
```

### 4.3 Mobile Sidebar Drawer

```tsx
// Slides up from bottom on mobile, slides in from left on tablet
export function MobileSidebarDrawer() {
  const { sidebarOpen, closeSidebar } = useUI();
  
  return (
    <AnimatePresence>
      {sidebarOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeSidebar}
          />
          
          {/* Drawer */}
          <motion.aside
            className="mobile-drawer glass-heavy"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <Sidebar />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
```

```css
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 40;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.mobile-drawer {
  position: fixed;
  top: 0; left: 0; bottom: 0;
  width: min(280px, 85vw);
  z-index: 50;
  border-right: 1px solid var(--glass-border);
  overflow-y: auto;
  overscroll-behavior: contain;
}
```

---

## 5. Chat Interface

### 5.1 ChatWindow

```tsx
// components/chat/ChatWindow.tsx
export function ChatWindow({ sessionId }: { sessionId?: string }) {
  const { messages, isStreaming } = useChatStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  if (!messages.length) return <EmptyState />;

  return (
    <div className="chat-window">
      <div className="messages-scroll-area">
        <div className="messages-container">
          {messages.map((msg, i) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isLast={i === messages.length - 1}
            />
          ))}
          {isStreaming && <StreamingIndicator />}
          <div ref={messagesEndRef} aria-hidden />
        </div>
      </div>
    </div>
  );
}
```

```css
.chat-window {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

.messages-scroll-area {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  /* Smooth momentum scrolling on iOS */
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  scroll-behavior: smooth;
}

/* Custom scrollbar — desktop only */
@media (min-width: 1024px) {
  .messages-scroll-area::-webkit-scrollbar { width: 4px; }
  .messages-scroll-area::-webkit-scrollbar-track { background: transparent; }
  .messages-scroll-area::-webkit-scrollbar-thumb {
    background: var(--glass-border-strong);
    border-radius: 2px;
  }
}

.messages-container {
  max-width: 720px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4) var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

@media (min-width: 768px) {
  .messages-container { padding: var(--space-8) var(--space-6) var(--space-6); }
}
```

### 5.2 Message Bubble

```tsx
// components/chat/MessageBubble.tsx
export function MessageBubble({ message, isLast }: Props) {
  const isUser = message.role === 'user';
  const [showActions, setShowActions] = useState(false);

  return (
    <motion.div
      className={`message-row ${isUser ? 'message-row--user' : 'message-row--ai'}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* AI avatar */}
      {!isUser && <NinoAvatar />}

      <div className="message-content-wrapper">
        {/* Bubble */}
        <div className={`message-bubble ${isUser ? 'bubble-user' : 'bubble-ai glass'}`}>
          {isUser ? (
            <p className="message-text">{message.content}</p>
          ) : (
            <MarkdownRenderer content={message.content} />
          )}
          
          {/* Attachments */}
          {message.attachments?.length > 0 && (
            <AttachmentGrid attachments={message.attachments} />
          )}
        </div>

        {/* Action bar — appears on hover */}
        <AnimatePresence>
          {showActions && (
            <motion.div
              className={`message-actions ${isUser ? 'actions-right' : 'actions-left'}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              <ActionButton icon={CopyIcon} label="Copy" onClick={() => copyText(message.content)} />
              {!isUser && <ActionButton icon={RefreshCwIcon} label="Regenerate" />}
              {isUser && <ActionButton icon={PencilIcon} label="Edit" />}
              <ActionButton icon={ThumbsUpIcon} label="Good response" />
              <ActionButton icon={ThumbsDownIcon} label="Bad response" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
```

```css
.message-row {
  display: flex;
  gap: var(--space-3);
  max-width: 100%;
  position: relative;
}

.message-row--user {
  flex-direction: row-reverse;
  align-items: flex-end;
}

.message-row--ai {
  align-items: flex-start;
}

.message-content-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  max-width: min(520px, 85%);
}

.message-row--user .message-content-wrapper { align-items: flex-end; }
.message-row--ai  .message-content-wrapper { align-items: flex-start; }

/* User bubble */
.bubble-user {
  background: var(--accent-gradient);
  border-radius: var(--radius-xl) var(--radius-xl) var(--radius-sm) var(--radius-xl);
  padding: var(--space-3) var(--space-4);
  color: white;
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  box-shadow: 0 4px 20px var(--accent-glow);
}

/* AI bubble */
.bubble-ai {
  border-radius: var(--radius-xl) var(--radius-xl) var(--radius-xl) var(--radius-sm);
  padding: var(--space-4) var(--space-5);
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  color: var(--text-primary);
  border: 1px solid var(--glass-border);
}

/* Actions */
.message-actions {
  display: flex;
  gap: 2px;
  padding: 2px 4px;
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-full);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.actions-left { align-self: flex-start; margin-left: 4px; }
.actions-right { align-self: flex-end; margin-right: 4px; }

/* On mobile: always show, smaller */
@media (max-width: 767px) {
  .message-actions { display: flex; }
  .message-row--user .message-content-wrapper { max-width: 90%; }
  .message-row--ai  .message-content-wrapper { max-width: 90%; }
}
```

### 5.3 Empty State (New Chat)

Gemini-like centered welcome with suggested prompts:

```tsx
export function EmptyState() {
  const suggestions = [
    { icon: '✨', text: 'Help me write a cover letter', color: 'violet' },
    { icon: '🧠', text: 'Explain quantum entanglement simply', color: 'indigo' },
    { icon: '💻', text: 'Debug my React component', color: 'emerald' },
    { icon: '🎨', text: 'Give me landing page copy ideas', color: 'rose' },
  ];

  return (
    <div className="empty-state">
      {/* Animated logo */}
      <motion.div
        className="empty-logo"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 20 }}
      >
        <div className="logo-orb">N</div>
      </motion.div>

      <motion.h1
        className="empty-greeting"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
      >
        What can I help with?
      </motion.h1>

      {/* Suggestion chips */}
      <motion.div
        className="suggestion-grid"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
      >
        {suggestions.map((s, i) => (
          <SuggestionChip key={i} suggestion={s} />
        ))}
      </motion.div>
    </div>
  );
}
```

```css
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
  gap: var(--space-6);
  text-align: center;
}

.empty-logo .logo-orb {
  width: 64px; height: 64px;
  border-radius: var(--radius-xl);
  background: var(--accent-gradient);
  display: flex; align-items: center; justify-content: center;
  font-size: 28px; font-weight: 800; color: white;
  box-shadow: var(--shadow-glow);
  margin: 0 auto;
}

.empty-greeting {
  font-size: clamp(22px, 4vw, 32px);
  font-weight: 700;
  letter-spacing: var(--tracking-tight);
  color: var(--text-primary);
}

.suggestion-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
  width: 100%;
  max-width: 560px;
}

@media (max-width: 480px) {
  .suggestion-grid { grid-template-columns: 1fr; }
}

.suggestion-chip {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  text-align: left;
  cursor: pointer;
  font-size: var(--text-sm);
  color: var(--text-secondary);
  transition: all var(--dur-fast) var(--ease-smooth);
}

.suggestion-chip:hover {
  color: var(--text-primary);
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}
```

### 5.4 Streaming Indicator

```tsx
export function StreamingIndicator() {
  return (
    <div className="message-row message-row--ai">
      <NinoAvatar />
      <div className="typing-indicator glass">
        <span /><span /><span />
      </div>
    </div>
  );
}
```

```css
.typing-indicator {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 14px 18px;
  border-radius: var(--radius-xl) var(--radius-xl) var(--radius-xl) var(--radius-sm);
}

.typing-indicator span {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: var(--text-tertiary);
  animation: typing-bounce 1.2s ease-in-out infinite;
}

.typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
.typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

@keyframes typing-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30%            { transform: translateY(-6px); opacity: 1; }
}
```

---

## 6. Input Bar

This is the most critical UI element. It must be **perfect** on all devices.

```tsx
// components/chat/InputBar.tsx
export function InputBar() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { sendMessage, isStreaming, stopStreaming } = useChatStore();
  const [value, setValue] = useState('');
  const [showSlash, setShowSlash] = useState(false);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === '/' && value === '') {
      setShowSlash(true);
    }
  };

  const handleSend = () => {
    if (!value.trim() || isStreaming) return;
    sendMessage(value.trim());
    setValue('');
  };

  return (
    <div className="input-bar-wrapper">
      {/* Attachments preview */}
      <AttachmentPreviewStrip />

      {/* Main bar */}
      <div className="input-bar glass">
        {/* Left actions */}
        <div className="input-actions-left">
          <AttachButton />
          <VoiceButton />
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          className="input-textarea"
          placeholder="Message Nino..."
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          aria-label="Message input"
        />

        {/* Right actions */}
        <div className="input-actions-right">
          {isStreaming ? (
            <StopButton onClick={stopStreaming} />
          ) : (
            <SendButton onClick={handleSend} disabled={!value.trim()} />
          )}
        </div>
      </div>

      {/* Footer row */}
      <div className="input-footer">
        <ModelPicker />
        <span className="input-hint">Shift+Enter for new line</span>
      </div>

      {/* Slash command palette */}
      <AnimatePresence>
        {showSlash && (
          <SlashCommandPalette onClose={() => setShowSlash(false)} onSelect={setValue} />
        )}
      </AnimatePresence>
    </div>
  );
}
```

```css
.input-bar-wrapper {
  position: sticky;
  bottom: 0;
  padding: var(--space-3) var(--space-4);
  /* Critical: safe area for iPhone home bar */
  padding-bottom: calc(var(--space-3) + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg-base) 70%, transparent);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 760px;
  width: 100%;
  margin: 0 auto;
  align-self: center;
  box-sizing: border-box;
}

.input-bar {
  display: flex;
  align-items: flex-end;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-xl);
  border: 1.5px solid var(--glass-border);
  transition: border-color var(--dur-fast) var(--ease-smooth),
              box-shadow   var(--dur-fast) var(--ease-smooth);
}

.input-bar:focus-within {
  border-color: rgba(124,58,237,0.5);
  box-shadow: 0 0 0 3px rgba(124,58,237,0.12), var(--shadow-md);
}

.input-textarea {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  resize: none;
  font-family: var(--font-sans);
  font-size: var(--text-base);
  color: var(--text-primary);
  line-height: var(--leading-relaxed);
  min-height: 24px;
  max-height: 160px;
  overflow-y: auto;
  /* Hide scrollbar inside textarea */
  scrollbar-width: none;
}

.input-textarea::placeholder {
  color: var(--text-tertiary);
}

.input-textarea::-webkit-scrollbar { display: none; }

.input-actions-left,
.input-actions-right {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  padding-bottom: 2px; /* align with textarea baseline */
}

/* Send button */
.send-btn {
  width: 36px; height: 36px;
  border-radius: var(--radius-full);
  background: var(--accent-gradient);
  border: none;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  color: white;
  transition: transform var(--dur-fast) var(--ease-spring),
              opacity  var(--dur-fast) var(--ease-smooth),
              box-shadow var(--dur-fast);
  box-shadow: 0 2px 12px var(--accent-glow);
}

.send-btn:disabled {
  opacity: 0.4;
  box-shadow: none;
  cursor: not-allowed;
}

.send-btn:not(:disabled):hover { transform: scale(1.08); }
.send-btn:not(:disabled):active { transform: scale(0.94); }

/* Stop button */
.stop-btn {
  width: 36px; height: 36px;
  border-radius: var(--radius-full);
  background: var(--glass-bg-hover);
  border: 1px solid var(--glass-border-strong);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  color: var(--text-primary);
  transition: all var(--dur-fast);
}

.input-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--space-2);
}

.input-hint {
  font-size: var(--text-xs);
  color: var(--text-tertiary);
  display: none;
}

@media (min-width: 768px) {
  .input-hint { display: block; }
}

/* Icon buttons in input */
.icon-btn {
  width: 32px; height: 32px;
  border-radius: var(--radius-md);
  background: transparent;
  border: none;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  color: var(--text-tertiary);
  transition: color var(--dur-fast), background var(--dur-fast);
}

.icon-btn:hover {
  color: var(--text-primary);
  background: var(--glass-bg-hover);
}
```

---

## 7. Model Picker

```tsx
// components/chat/ModelPicker.tsx
const MODELS: ModelOption[] = [
  {
    id: 'claude-sonnet-4-6',
    provider: 'anthropic',
    label: 'Claude Sonnet',
    badge: 'Fast',
    badgeColor: 'violet',
  },
  {
    id: 'claude-opus-4-6',
    provider: 'anthropic',
    label: 'Claude Opus',
    badge: 'Smart',
    badgeColor: 'indigo',
  },
  {
    id: 'gemini-2.5-pro',
    provider: 'gemini',
    label: 'Gemini 2.5 Pro',
    badge: 'Pro',
    badgeColor: 'blue',
  },
  {
    id: 'gemini-2.5-flash',
    provider: 'gemini',
    label: 'Gemini 2.5 Flash',
    badge: 'Fast',
    badgeColor: 'cyan',
  },
  {
    id: 'gpt-4o',
    provider: 'openai',
    label: 'GPT-4o',
    badge: 'Latest',
    badgeColor: 'emerald',
  },
  {
    id: 'gpt-4o-mini',
    provider: 'openai',
    label: 'GPT-4o mini',
    badge: 'Cheap',
    badgeColor: 'teal',
  },
];

export function ModelPicker({ compact }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { selectedModel, setModel } = useChatStore();

  return (
    <div className="model-picker-wrapper">
      <button
        className="model-pill glass-interactive"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <ProviderIcon provider={selectedModel.provider} size={14} />
        {!compact && <span className="model-label">{selectedModel.label}</span>}
        <ChevronDownIcon size={12} className={open ? 'rotate-180' : ''} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="model-dropdown glass-heavy"
            role="listbox"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15, ease: [0.4, 0, 0.2, 1] }}
          >
            {MODELS.map(model => (
              <button
                key={model.id}
                className={`model-option ${selectedModel.id === model.id ? 'model-option--active' : ''}`}
                role="option"
                aria-selected={selectedModel.id === model.id}
                onClick={() => { setModel(model); setOpen(false); }}
              >
                <ProviderIcon provider={model.provider} size={16} />
                <span className="model-option-name">{model.label}</span>
                <span className={`model-badge badge-${model.badgeColor}`}>{model.badge}</span>
                {selectedModel.id === model.id && <CheckIcon size={14} />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

```css
.model-pill {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 5px 10px;
  border-radius: var(--radius-full);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  cursor: pointer;
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-secondary);
  transition: all var(--dur-fast);
}

.model-pill:hover { color: var(--text-primary); }

.model-dropdown {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  width: 240px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--glass-border);
  padding: var(--space-2);
  z-index: 100;
  box-shadow: var(--shadow-lg);
}

.model-option {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3) var(--space-3);
  border-radius: var(--radius-md);
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  color: var(--text-secondary);
  font-size: var(--text-sm);
  transition: all var(--dur-fast);
}

.model-option:hover { background: var(--glass-bg-hover); color: var(--text-primary); }
.model-option--active { background: var(--accent-soft); color: var(--text-primary); }

.model-option-name { flex: 1; font-weight: 500; }

.model-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: var(--radius-full);
  letter-spacing: 0.04em;
}

.badge-violet  { background: rgba(124,58,237,0.2); color: #A78BFA; }
.badge-indigo  { background: rgba(79,70,229,0.2);  color: #818CF8; }
.badge-blue    { background: rgba(59,130,246,0.2); color: #60A5FA; }
.badge-cyan    { background: rgba(6,182,212,0.2);  color: #22D3EE; }
.badge-emerald { background: rgba(16,185,129,0.2); color: #34D399; }
.badge-teal    { background: rgba(20,184,166,0.2); color: #2DD4BF; }
```

---

## 8. API Integration Layer

### 8.1 Unified Provider Interface

```typescript
// lib/providers/index.ts

export interface ProviderConfig {
  apiKey: string;
  model: string;
  systemPrompt?: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
  onChunk?: (chunk: string) => void;
  onError?: (error: Error) => void;
  onFinish?: (usage: TokenUsage) => void;
  abortSignal?: AbortSignal;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string | ContentPart[];
}

export interface ContentPart {
  type: 'text' | 'image_url' | 'image_base64';
  text?: string;
  url?: string;
  base64?: string;
  mimeType?: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export async function streamChat(config: ProviderConfig): Promise<void> {
  const provider = getProvider(config.model);
  return provider.stream(config);
}

function getProvider(modelId: string) {
  if (modelId.startsWith('claude'))        return anthropicProvider;
  if (modelId.startsWith('gemini'))        return geminiProvider;
  if (modelId.startsWith('gpt'))           return openaiProvider;
  if (modelId.startsWith('mistral'))       return mistralProvider;
  if (modelId.startsWith('github-'))       return githubProvider;
  throw new Error(`Unknown model: ${modelId}`);
}
```

### 8.2 Route Handler (Streaming)

```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    messages: ChatMessage[];
    model: string;
    sessionId: string;
    systemPrompt?: string;
    maxTokens?: number;
    temperature?: number;
  };

  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  // Validate required fields
  if (!body.messages?.length || !body.model || !body.sessionId) {
    return Response.json({ error: 'Missing required fields: messages, model, sessionId' }, { status: 400 });
  }

  // Fetch user's API key for the provider
  const provider = inferProvider(body.model);
  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: session.user.id, provider },
  });

  if (!apiKeyRecord) {
    return Response.json(
      { error: `No API key found for provider: ${provider}. Please add one in Settings.` },
      { status: 402 }
    );
  }

  const decryptedKey = decrypt(apiKeyRecord.key);

  try {
    const { textStream } = await streamText({
      model: getAIModel(body.model, provider, decryptedKey),
      system: body.systemPrompt || 'You are Nino, a helpful AI assistant.',
      messages: body.messages,
      maxTokens: body.maxTokens ?? 4096,
      temperature: body.temperature ?? 0.7,
      abortSignal: req.signal,
    });

    // Stream response
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of textStream) {
            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ chunk })}\n\n`));
          }
          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          controller.close();
        } catch (err) {
          controller.enqueue(
            new TextEncoder().encode(
              `data: ${JSON.stringify({ error: err instanceof Error ? err.message : 'Stream error' })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',  // Disable nginx buffering
      },
    });
  } catch (err) {
    // Handle specific provider errors
    if (err instanceof Error) {
      if (err.message.includes('401') || err.message.toLowerCase().includes('invalid api key')) {
        return Response.json({ error: 'Invalid API key. Please check your settings.' }, { status: 401 });
      }
      if (err.message.includes('429') || err.message.toLowerCase().includes('rate limit')) {
        return Response.json({ error: 'Rate limit exceeded. Please wait a moment.' }, { status: 429 });
      }
      if (err.message.includes('402') || err.message.toLowerCase().includes('quota')) {
        return Response.json({ error: 'API quota exceeded for this provider.' }, { status: 402 });
      }
    }
    return Response.json({ error: 'Failed to start stream. Check API key and model.' }, { status: 500 });
  }
}

function getAIModel(modelId: string, provider: string, apiKey: string) {
  switch (provider) {
    case 'anthropic':
      return createAnthropic({ apiKey })(modelId);
    case 'gemini':
      return createGoogleGenerativeAI({ apiKey })(modelId);
    case 'openai':
      return createOpenAI({ apiKey })(modelId);
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

function inferProvider(modelId: string): string {
  if (modelId.startsWith('claude')) return 'anthropic';
  if (modelId.startsWith('gemini')) return 'gemini';
  if (modelId.startsWith('gpt') || modelId.startsWith('o1') || modelId.startsWith('o3')) return 'openai';
  if (modelId.startsWith('mistral')) return 'mistral';
  return 'unknown';
}
```

### 8.3 Client-Side Streaming Hook

```typescript
// hooks/useChat.ts
export function useChat(sessionId: string) {
  const { messages, addMessage, updateStreamingMessage, setStreaming } = useChatStore();
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (content: string, attachments?: Attachment[]) => {
    const userMessage: Message = {
      id: nanoid(),
      role: 'user',
      content,
      attachments,
      createdAt: new Date(),
    };

    addMessage(sessionId, userMessage);
    setStreaming(true);

    const assistantId = nanoid();
    addMessage(sessionId, {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date(),
    });

    abortRef.current = new AbortController();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages[sessionId], userMessage].map(m => ({
            role: m.role,
            content: m.content,
          })),
          model: useChatStore.getState().selectedModel.id,
          sessionId,
          systemPrompt: useChatStore.getState().systemPrompt,
        }),
        signal: abortRef.current.signal,
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || `HTTP ${response.status}`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        const lines = text.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();

          if (data === '[DONE]') break;

          try {
            const parsed = JSON.parse(data);
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.chunk) {
              accumulated += parsed.chunk;
              updateStreamingMessage(sessionId, assistantId, accumulated);
            }
          } catch {
            // Skip malformed SSE lines
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;

      // Show error toast
      toast.error((err as Error).message || 'Failed to send message');

      // Replace streaming message with error
      updateStreamingMessage(
        sessionId,
        assistantId,
        '⚠️ Something went wrong. Please try again.'
      );
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [sessionId, messages, addMessage, updateStreamingMessage, setStreaming]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    setStreaming(false);
  }, [setStreaming]);

  return { sendMessage, stopStreaming };
}
```

---

## 9. Authentication

### 9.1 NextAuth Config

```typescript
// lib/auth.ts
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { prisma } from './db';
import bcrypt from 'bcryptjs';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
        });

        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );

        if (!valid) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  pages: {
    signIn: '/sign-in',
    error: '/sign-in',
  },
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      return session;
    },
  },
});
```

### 9.2 Sign-in Page

```tsx
// app/(auth)/sign-in/page.tsx
// Follows the existing design: liquid glass bg + glass card
// FIXES: 
//  - Form must use controlled state (not HTML form submit)
//  - Show loading state on button during auth
//  - Error display with animation
//  - Input autofill styling must be overridden for dark mode

export default function SignInPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError('Invalid email or password');
        setLoading(false);
        return;
      }

      router.push('/');
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <MeshBackground />
      
      <motion.div
        className="auth-card glass-heavy"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
      >
        {/* ... form contents ... */}
        
        {/* Fix: Override browser autofill background */}
        <style>{`
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus {
            -webkit-box-shadow: 0 0 0 1000px rgba(13,13,20,0.8) inset !important;
            -webkit-text-fill-color: rgba(255,255,255,0.92) !important;
            caret-color: rgba(255,255,255,0.92);
          }
        `}</style>
      </motion.div>
    </div>
  );
}
```

---

## 10. Settings Panel

### 10.1 Structure

Open as a right-side sheet on desktop, full-screen bottom sheet on mobile.

```tsx
// Sections:
// 1. API Keys — per-provider input fields
// 2. Appearance — theme toggle (dark/light/system), accent color
// 3. AI Defaults — default model, temperature slider, system prompt textarea
// 4. Context Window — visual slider showing tokens used / max
// 5. Memory — toggle for heuristic memory extraction
// 6. Account — name, email, change password, delete account
// 7. About — version, changelog link
```

### 10.2 API Key Input

```tsx
// Per provider: Anthropic, OpenAI, Gemini, Mistral, GitHub Models
// Show: label, key input (masked), test button, status pill
// Test: fires a minimal API call to verify key works
// Status: "Valid ✓" (green) | "Invalid ✗" (red) | "Untested" (gray)

export function ApiKeyInput({ provider }: { provider: string }) {
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState<'idle' | 'testing' | 'valid' | 'invalid'>('idle');

  const testKey = async () => {
    setStatus('testing');
    try {
      const res = await fetch('/api/test-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, key }),
      });
      setStatus(res.ok ? 'valid' : 'invalid');
    } catch {
      setStatus('invalid');
    }
  };

  const saveKey = async () => {
    await fetch('/api/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, key }),
    });
    toast.success(`${provider} API key saved`);
  };

  return (
    <div className="api-key-row">
      <label className="provider-label">
        <ProviderIcon provider={provider} />
        {PROVIDER_NAMES[provider]}
      </label>
      
      <div className="key-input-group">
        <input
          type={visible ? 'text' : 'password'}
          value={key}
          onChange={e => { setKey(e.target.value); setStatus('idle'); }}
          placeholder={`${provider === 'anthropic' ? 'sk-ant-' : 'sk-'}...`}
          className="glass"
        />
        <button onClick={() => setVisible(v => !v)} className="icon-btn">
          {visible ? <EyeOffIcon size={14}/> : <EyeIcon size={14}/>}
        </button>
        <button onClick={testKey} disabled={!key || status === 'testing'} className="btn-sm">
          {status === 'testing' ? <Spinner /> : 'Test'}
        </button>
        <button onClick={saveKey} disabled={!key || status !== 'valid'} className="btn-sm btn-accent">
          Save
        </button>
      </div>

      <StatusPill status={status} />
    </div>
  );
}
```

---

## 11. Slash Command Palette

```tsx
// components/chat/SlashCommandPalette.tsx
const COMMANDS = [
  { id: 'image',    icon: '🖼️',  label: 'Analyze image',      description: 'Upload and analyze an image' },
  { id: 'code',     icon: '💻',  label: 'Code mode',           description: 'Optimize for code generation' },
  { id: 'summary',  icon: '📝',  label: 'Summarize',           description: 'Summarize a document or URL' },
  { id: 'translate',icon: '🌐',  label: 'Translate',           description: 'Translate text to another language' },
  { id: 'explain',  icon: '🔍',  label: 'Explain',             description: 'Explain a concept step by step' },
  { id: 'clear',    icon: '🗑️',  label: 'Clear chat',          description: 'Start a fresh conversation' },
  { id: 'model',    icon: '🤖',  label: 'Switch model',        description: 'Change the active AI model' },
  { id: 'system',   icon: '⚙️',  label: 'Set system prompt',   description: 'Change the system instructions' },
];

export function SlashCommandPalette({ onClose, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const filtered = COMMANDS.filter(c =>
    c.label.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <motion.div
      className="slash-palette glass-heavy"
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.97 }}
      transition={{ duration: 0.15 }}
    >
      <div className="slash-search glass">
        <SlashIcon size={14} />
        <input
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Type a command..."
          className="slash-input"
          onKeyDown={e => e.key === 'Escape' && onClose()}
        />
      </div>
      
      <div className="slash-list" role="listbox">
        {filtered.map(cmd => (
          <button
            key={cmd.id}
            className="slash-item glass-interactive"
            onClick={() => { onSelect(`/${cmd.id} `); onClose(); }}
            role="option"
          >
            <span className="slash-icon">{cmd.icon}</span>
            <div>
              <p className="slash-label">{cmd.label}</p>
              <p className="slash-desc">{cmd.description}</p>
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="slash-empty">No commands found</p>
        )}
      </div>
    </motion.div>
  );
}
```

```css
.slash-palette {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0; right: 0;
  border-radius: var(--radius-xl);
  border: 1px solid var(--glass-border);
  overflow: hidden;
  box-shadow: var(--shadow-lg);
  z-index: 200;
}

.slash-list {
  max-height: 280px;
  overflow-y: auto;
  padding: var(--space-2);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.slash-item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  border: none;
  text-align: left;
  cursor: pointer;
  width: 100%;
}

.slash-icon {
  width: 32px; height: 32px;
  border-radius: var(--radius-sm);
  background: var(--glass-bg-hover);
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.slash-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}

.slash-desc {
  font-size: var(--text-xs);
  color: var(--text-tertiary);
  margin: 0;
}
```

---

## 12. Markdown Renderer

Critical for AI responses. Must handle:

```tsx
// components/chat/MarkdownRenderer.tsx
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <ReactMarkdown
      className="markdown-body"
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeHighlight]}
      components={{
        code({ node, className, children, ...props }: any) {
          const isBlock = /language-/.test(className || '');
          if (!isBlock) {
            return <code className="inline-code" {...props}>{children}</code>;
          }
          const lang = (className || '').replace('language-', '');
          const code = String(children).trim();
          return (
            <div className="code-block">
              <div className="code-block-header">
                <span className="code-lang">{lang || 'code'}</span>
                <CopyButton text={code} />
              </div>
              <pre className={className}><code>{children}</code></pre>
            </div>
          );
        },
        // Override table for glass styling
        table: ({ children }) => (
          <div className="table-wrapper"><table>{children}</table></div>
        ),
      }}
    />
  );
}
```

```css
/* Markdown body resets */
.markdown-body { color: var(--text-primary); line-height: var(--leading-relaxed); }
.markdown-body p { margin: 0 0 var(--space-3); }
.markdown-body p:last-child { margin-bottom: 0; }
.markdown-body h1, .markdown-body h2, .markdown-body h3 {
  font-weight: 700; letter-spacing: var(--tracking-tight);
  margin: var(--space-5) 0 var(--space-3);
  color: var(--text-primary);
}
.markdown-body h1 { font-size: var(--text-2xl); }
.markdown-body h2 { font-size: var(--text-xl); }
.markdown-body h3 { font-size: var(--text-lg); }
.markdown-body ul, .markdown-body ol {
  margin: 0 0 var(--space-3); padding-left: var(--space-6);
}
.markdown-body li { margin-bottom: var(--space-1); }
.markdown-body a { color: #A78BFA; text-decoration: underline; }
.markdown-body a:hover { color: #C4B5FD; }
.markdown-body hr { border: none; border-top: 1px solid var(--glass-border); margin: var(--space-6) 0; }
.markdown-body blockquote {
  border-left: 3px solid var(--accent-primary);
  padding-left: var(--space-4);
  margin: var(--space-4) 0;
  color: var(--text-secondary);
}

/* Inline code */
.inline-code {
  font-family: var(--font-mono);
  font-size: 0.875em;
  background: rgba(124,58,237,0.12);
  color: #C4B5FD;
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid rgba(124,58,237,0.2);
}

/* Code block */
.code-block {
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 1px solid var(--glass-border);
  margin: var(--space-4) 0;
}

.code-block-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-2) var(--space-4);
  background: rgba(255,255,255,0.04);
  border-bottom: 1px solid var(--glass-border);
}

.code-lang {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: var(--tracking-wide);
}

.code-block pre {
  margin: 0;
  padding: var(--space-4);
  overflow-x: auto;
  font-size: var(--text-sm);
  font-family: var(--font-mono);
  line-height: 1.6;
  background: rgba(0,0,0,0.2);
}

/* Tables */
.table-wrapper { overflow-x: auto; margin: var(--space-4) 0; border-radius: var(--radius-md); border: 1px solid var(--glass-border); }
.markdown-body table { border-collapse: collapse; width: 100%; font-size: var(--text-sm); }
.markdown-body th { padding: var(--space-2) var(--space-4); text-align: left; border-bottom: 1px solid var(--glass-border); background: var(--glass-bg); font-weight: 600; }
.markdown-body td { padding: var(--space-2) var(--space-4); border-bottom: 1px solid rgba(255,255,255,0.04); }
.markdown-body tr:last-child td { border-bottom: none; }
.markdown-body tr:hover td { background: var(--glass-bg); }
```

---

## 13. Toast Notifications

Replace `alert()` / console errors with a glass toast system:

```tsx
// components/shared/Toast.tsx
// Use sonner library: npm install sonner

// In root layout:
import { Toaster } from 'sonner';
<Toaster
  position="bottom-center"
  toastOptions={{
    classNames: {
      toast: 'glass toast',
      success: 'toast-success',
      error: 'toast-error',
    },
  }}
/>
```

```css
.toast {
  background: var(--glass-bg) !important;
  backdrop-filter: blur(var(--glass-blur-heavy)) !important;
  -webkit-backdrop-filter: blur(var(--glass-blur-heavy)) !important;
  border: 1px solid var(--glass-border) !important;
  color: var(--text-primary) !important;
  border-radius: var(--radius-lg) !important;
  font-family: var(--font-sans) !important;
  font-size: var(--text-sm) !important;
  box-shadow: var(--shadow-lg) !important;
}
```

---

## 14. Error States

Every error must be explicit, non-vague, and actionable.

| Error | Message | Action |
|-------|---------|--------|
| No API key | "No API key for [Provider]. Add one in Settings." | Button: "Open Settings" |
| Invalid key | "API key rejected by [Provider]. Check it in Settings." | Button: "Open Settings" |
| Rate limit | "Rate limit hit. Try again in a moment." | Button: "Retry in 30s" countdown |
| Network error | "Network error. Check your connection." | Button: "Retry" |
| Model unavailable | "[Model] isn't available with this key." | Button: "Switch Model" |
| Stream interrupted | "Response cut off. You can regenerate." | Button: "Regenerate" |
| Session not found | "Chat not found. It may have been deleted." | Button: "New Chat" |
| 500 from server | "Server error. Please try again." | Button: "Retry" |

Show errors:
1. **In-chat**: Replace streaming bubble with styled error message
2. **Toast**: For background/session errors
3. **Input bar**: Red border pulse for blocking errors

---

## 15. Loading States

| State | UX |
|-------|----|
| Initial page load | Skeleton loaders for sidebar + chat area with glass shimmer animation |
| Sending message | Input disabled, send button shows spinner |
| Streaming response | Typing indicator → replaced by streaming text with blinking cursor |
| Generating title | "..." in sidebar, then fades to generated title |
| Deleting session | Optimistic removal with undo toast (3s) |
| Saving API key | Inline spinner on Save button |

```css
/* Skeleton shimmer */
.skeleton {
  background: linear-gradient(
    90deg,
    var(--glass-bg) 25%,
    var(--glass-bg-hover) 50%,
    var(--glass-bg) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: var(--radius-md);
}

@keyframes shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

---

## 16. Accessibility

| Requirement | Implementation |
|-------------|---------------|
| Keyboard navigation | Full tab order; sidebar sessions navigable with arrow keys; Escape closes all overlays |
| Focus indicators | 2px ring in accent color on all interactive elements |
| Screen readers | `aria-live="polite"` on message container for streaming; all icons have `aria-label` |
| Reduced motion | `prefers-reduced-motion: reduce` disables all animations, keeps state changes |
| Color contrast | All text meets WCAG AA (4.5:1 minimum) |
| Touch targets | All buttons minimum 44×44px on mobile |
| Input zoom prevention | `font-size: 16px` on all inputs to prevent iOS auto-zoom |

```css
/* Focus ring — appears only on keyboard nav */
:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

/* Prevent iOS input zoom */
input, textarea, select {
  font-size: 16px;
}

@media (min-width: 768px) {
  input, textarea, select {
    font-size: var(--text-base);
  }
}
```

---

## 17. Performance Requirements

| Metric | Target |
|--------|--------|
| LCP (Largest Contentful Paint) | < 1.8s |
| INP (Interaction to Next Paint) | < 100ms |
| CLS (Cumulative Layout Shift) | < 0.05 |
| First Token Received | < 1.5s from send |
| Time To Interactive | < 3.0s |
| Bundle size (JS) | < 150KB gzipped first load |

### Performance Techniques

1. **Next.js App Router** with React Server Components for static UI
2. **Dynamic imports** for heavy components: `const Markdown = dynamic(() => import('./MarkdownRenderer'), { ssr: false })`
3. **Virtualized message list** with `@tanstack/react-virtual` for chats with 100+ messages
4. **Optimistic updates** — add user message immediately, don't wait for server
5. **Debounce** session title generation (1000ms after last message)
6. **Memoize** message components with `React.memo` + stable keys
7. **GPU-only transforms** — only animate `transform` and `opacity`, never `height`, `top`, `left`
8. **Orb animations** use `will-change: transform` and run on compositor thread
9. **Image optimization** via `next/image` for all user avatars and attachments

---

## 18. Implementation Priorities

Implement in this exact order:

### Phase 1 — Foundation (Ship this first)
1. Database schema + migrations
2. Auth (sign-in / sign-up / session)
3. App shell layout (desktop + mobile, responsive)
4. Sidebar with session list (create, delete, rename)
5. Basic chat window + input bar
6. One working provider (Anthropic)
7. SSE streaming
8. Toast errors

### Phase 2 — Polish
9. All providers (OpenAI, Gemini, Mistral)
10. Model picker
11. Markdown renderer with syntax highlighting
12. Message action bar (copy, regenerate, edit)
13. Empty state with suggestions
14. Slash command palette
15. Auto-generated session titles
16. Typing indicator

### Phase 3 — Power Features
17. Image attachment support
18. Voice input (Web Speech API)
19. Settings panel (API keys, appearance, defaults)
20. Context window slider
21. System prompt editor
22. Session search
23. Pin/archive sessions
24. Keyboard shortcuts (Cmd+K new chat, Cmd+/ command palette)

### Phase 4 — Native Feel
25. PWA manifest + service worker
26. Swipe-to-delete sessions (mobile)
27. Haptic feedback (mobile, via `navigator.vibrate`)
28. Share conversation (generate public link)
29. Export chat (JSON / Markdown)
30. Light mode polish

---

## 19. Known Bug Fixes (Current Nino)

| Bug | Root Cause | Fix |
|-----|-----------|-----|
| Form submits & reloads page | HTML `<form>` submit default | Always call `e.preventDefault()` and use `onSubmit` handler |
| API calls fail silently | No error handling in fetch | Wrap every `fetch` in try/catch; check `res.ok`; show toast |
| Input bar pushed off screen by keyboard on iOS | Fixed `bottom` positioning doesn't account for virtual keyboard | Use `position: sticky` + `env(safe-area-inset-bottom)` + set `height: 100dvh` |
| Page white-flashes on load | SSR renders before CSS vars load | Move CSS vars to `globals.css` with `:root`; avoid JS-in-CSS |
| Messages jump/flash during stream | State mutation causes remount | Use stable message IDs and update content in-place in Zustand |
| Textarea doesn't resize | No height recalculation | `useEffect` on value change, set `height: auto` then `scrollHeight` |
| Autofill breaks dark mode | Browser injection overwrites bg | Add `-webkit-box-shadow` inset override in CSS |
| Sidebar overlaps content on tablet | Wrong z-index/layout at 768–1023px breakpoint | Use overlay drawer at < 1024px; fixed panel only at ≥ 1024px |
| Model not persisted across sessions | Only stored in component state | Store in Zustand with `localStorage` persistence via `persist` middleware |
| Streaming stops but spinner stays | `finally` block not reached on abort | Always call `setStreaming(false)` in both `catch` and `finally` |
| Empty messages sent | No trim + empty check | `if (!value.trim()) return` before every send |
| Double messages on fast send | Race condition | Disable input/send during streaming |
| API key sent client-side | Key in body of fetch from client | Keys MUST only exist server-side; fetch from DB in route handler |

---

## 20. File Checklist for MiniMax

Complete this in order. Check each off:

- [ ] `prisma/schema.prisma` — full schema
- [ ] `app/globals.css` — all CSS variables + base styles
- [ ] `components/layout/MeshBackground.tsx` — animated orbs
- [ ] `lib/auth.ts` — NextAuth config
- [ ] `app/(auth)/sign-in/page.tsx` — auth page
- [ ] `app/(auth)/sign-up/page.tsx` — registration page
- [ ] `store/chatStore.ts` — Zustand store
- [ ] `app/(app)/layout.tsx` — app shell
- [ ] `components/sidebar/Sidebar.tsx` — full sidebar
- [ ] `components/layout/MobileHeader.tsx` — mobile top bar
- [ ] `components/chat/ChatWindow.tsx` — message list
- [ ] `components/chat/MessageBubble.tsx` — individual messages
- [ ] `components/chat/InputBar.tsx` — input + actions
- [ ] `components/chat/ModelPicker.tsx` — model dropdown
- [ ] `components/chat/SlashCommandPalette.tsx` — slash commands
- [ ] `components/chat/MarkdownRenderer.tsx` — markdown + code
- [ ] `components/chat/EmptyState.tsx` — new chat screen
- [ ] `app/api/chat/route.ts` — streaming API route
- [ ] `app/api/sessions/route.ts` — session CRUD
- [ ] `hooks/useChat.ts` — streaming hook
- [ ] `app/(app)/page.tsx` — home / new chat redirect
- [ ] `app/(app)/chat/[id]/page.tsx` — chat page
- [ ] Settings panel + API key management
- [ ] Toast system (sonner)

---

## 21. Dependencies

```json
{
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "typescript": "^5.0.0",
    "@prisma/client": "^5.0.0",
    "prisma": "^5.0.0",
    "next-auth": "^5.0.0",
    "bcryptjs": "^2.4.3",
    "zustand": "^4.5.0",
    "framer-motion": "^11.0.0",
    "ai": "^3.0.0",
    "@ai-sdk/anthropic": "latest",
    "@ai-sdk/google": "latest",
    "@ai-sdk/openai": "latest",
    "react-markdown": "^9.0.0",
    "remark-gfm": "^4.0.0",
    "rehype-highlight": "^7.0.0",
    "highlight.js": "^11.0.0",
    "sonner": "^1.0.0",
    "nanoid": "^5.0.0",
    "lucide-react": "^0.400.0",
    "tailwindcss": "^4.0.0",
    "@tanstack/react-virtual": "^3.0.0"
  }
}
```

---

*End of PRD — Version 3.0*  
*Total Sections: 21 | Estimated Implementation: ~40 hours*
