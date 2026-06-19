import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CanvasLayout from '../CanvasLayout'

export default async function BoardPage({ params }: { params: { board_id: string } }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: boards } = await supabase
    .from('boards')
    .select('id, name')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })

  return <CanvasLayout boards={boards ?? []} activeBoardId={params.board_id} />
}
