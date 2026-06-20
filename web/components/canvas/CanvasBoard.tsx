'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
  type NodeMouseHandler,
} from 'reactflow'
import 'reactflow/dist/style.css'

import LinkCard from './nodes/LinkCard'
import IdeaCard from './nodes/IdeaCard'
import BookCard from './nodes/BookCard'
import PlaceCard from './nodes/PlaceCard'
import LabeledEdge from './edges/LabeledEdge'
import QuickAddModal, { type ItemType } from '@/components/capture/QuickAddModal'
import NodeContextMenu from './NodeContextMenu'
import SearchBar from './SearchBar'
import SuggestConnectionsModal from './SuggestConnectionsModal'
import { Download, Sparkles } from 'lucide-react'

const nodeTypes: NodeTypes = {
  link: LinkCard,
  idea: IdeaCard,
  book: BookCard,
  place: PlaceCard,
  note: IdeaCard,
}

const edgeTypes: EdgeTypes = {
  default: LabeledEdge,
}

interface DbItem {
  id: string
  type: string
  title: string | null
  description: string | null
  url: string | null
  image_url: string | null
  favicon_url: string | null
  source_domain: string | null
  raw_metadata: Record<string, unknown> | null
  position_x: number
  position_y: number
}

interface DbEdge {
  id: string
  source_id: string
  target_id: string
  label: string | null
}

interface CanvasBoardProps {
  boardId: string | null
  onAIPrompt?: (prompt: string) => void
  onOpenAI?: () => void
}

interface ContextMenu {
  x: number
  y: number
  nodeId: string
  nodeType: string
  nodeTitle: string
}

function dbItemToNode(item: DbItem, onDelete: (id: string) => void): Node {
  return {
    id: item.id,
    type: item.type,
    position: { x: item.position_x, y: item.position_y },
    data: {
      title: item.title,
      description: item.description,
      url: item.url,
      image_url: item.image_url,
      favicon_url: item.favicon_url,
      source_domain: item.source_domain,
      raw_metadata: item.raw_metadata,
      onDelete,
    },
  }
}

function CanvasBoardInner({ boardId, onAIPrompt, onOpenAI }: CanvasBoardProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [showAdd, setShowAdd] = useState(false)
  const [addPosition, setAddPosition] = useState({ x: 200, y: 200 })
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null)
  const [exporting, setExporting] = useState(false)
  const [showSuggest, setShowSuggest] = useState(false)
  const handleDeleteRef = useRef<(id: string) => void>(() => {})
  const { setCenter } = useReactFlow()

  const handleDelete = useCallback(async (id: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== id))
    await fetch(`/api/items/${id}`, { method: 'DELETE' })
  }, [setNodes])

  useEffect(() => { handleDeleteRef.current = handleDelete }, [handleDelete])

  const handleEdgeDelete = useCallback(async (id: string) => {
    setEdges((eds) => eds.filter((e) => e.id !== id))
    await fetch('/api/edges', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
  }, [setEdges])

  useEffect(() => {
    async function load() {
      const url = boardId ? `/api/items?board_id=${boardId}` : '/api/items'
      const edgeUrl = boardId ? `/api/edges?board_id=${boardId}` : '/api/edges'
      const [itemsRes, edgesRes] = await Promise.all([fetch(url), fetch(edgeUrl)])
      const items: DbItem[] = itemsRes.ok ? await itemsRes.json() : []
      const dbEdges: DbEdge[] = edgesRes.ok ? await edgesRes.json() : []

      setNodes(items.map((item) => dbItemToNode(item, handleDelete)))
      setEdges(
        dbEdges.map((e) => ({
          id: e.id,
          source: e.source_id,
          target: e.target_id,
          type: 'default',
          data: { label: e.label, onDelete: handleEdgeDelete },
        }))
      )
    }
    load()
  }, [boardId, handleDelete, handleEdgeDelete, setNodes, setEdges])

  // Realtime
  useEffect(() => {
    const supabase = createClient()
    let channel: ReturnType<typeof supabase.channel> | null = null
    let cancelled = false

    async function subscribe() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || cancelled) return

      const insertFilter = boardId ? `board_id=eq.${boardId}` : `user_id=eq.${user.id}`
      const deleteFilter = `user_id=eq.${user.id}`

      channel = supabase.channel(`items:${boardId ?? 'all'}`)
      channel
        .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'items', filter: insertFilter },
          (payload) => {
            const item = payload.new as DbItem
            setNodes((nds) => {
              if (nds.some((n) => n.id === item.id)) return nds
              return [...nds, dbItemToNode(item, handleDeleteRef.current)]
            })
          }
        )
        .on('postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'items', filter: deleteFilter },
          (payload) => {
            setNodes((nds) => nds.filter((n) => n.id !== payload.old.id))
          }
        )
        .subscribe()
    }

    subscribe()
    return () => { cancelled = true; channel?.unsubscribe() }
  }, [boardId, setNodes])

  const onConnect = useCallback(
    async (connection: Connection) => {
      const tempId = `temp-${Date.now()}`
      setEdges((eds) =>
        addEdge({ ...connection, id: tempId, type: 'default', data: { onDelete: handleEdgeDelete } }, eds)
      )
      const res = await fetch('/api/edges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ board_id: boardId, source_id: connection.source, target_id: connection.target }),
      })
      if (res.ok) {
        const saved: DbEdge = await res.json()
        setEdges((eds) =>
          eds.map((e) =>
            e.id === tempId
              ? { ...e, id: saved.id, data: { label: saved.label, onDelete: handleEdgeDelete } }
              : e
          )
        )
      }
    },
    [boardId, handleEdgeDelete, setEdges]
  )

  const onNodesDelete = useCallback(async (deleted: Node[]) => {
    await Promise.all(deleted.map((node) => fetch(`/api/items/${node.id}`, { method: 'DELETE' })))
  }, [])

  const onEdgesDelete = useCallback(async (deleted: Edge[]) => {
    await Promise.all(
      deleted.map((edge) =>
        fetch('/api/edges', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: edge.id }),
        })
      )
    )
  }, [])

  const onNodeDragStop = useCallback(async (_: unknown, node: Node) => {
    await fetch(`/api/items/${node.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ position_x: node.position.x, position_y: node.position.y }),
    })
  }, [])

  const onDoubleClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.closest('.react-flow__node')) return
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setAddPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    setShowAdd(true)
  }, [])

  const onNodeContextMenu: NodeMouseHandler = useCallback((e, node) => {
    e.preventDefault()
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      nodeId: node.id,
      nodeType: node.type ?? 'link',
      nodeTitle: (node.data as { title?: string }).title ?? '',
    })
  }, [])

  async function handleSuggestAccept(sourceId: string, targetId: string) {
    const tempId = `temp-${Date.now()}`
    setEdges((eds) =>
      addEdge({ source: sourceId, target: targetId, id: tempId, type: 'default', data: { onDelete: handleEdgeDelete } }, eds)
    )
    const res = await fetch('/api/edges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ board_id: boardId, source_id: sourceId, target_id: targetId }),
    })
    if (res.ok) {
      const saved = await res.json()
      setEdges((eds) =>
        eds.map((e) => e.id === tempId ? { ...e, id: saved.id, data: { label: saved.label, onDelete: handleEdgeDelete } } : e)
      )
    }
  }

  function handleSummarize(id: string, title: string) {
    onOpenAI?.()
    onAIPrompt?.(`Summarize this item for me: "${title}" (item id: ${id})`)
  }

  function handleExpand(id: string, title: string) {
    onOpenAI?.()
    onAIPrompt?.(`Help me develop and expand on this idea: "${title}"`)
  }

  async function handleExport() {
    setExporting(true)
    try {
      const { toPng } = await import('html-to-image')
      const el = document.querySelector('.react-flow__viewport') as HTMLElement
      if (!el) return
      const dataUrl = await toPng(el, { backgroundColor: '#f9fafb', pixelRatio: 2 })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `canvy-board-${Date.now()}.png`
      a.click()
    } finally {
      setExporting(false)
    }
  }

  function handleSearchSelect(id: string) {
    const node = nodes.find((n) => n.id === id)
    if (node) {
      setCenter(node.position.x + 140, node.position.y + 80, { zoom: 1.2, duration: 600 })
      // Briefly highlight the node
      setNodes((nds) =>
        nds.map((n) => n.id === id ? { ...n, selected: true } : { ...n, selected: false })
      )
    }
  }

  async function handleAdd(item: {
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
  }) {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...item, board_id: boardId }),
    })
    if (!res.ok) return
    const newItem: DbItem = await res.json()
    setNodes((nds) => [...nds, dbItemToNode(newItem, handleDelete)])

    const embedText = [item.title, item.description, item.url].filter(Boolean).join(' ')
    if (embedText) {
      fetch('/api/ai/embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: newItem.id, text: embedText }),
      }).catch(() => {})
    }
  }

  return (
    <div className="w-full h-full relative" onDoubleClick={onDoubleClick}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodesDelete={onNodesDelete}
        onEdgesDelete={onEdgesDelete}
        onNodeDragStop={onNodeDragStop}
        onNodeContextMenu={onNodeContextMenu}
        onPaneClick={() => setContextMenu(null)}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        deleteKeyCode="Backspace"
        multiSelectionKeyCode="Shift"
      >
        <Background gap={20} color="#e5e7eb" />
        <Controls />
        <MiniMap />
      </ReactFlow>

      {/* Toolbar overlay */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
        <SearchBar onSelect={handleSearchSelect} />
        <button
          onClick={() => setShowSuggest(true)}
          className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:border-purple-300 hover:text-purple-600 shadow-sm transition-colors"
          title="AI connection suggestions"
        >
          <Sparkles size={14} />
          Suggest
        </button>
      </div>

      {/* Export button */}
      <button
        onClick={handleExport}
        disabled={exporting}
        className="absolute top-4 right-4 z-10 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:border-gray-300 hover:bg-gray-50 flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
        title="Export board as PNG"
      >
        <Download size={14} />
        {exporting ? 'Exporting…' : 'Export'}
      </button>

      {/* Add button */}
      <button
        onClick={() => {
          setAddPosition({ x: 200 + Math.random() * 300, y: 200 + Math.random() * 200 })
          setShowAdd(true)
        }}
        className="absolute bottom-6 right-6 bg-blue-500 hover:bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center shadow-lg text-2xl font-light transition-colors z-10"
        title="Add item"
      >
        +
      </button>

      <QuickAddModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onAdd={handleAdd}
        defaultPosition={addPosition}
      />

      {showSuggest && (
        <SuggestConnectionsModal
          boardId={boardId}
          onAccept={handleSuggestAccept}
          onClose={() => setShowSuggest(false)}
        />
      )}

      {contextMenu && (
        <NodeContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          nodeId={contextMenu.nodeId}
          nodeType={contextMenu.nodeType}
          nodeTitle={contextMenu.nodeTitle}
          onClose={() => setContextMenu(null)}
          onDelete={handleDelete}
          onSummarize={handleSummarize}
          onExpand={handleExpand}
        />
      )}
    </div>
  )
}

export default function CanvasBoard(props: CanvasBoardProps) {
  return (
    <ReactFlowProvider>
      <CanvasBoardInner {...props} />
    </ReactFlowProvider>
  )
}
