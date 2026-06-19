---
name: project-canvy
description: Canvy — personal knowledge canvas app (Next.js 14, Supabase, React Flow, Claude AI)
metadata:
  type: project
---

Canvy is a spatial, AI-powered knowledge capture tool built in Next.js 14 App Router.

**Why:** Personal project for saving links, ideas, books, places onto a freeform zoomable canvas.

**How to apply:** When working on this project, refer to PROJECT_SPEC.md at the repo root for full feature spec and build phases.

Phase 1 (MVP) is complete:
- Supabase schema at supabase/migrations/001_initial_schema.sql
- Auth (email + Google OAuth) at app/(auth)/login/
- Unfurl API at app/api/unfurl/ using lib/unfurl.ts
- React Flow canvas at components/canvas/CanvasBoard.tsx
- Card types: LinkCard, IdeaCard, BookCard, PlaceCard
- QuickAdd modal (double-click canvas or + button)
- Board switching in CanvasLayout.tsx
- Position save on drag via PATCH /api/items/[id]

Phase 2 = edges/AI, Phase 3 = Safari extension, Phase 4 = polish.
