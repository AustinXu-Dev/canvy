'use client'

import React, { useState } from 'react'
import { proxyImage } from '@/lib/proxy'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, Link2, Lightbulb, BookOpen, MapPin } from 'lucide-react'

export type ItemType = 'link' | 'idea' | 'book' | 'place'

interface QuickAddModalProps {
  open: boolean
  onClose: () => void
  onAdd: (item: {
    type: ItemType
    title: string
    description?: string
    url?: string
    image_url?: string
    favicon_url?: string
    source_domain?: string
    raw_metadata?: Record<string, unknown>
    position_x: number
    position_y: number
  }) => Promise<void>
  defaultPosition: { x: number; y: number }
}

const TYPES: { type: ItemType; label: string; icon: React.ReactNode }[] = [
  { type: 'link', label: 'Link', icon: <Link2 size={16} /> },
  { type: 'idea', label: 'Idea', icon: <Lightbulb size={16} /> },
  { type: 'book', label: 'Book', icon: <BookOpen size={16} /> },
  { type: 'place', label: 'Place', icon: <MapPin size={16} /> },
]

export default function QuickAddModal({ open, onClose, onAdd, defaultPosition }: QuickAddModalProps) {
  const [activeType, setActiveType] = useState<ItemType>('link')

  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [unfurled, setUnfurled] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleUrlBlur() {
    if (activeType !== 'link' || !url) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/unfurl?url=${encodeURIComponent(url)}`)
      if (!res.ok) throw new Error('Failed to unfurl')
      const data = await res.json()
      setUnfurled(data)
      if (data.title && !title) setTitle(data.title)
      if (data.description && !description) setDescription(data.description)
    } catch {
      setError('Could not load preview. You can still save manually.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() && activeType !== 'link') return
    setLoading(true)
    try {
      await onAdd({
        type: activeType,
        title: title || (unfurled?.title as string) || url,
        description: description || undefined,
        url: activeType === 'link' ? url : undefined,
        image_url: (unfurled?.image_url as string) || undefined,
        favicon_url: (unfurled?.favicon_url as string) || undefined,
        source_domain: (unfurled?.source_domain as string) || undefined,
        raw_metadata: unfurled ?? undefined,
        position_x: defaultPosition.x,
        position_y: defaultPosition.y,
      })
      handleClose()
    } finally {
      setLoading(false)
    }
  }

  function handleClose() {
    setUrl(''); setTitle(''); setDescription('')
    setUnfurled(null); setError(null)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to canvas</DialogTitle>
        </DialogHeader>

        <div className="flex gap-1 mb-2">
          {TYPES.map(({ type, label, icon }) => (
            <button
              key={type}
              onClick={() => { setActiveType(type); setUnfurled(null) }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeType === type
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {activeType === 'link' && (
            <div>
              <Input
                placeholder="Paste a URL..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={handleUrlBlur}
                autoFocus
              />
              {loading && (
                <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                  <Loader2 size={12} className="animate-spin" /> Loading preview...
                </div>
              )}
              {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
              {typeof unfurled?.image_url === 'string' && (
                <div className="mt-2 rounded-lg overflow-hidden h-28 bg-gray-100">
                  <img src={proxyImage(unfurled.image_url)!} alt="" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          )}

          <Input
            placeholder={activeType === 'link' ? 'Title (auto-filled from URL)' : 'Title'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus={activeType !== 'link'}
          />

          <Textarea
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" onClick={handleClose} className="flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || (activeType === 'link' && !url) || (!title && activeType !== 'link')}
              className="flex-1"
            >
              {loading ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Add to canvas
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
