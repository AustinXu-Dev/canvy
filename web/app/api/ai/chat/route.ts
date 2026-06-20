import { NextRequest, NextResponse } from 'next/server'
import { createApiClient as createClient } from '@/lib/supabase/server'
import { mistral, embedText, buildItemContext } from '@/lib/mistral'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { messages, board_id } = await req.json()
  if (!messages?.length) return NextResponse.json({ error: 'messages required' }, { status: 400 })

  const lastUserMessage: string = messages.findLast((m: { role: string }) => m.role === 'user')?.content ?? ''

  // RAG: embed the user query and find similar saved items
  let itemContext = ''
  try {
    const queryEmbedding = await embedText(lastUserMessage)
    const { data: matches } = await supabase.rpc('match_items', {
      query_embedding: queryEmbedding,
      match_user_id: user.id,
      match_count: 5,
    })
    if (matches?.length) {
      itemContext = buildItemContext(matches)
    }
  } catch {
    // RAG is best-effort; continue without it
  }

  // Optionally also include all items on the current board as context
  if (board_id && !itemContext) {
    const { data: boardItems } = await supabase
      .from('items')
      .select('title, description, url, type')
      .eq('board_id', board_id)
      .eq('user_id', user.id)
      .limit(20)

    if (boardItems?.length) {
      itemContext = buildItemContext(boardItems)
    }
  }

  const systemPrompt = [
    'You are a helpful personal knowledge assistant. The user has a canvas of saved items — links, ideas, books, and places.',
    itemContext
      ? `Here are the most relevant items from their canvas:\n\n${itemContext}\n\nReference these when answering questions about their saves.`
      : 'The user has not saved any items yet, or none matched this query.',
    'Be concise and helpful. When referencing a saved item, mention its title.',
  ].join('\n\n')

  const stream = await mistral.chat.stream({
    model: 'mistral-small-latest',
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages,
    ],
  })

  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        const raw = chunk.data.choices[0]?.delta?.content
        const text = typeof raw === 'string' ? raw : ''
        if (text) controller.enqueue(encoder.encode(text))
      }
      controller.close()
    },
  })

  return new NextResponse(readable, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
