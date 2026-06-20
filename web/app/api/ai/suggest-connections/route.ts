import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mistral } from '@/lib/mistral'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { board_id } = await req.json()

  const query = supabase
    .from('items')
    .select('id, type, title, description, source_domain, url')
    .eq('user_id', user.id)
    .limit(30)

  if (board_id) query.eq('board_id', board_id)

  const { data: items } = await query

  if (!items?.length || items.length < 2) {
    return NextResponse.json({ suggestions: [] })
  }

  // Also fetch existing edges so we don't suggest duplicates
  const { data: existingEdges } = await supabase
    .from('edges')
    .select('source_id, target_id')
    .eq('user_id', user.id)

  const existingPairs = new Set(
    (existingEdges ?? []).flatMap((e) => [
      `${e.source_id}:${e.target_id}`,
      `${e.target_id}:${e.source_id}`,
    ])
  )

  const itemList = items
    .map((it, i) => `[${i}] id=${it.id} type=${it.type} title="${it.title ?? ''}" ${it.description ? `desc="${it.description.slice(0, 80)}"` : ''}`)
    .join('\n')

  const prompt = `You are analyzing a personal knowledge canvas. Here are the saved items:

${itemList}

Suggest up to 5 pairs of items that are meaningfully related and would benefit from being connected. Only suggest connections that don't already exist and where the relationship is genuinely interesting.

Respond with ONLY valid JSON in this exact format, no markdown:
{"suggestions":[{"source_index":0,"target_index":1,"reason":"short reason why they're related"}]}`

  const response = await mistral.chat.complete({
    model: 'mistral-small-latest',
    messages: [{ role: 'user', content: prompt }],
    responseFormat: { type: 'json_object' },
  })

  const raw = response.choices?.[0]?.message?.content ?? '{}'
  const text = typeof raw === 'string' ? raw : ''

  let parsed: { suggestions?: { source_index: number; target_index: number; reason: string }[] } = {}
  try { parsed = JSON.parse(text) } catch { /* return empty */ }

  const suggestions = (parsed.suggestions ?? [])
    .filter((s) => {
      const src = items[s.source_index]
      const tgt = items[s.target_index]
      if (!src || !tgt) return false
      if (existingPairs.has(`${src.id}:${tgt.id}`)) return false
      return true
    })
    .map((s) => ({
      source_id: items[s.source_index].id,
      source_title: items[s.source_index].title,
      target_id: items[s.target_index].id,
      target_title: items[s.target_index].title,
      reason: s.reason,
    }))

  return NextResponse.json({ suggestions })
}
