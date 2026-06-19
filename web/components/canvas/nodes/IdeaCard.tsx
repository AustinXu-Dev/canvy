'use client'

import { Handle, Position, NodeProps } from 'reactflow'
import { Lightbulb, X } from 'lucide-react'

export interface IdeaCardData {
  title: string
  description?: string | null
  onDelete?: (id: string) => void
}

export default function IdeaCard({ id, data, selected }: NodeProps<IdeaCardData>) {
  return (
    <div
      className={`bg-yellow-50 rounded-xl shadow-md border w-[240px] transition-shadow ${
        selected ? 'border-yellow-400 shadow-yellow-100 shadow-lg' : 'border-yellow-200'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-yellow-400" />
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-yellow-400" />

      <div className="p-3 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Lightbulb size={14} className="text-yellow-500 shrink-0" />
            <span className="text-xs font-medium text-yellow-600">Idea</span>
          </div>
          <button
            onClick={() => data.onDelete?.(id)}
            className="shrink-0 text-gray-300 hover:text-red-400 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <p className="text-sm font-semibold text-gray-800 leading-snug">{data.title}</p>

        {data.description && (
          <p className="text-xs text-gray-500">{data.description}</p>
        )}
      </div>
    </div>
  )
}
