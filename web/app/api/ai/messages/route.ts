import { NextRequest, NextResponse } from 'next/server'
import { createApiClient as createClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const boardId = req.nextUrl.searchParams.get('board_id')
  let query = supabase
    .from('ai_messages')
    .select('id, role, content, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(100)

  if (boardId) query = query.eq('board_id', boardId)
  else query = query.is('board_id', null)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { role, content, board_id } = await req.json()
  const { data, error } = await supabase
    .from('ai_messages')
    .insert({ role, content, board_id: board_id ?? null, user_id: user.id })
    .select('id')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const boardId = req.nextUrl.searchParams.get('board_id')
  let query = supabase.from('ai_messages').delete().eq('user_id', user.id)
  if (boardId) query = query.eq('board_id', boardId)
  else query = query.is('board_id', null)

  const { error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return new NextResponse(null, { status: 204 })
}
