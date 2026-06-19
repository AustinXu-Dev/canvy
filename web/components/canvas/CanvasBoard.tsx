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
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
} from 'reactflow'
import 'reactflow/dist/style.css'

import LinkCard from './nodes/LinkCard'
import IdeaCard from './nodes/IdeaCard'
import BookCard from './nodes/BookCard'
import PlaceCard from './nodes/PlaceCard'
import LabeledEdge from './edges/LabeledEdge'
import QuickAddModal, { type ItemType } from '@/components/capture/QuickAddModal'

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

export default function CanvasBoard({ boardId }: CanvasBoardProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [showAdd, setShowAdd] = useState(false)
  const [addPosition, setAddPosition] = useState({ x: 200, y: 200 })
  const handleDeleteRef = useRef<(id: string) => void>(() => {})

  const handleDelete = useCallback(async (id: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== id))
    await fetch(`/api/items/${id}`, { method: 'DELETE' })
  }, [setNodes])

  // Keep ref in sync so Realtime callback always has current version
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

  // Realtime — live-add items inserted from extension or other tabs
  useEffect(() => {
    const supabase = createClient()
    let channel: ReturnType<typeof supabase.channel> | null = null

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      const filterStr = boardId
        ? `board_id=eq.${boardId}`
        : `user_id=eq.${user.id}`

      channel = supabase
        .channel(`items:${boardId ?? 'all'}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'items', filter: filterStr },
          (payload) => {
            const item = payload.new as DbItem
            setNodes((nds) => {
              if (nds.some((n) => n.id === item.id)) return nds
              return [...nds, dbItemToNode(item, handleDeleteRef.current)]
            })
          }
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'items', filter: `user_id=eq.${user.id}` },
          (payload) => {
            setNodes((nds) => nds.filter((n) => n.id !== payload.old.id))
          }
        )
        .subscribe()
    })

    return () => { channel?.unsubscribe() }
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

    // Generate embedding async (best-effort)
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
    <div className="w-full h-full" onDoubleClick={onDoubleClick}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodesDelete={onNodesDelete}
        onEdgesDelete={onEdgesDelete}
        onNodeDragStop={onNodeDragStop}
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

      <QuickAddModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onAdd={handleAdd}
        defaultPosition={addPosition}
      />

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
    </div>
  )
}
