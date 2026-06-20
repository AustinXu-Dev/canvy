'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Send, Loader2, X, Bot, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ReactMarkdown from 'react-markdown'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface AISidebarProps {
  boardId: string | null
  onClose: () => void
  initialPrompt?: string | null
}

const SUGGESTIONS = [
  'What have I saved recently?',
  'Summarize my saved items',
  'What ideas am I working on?',
]

export default function AISidebar({ boardId, onClose, initialPrompt }: AISidebarProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const messagesUrl = boardId ? `/api/ai/messages?board_id=${boardId}` : '/api/ai/messages'

  // Load persisted history, then auto-send initialPrompt if provided
  useEffect(() => {
    setLoadingHistory(true)
    fetch(messagesUrl)
      .then((r) => r.ok ? r.json() : [])
      .then((data: Message[]) => {
        setMessages(data)
        if (initialPrompt) {
          sendText(initialPrompt, data)
        }
      })
      .catch(() => setMessages([]))
      .finally(() => setLoadingHistory(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messagesUrl, initialPrompt])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function persistMessage(msg: Message) {
    await fetch('/api/ai/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...msg, board_id: boardId }),
    }).catch(() => {})
  }

  const sendText = useCallback(async (text: string, baseMessages?: Message[]) => {
    if (!text || loading) return
    setInput('')
    setError(null)

    const base = baseMessages ?? messages
    const userMsg: Message = { role: 'user', content: text }
    const newMessages = [...base, userMsg]
    setMessages(newMessages)
    await persistMessage(userMsg)
    await persistMessage(userMsg)

    setLoading(true)
    abortRef.current = new AbortController()

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, board_id: boardId }),
        signal: abortRef.current.signal,
      })

      if (!res.ok) {
        const { error: msg } = await res.json().catch(() => ({ error: 'Request failed' }))
        throw new Error(msg ?? 'Request failed')
      }
      if (!res.body) throw new Error('No response body')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let assistantText = ''

      setMessages((prev) => [...prev, { role: 'assistant', content: '' }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        assistantText += decoder.decode(value, { stream: true })
        setMessages((prev) => [
          ...prev.slice(0, -1),
          { role: 'assistant', content: assistantText },
        ])
      }

      // Persist completed assistant message
      if (assistantText) {
        await persistMessage({ role: 'assistant', content: assistantText })
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return
      const msg = err instanceof Error ? err.message : 'Something went wrong'
      setError(msg)
      // Remove the optimistic empty assistant bubble if it exists
      setMessages((prev) =>
        prev[prev.length - 1]?.content === '' ? prev.slice(0, -1) : prev
      )
    } finally {
      setLoading(false)
      abortRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, messages, boardId])

  const send = useCallback(() => sendText(input.trim()), [sendText, input])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  async function clearHistory() {
    await fetch(messagesUrl, { method: 'DELETE' })
    setMessages([])
  }

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200 w-80 shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-2">
          <Bot size={16} className="text-blue-500" />
          <span className="text-sm font-semibold text-gray-800">AI Assistant</span>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              onClick={clearHistory}
              className="text-gray-300 hover:text-gray-500 transition-colors p-1"
              title="Clear history"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-1">
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {loadingHistory ? (
          <div className="flex justify-center pt-8">
            <Loader2 size={20} className="animate-spin text-gray-300" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-sm text-gray-400 pt-8 space-y-3">
            <Bot size={32} className="mx-auto text-gray-300" />
            <p>Ask anything about your saved items.</p>
            <div className="space-y-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="block w-full text-left text-xs bg-gray-50 hover:bg-gray-100 rounded-lg px-3 py-2 text-gray-600 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-blue-500 text-white rounded-br-sm'
                    : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                }`}
              >
                {msg.role === 'user' ? (
                  <span className="whitespace-pre-wrap">{msg.content}</span>
                ) : msg.content ? (
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="mb-1.5 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="list-disc pl-4 mb-1.5 space-y-0.5">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal pl-4 mb-1.5 space-y-0.5">{children}</ol>,
                      li: ({ children }) => <li>{children}</li>,
                      strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                      em: ({ children }) => <em className="italic">{children}</em>,
                      code: ({ children }) => <code className="bg-gray-200 rounded px-1 py-0.5 text-xs font-mono">{children}</code>,
                      pre: ({ children }) => <pre className="bg-gray-200 rounded p-2 text-xs font-mono overflow-x-auto mb-1.5 whitespace-pre-wrap">{children}</pre>,
                      a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="underline hover:opacity-75">{children}</a>,
                      h1: ({ children }) => <h1 className="font-bold text-base mb-1">{children}</h1>,
                      h2: ({ children }) => <h2 className="font-bold mb-1">{children}</h2>,
                      h3: ({ children }) => <h3 className="font-semibold mb-1">{children}</h3>,
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                ) : (
                  <Loader2 size={14} className="animate-spin" />
                )}
              </div>
            </div>
          ))
        )}

        {error && (
          <div className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-3 pb-3 pt-2 border-t border-gray-100 shrink-0">
        <div className="flex gap-2 items-end">
          <textarea
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your saves... (Enter to send)"
            rows={1}
            className="flex-1 resize-none text-sm rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 outline-none focus:border-blue-300 focus:bg-white placeholder-gray-400 overflow-y-auto transition-colors"
            style={{ minHeight: '36px', maxHeight: '160px' }}
          />
          <Button
            onClick={send}
            disabled={!input.trim() || loading}
            size="sm"
            className="shrink-0 h-9 w-9 p-0"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          </Button>
        </div>
      </div>
    </div>
  )
}
