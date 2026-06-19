import { NextRequest, NextResponse } from 'next/server'

const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/avif']
const MAX_SIZE = 5 * 1024 * 1024 // 5 MB

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url')
  if (!url) return new NextResponse('url required', { status: 400 })

  // Only proxy http/https URLs
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return new NextResponse('invalid url', { status: 400 })
    }
  } catch {
    return new NextResponse('invalid url', { status: 400 })
  }

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Canvy/1.0)',
        Accept: 'image/*',
      },
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) return new NextResponse('fetch failed', { status: 502 })

    const contentType = res.headers.get('content-type') ?? ''
    const baseType = contentType.split(';')[0].trim()
    if (!ALLOWED_CONTENT_TYPES.some((t) => baseType.startsWith(t))) {
      return new NextResponse('not an image', { status: 400 })
    }

    const buffer = await res.arrayBuffer()
    if (buffer.byteLength > MAX_SIZE) return new NextResponse('image too large', { status: 413 })

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': baseType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        'Content-Length': String(buffer.byteLength),
      },
    })
  } catch {
    return new NextResponse('proxy error', { status: 502 })
  }
}
