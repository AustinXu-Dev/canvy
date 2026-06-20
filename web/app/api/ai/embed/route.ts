import { NextRequest, NextResponse } from 'next/server'
import { createApiClient as createClient } from '@/lib/supabase/server'
import { embedText } from '@/lib/mistral'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { item_id, text } = await req.json()
  if (!item_id || !text) return NextResponse.json({ error: 'item_id and text required' }, { status: 400 })

  try {
    const embedding = await embedText(text)
    const { error } = await supabase
      .from('items')
      .update({ embedding })
      .eq('id', item_id)
      .eq('user_id', user.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[embed]', err)
    return NextResponse.json({ error: 'embedding failed' }, { status: 500 })
  }
}
