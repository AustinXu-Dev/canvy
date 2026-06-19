import { Mistral } from '@mistralai/mistralai'

export const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY! })

export async function embedText(text: string): Promise<number[]> {
  const res = await mistral.embeddings.create({
    model: 'mistral-embed',
    inputs: [text],
  })
  return res.data[0].embedding ?? []
}

export function buildItemContext(items: { title: string | null; description: string | null; url: string | null; type: string }[]): string {
  if (!items.length) return ''
  return items
    .map((item, i) =>
      `[${i + 1}] (${item.type}) ${item.title ?? 'Untitled'}${item.description ? ' — ' + item.description : ''}${item.url ? ' (' + item.url + ')' : ''}`
    )
    .join('\n')
}
