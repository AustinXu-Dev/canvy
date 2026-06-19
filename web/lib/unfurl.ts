export interface UnfurlResult {
  title: string | null
  description: string | null
  image_url: string | null
  favicon_url: string | null
  source_domain: string | null
  url: string
  type: 'link' | 'idea' | 'book' | 'place' | 'note'
  raw_metadata: Record<string, unknown>
}

const OEMBED_PROVIDERS: Record<string, string> = {
  'youtube.com': 'https://www.youtube.com/oembed',
  'youtu.be': 'https://www.youtube.com/oembed',
  'vimeo.com': 'https://vimeo.com/api/oembed.json',
  'twitter.com': 'https://publish.twitter.com/oembed',
  'x.com': 'https://publish.twitter.com/oembed',
  'reddit.com': 'https://www.reddit.com/oembed',
  'spotify.com': 'https://open.spotify.com/oembed',
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '')
  } catch {
    return ''
  }
}

async function tryOEmbed(url: string, domain: string): Promise<Record<string, unknown> | null> {
  const endpoint = OEMBED_PROVIDERS[domain]
  if (!endpoint) return null
  try {
    const res = await fetch(`${endpoint}?url=${encodeURIComponent(url)}&format=json`, {
      headers: { 'User-Agent': 'Canvy/1.0' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

async function scrapeOG(url: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Canvy/1.0)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()

  const get = (prop: string) => {
    const m = html.match(new RegExp(`<meta[^>]+property=["']og:${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:${prop}["']`, 'i'))
    return m?.[1] ?? null
  }
  const getMeta = (name: string) => {
    const m = html.match(new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${name}["']`, 'i'))
    return m?.[1] ?? null
  }
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)

  // Resolve relative image URLs to absolute
  const rawImage = get('image')
  let og_image: string | null = null
  if (rawImage) {
    try {
      og_image = new URL(rawImage, url).href
    } catch {
      og_image = rawImage
    }
  }

  return {
    og_title: get('title'),
    og_description: get('description') ?? getMeta('description'),
    og_image,
    og_site_name: get('site_name'),
    page_title: titleMatch?.[1]?.trim() ?? null,
  }
}

export async function unfurlUrl(url: string): Promise<UnfurlResult> {
  const domain = getDomain(url)

  const [oembed, og] = await Promise.allSettled([
    tryOEmbed(url, domain),
    scrapeOG(url),
  ])

  const oembedData = oembed.status === 'fulfilled' ? oembed.value : null
  const ogData = og.status === 'fulfilled' ? og.value : {}

  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`

  const title =
    (oembedData?.title as string) ??
    (ogData.og_title as string) ??
    (ogData.page_title as string) ??
    domain

  const description =
    (oembedData?.author_name as string
      ? `by ${oembedData?.author_name}`
      : null) ??
    (ogData.og_description as string) ??
    null

  const image_url =
    (oembedData?.thumbnail_url as string) ??
    (ogData.og_image as string) ??
    null

  return {
    title,
    description,
    image_url,
    favicon_url: faviconUrl,
    source_domain: (ogData.og_site_name as string) ?? domain,
    url,
    type: 'link',
    raw_metadata: { ...ogData, ...(oembedData ?? {}) },
  }
}
