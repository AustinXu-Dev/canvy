'use client'

import { useState, useRef, useEffect } from 'react'
import { Search, X } from 'lucide-react'

interface SearchResult {
  id: string
  type: string
  title: string | null
  description: string | null
  source_domain: string | null
}

interface SearchBarProps {
  onSelect: (id: string) => void
}

export default function SearchBar({ onSelect }: SearchBarProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const ref = useRef<HTMLDivElement>(null)

  // Keyboard shortcut Cmd+K
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen(true)
        setTimeout(() => inputRef.current?.focus(), 50)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Search debounce
  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    const t = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/items/search?q=${encodeURIComponent(query)}`)
        if (res.ok) setResults(await res.json())
      } finally {
        setLoading(false)
      }
    }, 250)
    return () => clearTimeout(t)
  }, [query])

  if (!open) {
    return (
      <button
        onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 50) }}
        className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-400 hover:border-gray-300 hover:text-gray-600 transition-colors shadow-sm"
        title="Search (⌘K)"
      >
        <Search size={14} />
        <span>Search items…</span>
        <kbd className="ml-1 text-xs bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded font-mono">⌘K</kbd>
      </button>
    )
  }

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center bg-white border border-blue-300 rounded-lg shadow-lg px-3 py-1.5 w-72">
        <Search size={14} className="text-gray-400 mr-2 shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search items…"
          className="flex-1 text-sm outline-none text-gray-800 placeholder-gray-400 bg-transparent"
        />
        {query && (
          <button onClick={() => setQuery('')} className="text-gray-300 hover:text-gray-500">
            <X size={14} />
          </button>
        )}
      </div>

      {(results.length > 0 || loading) && (
        <div className="absolute top-full mt-1 left-0 w-full bg-white border border-gray-200 rounded-xl shadow-xl py-1 max-h-64 overflow-y-auto z-50">
          {loading && <p className="px-3 py-2 text-xs text-gray-400">Searching…</p>}
          {results.map((item) => (
            <button
              key={item.id}
              className="w-full text-left px-3 py-2 hover:bg-gray-50 transition-colors"
              onClick={() => { onSelect(item.id); setOpen(false); setQuery('') }}
            >
              <p className="text-sm font-medium text-gray-800 truncate">{item.title ?? '(untitled)'}</p>
              {item.source_domain && (
                <p className="text-xs text-gray-400 truncate">{item.source_domain}</p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
