'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { Plus, Layout, Bot } from 'lucide-react'
import AISidebar from '@/components/ai/AISidebar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import MobileItemList from '@/components/canvas/MobileItemList'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

// React Flow must be client-only, no SSR
const CanvasBoard = dynamic(() => import('@/components/canvas/CanvasBoard'), { ssr: false })

interface Board { id: string; name: string }

interface CanvasLayoutProps {
  boards: Board[]
  activeBoardId: string | null
}

export default function CanvasLayout({ boards: initialBoards, activeBoardId }: CanvasLayoutProps) {
  const router = useRouter()
  const [boards, setBoards] = useState<Board[]>(initialBoards)
  const [showNewBoard, setShowNewBoard] = useState(false)
  const [newBoardName, setNewBoardName] = useState('')
  const [creating, setCreating] = useState(false)
  const [showAI, setShowAI] = useState(false)
  const [aiPrompt, setAIPrompt] = useState<string | null>(null)

  async function createBoard(e: React.FormEvent) {
    e.preventDefault()
    if (!newBoardName.trim()) return
    setCreating(true)
    const res = await fetch('/api/boards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newBoardName.trim() }),
    })
    if (res.ok) {
      const board: Board = await res.json()
      setBoards((prev) => [...prev, board])
      setShowNewBoard(false)
      setNewBoardName('')
      router.push(`/canvas/${board.id}`)
    }
    setCreating(false)
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-4 py-2 bg-white border-b border-gray-200 shrink-0">
        <span className="font-bold text-gray-900 text-lg">Canvy</span>

        <div className="flex items-center gap-1 overflow-x-auto flex-1">
          <button
            onClick={() => router.push('/canvas')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeBoardId === null
                ? 'bg-blue-50 text-blue-600'
                : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            <Layout size={14} /> All items
          </button>

          {boards.map((board) => (
            <button
              key={board.id}
              onClick={() => router.push(`/canvas/${board.id}`)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                activeBoardId === board.id
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-gray-500 hover:bg-gray-100'
              }`}
            >
              {board.name}
            </button>
          ))}

          <button
            onClick={() => setShowNewBoard(true)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-sm text-gray-400 hover:bg-gray-100 transition-colors whitespace-nowrap"
          >
            <Plus size={14} /> New board
          </button>
        </div>

        <button
          onClick={() => setShowAI((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            showAI ? 'bg-blue-500 text-white' : 'text-gray-500 hover:bg-gray-100'
          }`}
        >
          <Bot size={14} /> AI
        </button>
      </header>

      {/* Canvas + AI sidebar — hidden on mobile */}
      <div className="flex-1 flex overflow-hidden relative hidden md:flex">
        <div className="flex-1 relative">
          <CanvasBoard
            boardId={activeBoardId}
            onOpenAI={() => setShowAI(true)}
            onAIPrompt={(p) => { setAIPrompt(p); setShowAI(true) }}
          />
        </div>
        {showAI && (
          <AISidebar
            boardId={activeBoardId}
            onClose={() => { setShowAI(false); setAIPrompt(null) }}
            initialPrompt={aiPrompt}
          />
        )}
      </div>

      {/* Mobile: scrollable read-only card list */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 md:hidden">
        <div className="px-4 py-2 border-b border-gray-100 bg-white">
          <p className="text-xs text-gray-400">Read-only on mobile · open on desktop to edit</p>
        </div>
        <MobileItemList boardId={activeBoardId} />
      </div>

      {/* New board dialog */}
      <Dialog open={showNewBoard} onOpenChange={(o) => !o && setShowNewBoard(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New board</DialogTitle>
          </DialogHeader>
          <form onSubmit={createBoard} className="space-y-3">
            <Input
              placeholder="Board name"
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setShowNewBoard(false)} className="flex-1">
                Cancel
              </Button>
              <Button type="submit" disabled={creating || !newBoardName.trim()} className="flex-1">
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
