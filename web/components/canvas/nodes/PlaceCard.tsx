'use client'

import { Handle, Position, NodeProps } from 'reactflow'
import { MapPin, X } from 'lucide-react'
import { proxyImage } from '@/lib/proxy'

export interface PlaceCardData {
  title: string
  description?: string | null
  image_url?: string | null
  url?: string | null
  onDelete?: (id: string) => void
}

export default function PlaceCard({ id, data, selected }: NodeProps<PlaceCardData>) {
  return (
    <div
      className={`bg-white rounded-xl shadow-md border w-[260px] overflow-hidden transition-shadow ${
        selected ? 'border-rose-400 shadow-rose-100 shadow-lg' : 'border-gray-200'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-rose-400" />
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-rose-400" />

      {data.image_url && (
        <div className="h-28 overflow-hidden bg-gray-100">
          <img src={proxyImage(data.image_url)!} alt="" className="w-full h-full object-cover" />
        </div>
      )}

      <div className="p-3 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MapPin size={14} className="text-rose-500 shrink-0" />
            <span className="text-xs font-medium text-rose-600">Place</span>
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
          <p className="text-xs text-gray-500 line-clamp-2">{data.description}</p>
        )}
      </div>
    </div>
  )
}
