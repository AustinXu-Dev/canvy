import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()

  if (!session) return NextResponse.json({ token: null })

  return NextResponse.json(
    { token: session.access_token },
    { headers: { 'Access-Control-Allow-Origin': '*' } }
  )
}
