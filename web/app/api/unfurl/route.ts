import { NextRequest, NextResponse } from 'next/server'
import { unfurlUrl } from '@/lib/unfurl'

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url')
  if (!url) return NextResponse.json({ error: 'url is required' }, { status: 400 })

  try {
    new URL(url)
  } catch {
    return NextResponse.json({ error: 'invalid url' }, { status: 400 })
  }

  try {
    const result = await unfurlUrl(url)
    return NextResponse.json(result)
  } catch (err) {
    console.error('[unfurl]', err)
    return NextResponse.json({ error: 'failed to unfurl' }, { status: 500 })
  }
}
