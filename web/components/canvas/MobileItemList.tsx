'use client'

import { useEffect, useState } from 'react'
import { proxyImage } from '@/lib/proxy'
import { ExternalLink, Lightbulb, BookOpen, MapPin, Link } from 'lucide-react'

interface Item {
  id: string
  type: string
  title: string | null
  description: string | null
  url: string | null
  image_url: string | null
  favicon_url: string | null
  source_domain: string | null
}

const typeIcon: Record<string, React.ReactNode> = {
  link: <Link size={14} className="text-blue-400" />,
  idea: <Lightbulb size={14} className="text-yellow-500" />,
  note: <Lightbulb size={14} className="text-yellow-500" />,
  book: <BookOpen size={14} className="text-green-500" />,
  place: <MapPin size={14} className="text-red-400" />,
}

interface MobileItemListProps {
  boardId: string | null
}

export default function MobileItemList({ boardId }: MobileItemListProps) {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const url = boardId ? `/api/items?board_id=${boardId}` : '/api/items'
    fetch(url)
      .then((r) => r.ok ? r.json() : [])
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [boardId])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2 text-gray-400 p-8 text-center">
        <Link size={32} className="text-gray-200" />
        <p className="text-sm">No items saved yet.</p>
        <p className="text-xs">Open Canvy on desktop to add items.</p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
      {items.map((item) => (
        <div key={item.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          {item.image_url && (
            <div className="h-32 overflow-hidden bg-gray-100">
              <img
                src={proxyImage(item.image_url)!}
                alt=""
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              {typeIcon[item.type] ?? typeIcon.link}
              <span className="capitalize">{item.type}</span>
              {item.source_domain && <span>· {item.source_domain}</span>}
            </div>
            <p className="text-sm font-semibold text-gray-800 leading-snug">
              {item.title ?? item.url ?? 'Untitled'}
            </p>
            {item.description && (
              <p className="text-xs text-gray-500 line-clamp-2">{item.description}</p>
            )}
            {item.url && (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-blue-500 hover:underline mt-1"
              >
                Open link <ExternalLink size={10} />
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
