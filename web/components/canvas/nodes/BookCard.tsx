'use client'

import { Handle, Position, NodeProps } from 'reactflow'
import { BookOpen, X } from 'lucide-react'
import { proxyImage } from '@/lib/proxy'

export interface BookCardData {
  title: string
  description?: string | null
  image_url?: string | null
  onDelete?: (id: string) => void
}

export default function BookCard({ id, data, selected }: NodeProps<BookCardData>) {
  return (
    <div
      className={`bg-white rounded-xl shadow-md border w-[240px] transition-shadow ${
        selected ? 'border-emerald-500 shadow-emerald-100 shadow-lg' : 'border-gray-200'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-emerald-400" />
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-emerald-400" />

      <div className="p-3 flex gap-3">
        {data.image_url ? (
          <img src={proxyImage(data.image_url)!} alt="" className="w-14 h-20 object-cover rounded shrink-0" />
        ) : (
          <div className="w-14 h-20 bg-emerald-50 rounded flex items-center justify-center shrink-0">
            <BookOpen size={20} className="text-emerald-400" />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-emerald-600">Book</span>
            <button
              onClick={() => data.onDelete?.(id)}
              className="shrink-0 text-gray-300 hover:text-red-400 transition-colors"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-sm font-semibold text-gray-800 line-clamp-3 leading-snug">
            {data.title}
          </p>
          {data.description && (
            <p className="text-xs text-gray-500 line-clamp-2">{data.description}</p>
          )}
        </div>
      </div>
    </div>
  )
}
