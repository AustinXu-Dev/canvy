'use client'

import { Handle, Position, NodeProps } from 'reactflow'
import { X } from 'lucide-react'
import { proxyImage } from '@/lib/proxy'

export interface LinkCardData {
  title: string | null
  description: string | null
  image_url: string | null
  favicon_url: string | null
  source_domain: string | null
  url: string
  onDelete?: (id: string) => void
}

export default function LinkCard({ id, data, selected }: NodeProps<LinkCardData>) {
  return (
    <div
      className={`bg-white rounded-xl shadow-md border w-[280px] overflow-hidden transition-shadow ${
        selected ? 'border-blue-500 shadow-blue-100 shadow-lg' : 'border-gray-200'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-blue-400" />
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-blue-400" />

      {data.image_url && (
        <div className="h-36 overflow-hidden bg-gray-100">
          <img src={proxyImage(data.image_url)!} alt="" className="w-full h-full object-cover" />
        </div>
      )}

      <div className="p-3 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {data.favicon_url && (
              <img src={data.favicon_url} alt="" className="w-4 h-4 shrink-0" />
            )}
            <span className="text-xs text-gray-400 truncate">{data.source_domain}</span>
          </div>
          <button
            onClick={() => data.onDelete?.(id)}
            className="shrink-0 text-gray-300 hover:text-red-400 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <p className="text-sm font-semibold text-gray-800 line-clamp-2 leading-snug">
          {data.title ?? data.url}
        </p>

        {data.description && (
          <p className="text-xs text-gray-500 line-clamp-2">{data.description}</p>
        )}

        <a
          href={data.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-500 hover:underline truncate block"
          onClick={(e) => e.stopPropagation()}
        >
          {data.url}
        </a>
      </div>
    </div>
  )
}
