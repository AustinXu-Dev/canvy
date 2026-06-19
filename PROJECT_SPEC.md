# Canvy — Personal Knowledge Canvas

A spatial, AI-powered knowledge capture tool. Save links, ideas, books, and travel spots onto a freeform canvas. Connect related items, and ask AI questions about anything you've saved.

---

## Core Concept

Canvy is a **freeform, zoomable canvas** where every saved item becomes a card. Cards can be dragged, grouped into boards, and connected to each other with edges — like a personal Miro meets a second brain. A built-in AI assistant can search the web, reference your saved items, and suggest connections.

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js 14 (App Router) | Familiar stack, SSR for unfurling |
| Canvas engine | React Flow | Handles nodes, edges, drag, zoom out of the box |
| Backend / DB | Supabase | Auth, Postgres, pgvector for embeddings, storage |
| AI | Claude API (claude-sonnet-4-6) | Chat, suggestions, semantic search |
| Embeddings | Supabase pgvector + OpenAI `text-embedding-3-small` | RAG over saved items |
| Styling | Tailwind CSS | Consistent with existing projects |
| Link unfurling | Custom `/api/unfurl` route (server-side) | Bypass CORS, parse OG + oEmbed |
| Browser extension | Safari Web Extension (SwiftUI + WKWebView) | Native Safari capture |

---

## Data Model (Supabase)

### `boards`
```sql
id          uuid primary key
user_id     uuid references auth.users
name        text
description text
created_at  timestamptz
updated_at  timestamptz
```

### `items`
```sql
id            uuid primary key
user_id       uuid references auth.users
board_id      uuid references boards (nullable — item can be unboarded)
type          text  -- 'link' | 'idea' | 'book' | 'place' | 'note'
title         text
description   text
url           text
image_url     text
favicon_url   text
source_domain text
raw_metadata  jsonb  -- full OG/oEmbed payload
content       text   -- extracted text for AI/search
embedding     vector(1536)  -- pgvector
position_x    float
position_y    float
width         float default 280
created_at    timestamptz
updated_at    timestamptz
```

### `edges`
```sql
id          uuid primary key
user_id     uuid references auth.users
board_id    uuid references boards
source_id   uuid references items
target_id   uuid references items
label       text  -- optional: "inspired", "related to", "part of"
created_at  timestamptz
```

### `ai_messages`
```sql
id          uuid primary key
user_id     uuid references auth.users
board_id    uuid references boards (nullable — global chat)
role        text  -- 'user' | 'assistant'
content     text
created_at  timestamptz
```

---

## Features

### 1. Canvas & Boards

- Infinite zoomable/pannable canvas powered by React Flow
- Create multiple boards (e.g. "2025 Travel", "Book List", "Side Project Ideas")
- Items are nodes; connections are edges
- Drag items freely; positions saved to Supabase
- Double-click empty canvas → quick add menu
- Group/ungroup items visually
- Mini-map for navigation

### 2. Link Capture & Rich Previews

**Paste a URL → instant rich card preview.**

Server-side `/api/unfurl?url=...` endpoint:

1. **oEmbed check** — YouTube, Spotify, Twitter/X, Reddit, Vimeo, etc.
2. **OG tag scrape** — fetch page, parse `og:title`, `og:image`, `og:description`, `og:site_name`
3. **Fallback** — favicon + domain + page title

**Card types by domain:**

| Source | Card shows |
|---|---|
| YouTube | Thumbnail, title, channel, duration |
| Medium / Blog | Hero image, title, author, read time |
| Twitter/X | Tweet text, author, media |
| Spotify | Album art, track/playlist name, artist |
| GitHub | Repo name, description, language, stars |
| Google Maps / location | Map preview, place name, address |
| Instagram / Facebook | Best-effort OG preview (Meta blocks rich embeds) |
| Generic URL | OG image, title, description, domain |

**Book items:** Paste an Amazon/Goodreads link or add manually (title, author, cover, notes).

**Place items:** Paste a Google Maps URL or search by name; stores coordinates + place metadata.

**Idea / Note items:** Plain text card, no URL required.

### 3. Connections

- Drag from one card's handle to another to create an edge
- Optional edge label (e.g. "inspired by", "related to", "follow up")
- Edge types: straight, curved, step
- Click an edge to delete or label it

### 4. AI Assistant

A sidebar chat (or floating panel) that can:

- **Answer questions about your saves**: "What books have I saved about product design?"
- **Web search + answer**: "What's the best time of year to visit Kyoto?" (searches web, then answers)
- **Suggest connections**: "These two items seem related — want to connect them?"
- **Summarize a card**: Right-click any card → "Summarize with AI"
- **Expand an idea**: Right-click any idea card → "Help me develop this"

AI has access to:
- All your saved items (via pgvector semantic search — RAG)
- Web search (Claude API web search tool)
- Current board context (which items are visible)

### 5. Safari Extension

A native Safari Web Extension that:
- Adds a toolbar button in Safari
- Click → shows a popup with current page's title, URL, image
- Select a board to save to
- Add a personal note before saving
- Hit "Save" → item appears on canvas in real time (Supabase realtime)

---

## API Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/unfurl` | GET | Unfurl a URL → return metadata |
| `/api/items` | GET, POST | List or create items |
| `/api/items/[id]` | PATCH, DELETE | Update or delete item |
| `/api/edges` | POST, DELETE | Create or delete connections |
| `/api/boards` | GET, POST | List or create boards |
| `/api/ai/chat` | POST | Send message to AI assistant |
| `/api/ai/embed` | POST | Generate + store embedding for item |

---

## App Pages / Routes

```
/                        → Landing / login
/canvas                  → Main canvas (default board)
/canvas/[board_id]       → Specific board canvas
/settings                → Account, API keys, preferences
```

---

## Project Structure

```
canvy/
├── app/
│   ├── (auth)/
│   │   └── login/
│   ├── canvas/
│   │   ├── page.tsx              ← Default canvas
│   │   └── [board_id]/
│   │       └── page.tsx
│   ├── settings/
│   │   └── page.tsx
│   └── api/
│       ├── unfurl/route.ts
│       ├── items/route.ts
│       ├── items/[id]/route.ts
│       ├── edges/route.ts
│       ├── boards/route.ts
│       └── ai/
│           ├── chat/route.ts
│           └── embed/route.ts
├── components/
│   ├── canvas/
│   │   ├── CanvasBoard.tsx       ← React Flow wrapper
│   │   ├── nodes/
│   │   │   ├── LinkCard.tsx
│   │   │   ├── IdeaCard.tsx
│   │   │   ├── BookCard.tsx
│   │   │   └── PlaceCard.tsx
│   │   └── edges/
│   │       └── LabeledEdge.tsx
│   ├── ai/
│   │   └── AISidebar.tsx
│   ├── capture/
│   │   └── QuickAddModal.tsx
│   └── ui/                       ← shadcn/ui components
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   └── server.ts
│   ├── unfurl.ts                 ← OG + oEmbed logic
│   ├── embeddings.ts             ← pgvector helpers
│   └── ai.ts                     ← Claude API helpers
├── safari-extension/             ← Native Safari extension (separate Xcode target)
└── supabase/
    └── migrations/
        └── 001_initial_schema.sql
```

---

## Build Phases

### Phase 1 — Foundation (MVP)
- [ ] Supabase schema + auth (email + Google OAuth)
- [ ] Basic canvas with React Flow (drag, zoom, pan)
- [ ] Link unfurl API (`/api/unfurl`)
- [ ] Quick add modal (paste URL or type idea)
- [ ] Card components per type (Link, Idea, Book, Place)
- [ ] Save item positions back to Supabase
- [ ] Create / switch boards

### Phase 2 — Connections + AI
- [ ] Edge creation (drag between card handles)
- [ ] Edge labels
- [ ] AI sidebar chat
- [ ] pgvector embeddings on save
- [ ] RAG: AI searches your saves before answering
- [ ] Web search integration in AI

### Phase 3 — Safari Extension
- [ ] Xcode Safari Web Extension target
- [ ] Capture popup UI (SwiftUI or HTML/JS)
- [ ] Auth token passthrough to Supabase
- [ ] Real-time card appearance on canvas after save

### Phase 4 — Polish
- [ ] Right-click context menu on cards (Summarize, Expand, Delete, Connect)
- [ ] AI auto-suggest connections
- [ ] Search across all items
- [ ] Mobile-responsive view (read-only canvas)
- [ ] Export board as image or PDF

---

## Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
OPENAI_API_KEY=           # for embeddings (text-embedding-3-small)
```

---

## Key Dependencies

```json
{
  "@anthropic-ai/sdk": "latest",
  "@supabase/ssr": "latest",
  "@supabase/supabase-js": "latest",
  "reactflow": "latest",
  "open-graph-scraper": "latest",
  "tailwindcss": "latest",
  "shadcn/ui": "latest"
}
```

---

## Notes for Claude Code

- Use **Next.js 14 App Router** with server components where possible
- All Supabase mutations go through **server actions or API routes** — never expose service role key to client
- The `/api/unfurl` route must run **server-side only** to avoid CORS issues when scraping external pages
- React Flow canvas should be a **client component** (`"use client"`) — it cannot be server-rendered
- Embeddings are generated **on item save** (async, non-blocking) via a Supabase Edge Function or background API call
- Safari extension is a **separate Xcode project** — scaffold the web app first, extension in Phase 3
- Use **Supabase Realtime** to push new items to the canvas when saved via extension
