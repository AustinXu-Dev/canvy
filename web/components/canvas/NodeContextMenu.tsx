'use client'

import { useEffect, useRef } from 'react'
import { Sparkles, Lightbulb, Trash2 } from 'lucide-react'

interface NodeContextMenuProps {
  x: number
  y: number
  nodeId: string
  nodeType: string
  nodeTitle: string
  onClose: () => void
  onDelete: (id: string) => void
  onSummarize: (id: string, title: string) => void
  onExpand: (id: string, title: string) => void
}

export default function NodeContextMenu({
  x, y, nodeId, nodeType, nodeTitle,
  onClose, onDelete, onSummarize, onExpand,
}: NodeContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose])

  const isIdea = nodeType === 'idea' || nodeType === 'note'

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 min-w-[180px] text-sm"
      style={{ left: x, top: y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <button
        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-gray-700 hover:bg-gray-50 transition-colors"
        onClick={() => { onSummarize(nodeId, nodeTitle); onClose() }}
      >
        <Sparkles size={14} className="text-purple-500" />
        Summarize with AI
      </button>

      {isIdea && (
        <button
          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-gray-700 hover:bg-gray-50 transition-colors"
          onClick={() => { onExpand(nodeId, nodeTitle); onClose() }}
        >
          <Lightbulb size={14} className="text-yellow-500" />
          Expand this idea
        </button>
      )}

      <div className="my-1 border-t border-gray-100" />

      <button
        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-red-500 hover:bg-red-50 transition-colors"
        onClick={() => { onDelete(nodeId); onClose() }}
      >
        <Trash2 size={14} />
        Delete
      </button>
    </div>
  )
}
