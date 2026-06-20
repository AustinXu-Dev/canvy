'use client'

import { useState } from 'react'
import { Sparkles, Loader2, X, Check, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Suggestion {
  source_id: string
  source_title: string | null
  target_id: string
  target_title: string | null
  reason: string
}

interface SuggestConnectionsModalProps {
  boardId: string | null
  onAccept: (sourceId: string, targetId: string) => void
  onClose: () => void
}

export default function SuggestConnectionsModal({ boardId, onAccept, onClose }: SuggestConnectionsModalProps) {
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null)
  const [accepted, setAccepted] = useState<Set<number>>(new Set())
  const [dismissed, setDismissed] = useState<Set<number>>(new Set())

  async function fetchSuggestions() {
    setLoading(true)
    try {
      const res = await fetch('/api/ai/suggest-connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ board_id: boardId }),
      })
      const data = await res.json()
      setSuggestions(data.suggestions ?? [])
    } finally {
      setLoading(false)
    }
  }

  function handleAccept(i: number, s: Suggestion) {
    onAccept(s.source_id, s.target_id)
    setAccepted((prev) => new Set(prev).add(i))
  }

  function handleDismiss(i: number) {
    setDismissed((prev) => new Set(prev).add(i))
  }

  const visible = suggestions?.filter((_, i) => !dismissed.has(i)) ?? []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-purple-500" />
            <span className="font-semibold text-gray-900">AI Connection Suggestions</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 min-h-[180px] flex flex-col gap-4">
          {!suggestions && !loading && (
            <div className="flex flex-col items-center justify-center flex-1 gap-3 py-4 text-center">
              <Sparkles size={32} className="text-purple-300" />
              <p className="text-sm text-gray-500">AI will scan your items and suggest meaningful connections.</p>
              <Button onClick={fetchSuggestions} className="mt-1">
                Analyse my canvas
              </Button>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center flex-1 gap-3 py-6">
              <Loader2 size={24} className="animate-spin text-purple-400" />
              <p className="text-sm text-gray-400">Analysing your items…</p>
            </div>
          )}

          {suggestions && !loading && visible.length === 0 && (
            <div className="flex flex-col items-center justify-center flex-1 gap-2 py-6 text-center">
              <Check size={28} className="text-green-400" />
              <p className="text-sm text-gray-500">
                {accepted.size > 0
                  ? `${accepted.size} connection${accepted.size > 1 ? 's' : ''} added!`
                  : 'No new connections to suggest right now.'}
              </p>
            </div>
          )}

          {visible.map((s) => {
            const realIdx = suggestions!.indexOf(s)
            const isAccepted = accepted.has(realIdx)
            return (
              <div key={realIdx} className={`rounded-xl border p-3.5 transition-colors ${isAccepted ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}>
                <div className="flex items-center gap-2 text-sm font-medium text-gray-800 mb-1.5">
                  <span className="truncate max-w-[140px]">{s.source_title ?? 'Untitled'}</span>
                  <ChevronRight size={14} className="text-gray-400 shrink-0" />
                  <span className="truncate max-w-[140px]">{s.target_title ?? 'Untitled'}</span>
                </div>
                <p className="text-xs text-gray-500 mb-3">{s.reason}</p>
                {isAccepted ? (
                  <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                    <Check size={12} /> Connected
                  </span>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAccept(realIdx, s)}
                      className="flex-1 text-xs font-medium bg-blue-500 hover:bg-blue-600 text-white rounded-lg py-1.5 transition-colors"
                    >
                      Connect
                    </button>
                    <button
                      onClick={() => handleDismiss(realIdx)}
                      className="flex-1 text-xs font-medium bg-white hover:bg-gray-100 text-gray-500 border border-gray-200 rounded-lg py-1.5 transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
