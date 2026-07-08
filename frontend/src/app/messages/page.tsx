'use client'
import { useEffect, useState, useRef, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Send, MessageSquare, ArrowLeft } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn, getUser } from '@/lib/api'

const BASE_WS = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/^http/, 'ws')

interface Conversation {
  other_user_id: number
  other_user_name: string
  listing_id: number
  listing_title: string
  last_message: string
  last_message_at: string
  unread_count: number
  is_mine: boolean
}

interface Message {
  id: number
  body: string
  sender_id: number
  sender_name: string
  receiver_id: number
  listing_id: number
  read: boolean
  created_at: string
}

function MessagesInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [myId, setMyId] = useState<number | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selected, setSelected] = useState<Conversation | null>(null)
  const [thread, setThread] = useState<Message[]>([])
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [threadLoading, setThreadLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)

  // WebSocket connection
  useEffect(() => {
    const user = getUser()
    if (!user) return
    let ws: WebSocket | null = null

    const connect = async () => {
      try {
        const tokenRes = await api.get('/auth/ws-token')
        if (!tokenRes.ok) return
        const { ws_token } = await tokenRes.json()
        ws = new WebSocket(`${BASE_WS}/ws/${user.id}?token=${ws_token}`)
        ws.onmessage = (e) => {
          try {
            const msg: Message = JSON.parse(e.data)
            setThread((prev) => {
              // Only append if this message belongs to the open conversation
              const isOpen = prev.length > 0
                ? prev[0].listing_id === msg.listing_id
                : false
              return isOpen || prev.length === 0 ? [...prev, msg] : prev
            })
            setConversations((prev) => {
              const key = (c: Conversation) =>
                c.other_user_id === msg.sender_id && c.listing_id === msg.listing_id
              const exists = prev.find(key)
              if (exists) {
                return prev.map((c) =>
                  key(c)
                    ? { ...c, last_message: msg.body, last_message_at: msg.created_at, unread_count: c.unread_count + 1 }
                    : c
                )
              }
              return prev
            })
          } catch { /* ignore parse errors */ }
        }
        wsRef.current = ws
      } catch { /* ignore connection errors */ }
    }

    connect()
    return () => { ws?.close(); wsRef.current = null }
  }, [])

  // Load initial state
  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return }
    const user = getUser()
    Promise.all([
      Promise.resolve(user),
      api.get('/messages/conversations').then((r) => r.json()),
    ]).then(([me, convos]) => {
      setMyId(me?.id ?? null)
      const list = Array.isArray(convos) ? convos : []
      setConversations(list)
      // Auto-open conversation from query params (e.g. from listing detail)
      const toUser = searchParams.get('to')
      const toListing = searchParams.get('listing')
      if (toUser && toListing) {
        const found = list.find(
          (c: Conversation) => String(c.other_user_id) === toUser && String(c.listing_id) === toListing
        )
        if (found) openConversation(found)
        else {
          // New conversation — create a placeholder
          const placeholder: Conversation = {
            other_user_id: Number(toUser),
            other_user_name: searchParams.get('name') ?? 'User',
            listing_id: Number(toListing),
            listing_title: searchParams.get('listingTitle') ?? 'Listing',
            last_message: '',
            last_message_at: '',
            unread_count: 0,
            is_mine: false,
          }
          setSelected(placeholder)
          setThread([])
        }
      }
    }).catch(() => router.push('/login'))
    .finally(() => setLoading(false))
  }, [router, searchParams])

  const openConversation = useCallback(async (conv: Conversation) => {
    setSelected(conv)
    setThreadLoading(true)
    try {
      const res = await api.get(`/messages/thread/${conv.other_user_id}/${conv.listing_id}`)
      const msgs = await res.json()
      setThread(Array.isArray(msgs) ? msgs : [])
      // Mark as read in local state
      setConversations((prev) => prev.map((c) =>
        c.other_user_id === conv.other_user_id && c.listing_id === conv.listing_id
          ? { ...c, unread_count: 0 } : c
      ))
    } catch { setThread([]) }
    finally { setThreadLoading(false) }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [thread])

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reply.trim() || !selected || !myId) return
    setSending(true)
    try {
      const res = await api.post('/messages/', {
        receiver_id: selected.other_user_id,
        listing_id: selected.listing_id,
        body: reply.trim(),
      })
      if (!res.ok) return
      const msg = await res.json()
      setThread((prev) => [...prev, msg])
      setReply('')
      // Update conversations list
      setConversations((prev) => {
        const exists = prev.find(
          (c) => c.other_user_id === selected.other_user_id && c.listing_id === selected.listing_id
        )
        if (exists) {
          return prev.map((c) =>
            c.other_user_id === selected.other_user_id && c.listing_id === selected.listing_id
              ? { ...c, last_message: reply.trim(), last_message_at: new Date().toISOString(), is_mine: true }
              : c
          )
        }
        return [{ ...selected, last_message: reply.trim(), last_message_at: new Date().toISOString(), is_mine: true, unread_count: 0 }, ...prev]
      })
    } finally { setSending(false) }
  }

  const fmt = (iso: string) => {
    if (!iso) return ''
    const d = new Date(iso)
    const now = new Date()
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />
      <div className="max-w-5xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-6">Messages</h1>

        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden flex" style={{ height: '70vh' }}>

          {/* Conversation list */}
          <div className={`w-80 flex-shrink-0 border-r border-gray-100 flex flex-col ${selected ? 'hidden md:flex' : 'flex'}`}>
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Conversations</p>
            </div>
            {loading ? (
              <div className="flex-1 p-4 space-y-3">
                {[1,2,3].map((i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <MessageSquare size={32} className="text-gray-200 mb-3" />
                <p className="text-sm text-gray-400">No messages yet</p>
                <Link href="/browse" className="text-xs text-blue-600 mt-2 hover:underline">Browse listings →</Link>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
                {conversations.map((conv) => {
                  const isActive = selected?.other_user_id === conv.other_user_id && selected?.listing_id === conv.listing_id
                  return (
                    <button
                      key={`${conv.other_user_id}-${conv.listing_id}`}
                      onClick={() => openConversation(conv)}
                      className={`w-full text-left px-4 py-3.5 transition-colors hover:bg-gray-50 ${isActive ? 'bg-blue-50' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 text-xs font-semibold text-gray-500">
                            {conv.other_user_name[0]?.toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{conv.other_user_name}</p>
                            <p className="text-xs text-gray-400 truncate">{conv.listing_title}</p>
                          </div>
                        </div>
                        <div className="flex-shrink-0 text-right">
                          <p className="text-xs text-gray-400">{fmt(conv.last_message_at)}</p>
                          {conv.unread_count > 0 && (
                            <span className="inline-block mt-1 bg-blue-600 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-medium">
                              {conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className={`text-xs mt-1.5 ml-10 truncate ${conv.unread_count > 0 ? 'text-gray-700 font-medium' : 'text-gray-400'}`}>
                        {conv.is_mine ? 'You: ' : ''}{conv.last_message}
                      </p>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Thread panel */}
          {selected ? (
            <div className="flex-1 flex flex-col min-w-0">
              {/* Thread header */}
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-3">
                <button onClick={() => setSelected(null)} className="md:hidden text-gray-400 hover:text-gray-700">
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <p className="text-sm font-semibold text-gray-900">{selected.other_user_name}</p>
                  <Link href={`/listings/${selected.listing_id}`} className="text-xs text-blue-600 hover:underline">
                    {selected.listing_title}
                  </Link>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {threadLoading ? (
                  <div className="space-y-3">
                    {[1,2,3].map((i) => <div key={i} className={`h-10 bg-gray-100 rounded-2xl animate-pulse ${i % 2 === 0 ? 'ml-16' : 'mr-16'}`} />)}
                  </div>
                ) : thread.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center h-full">
                    <p className="text-sm text-gray-400">Send a message to start the conversation</p>
                  </div>
                ) : (
                  thread.map((msg) => {
                    const isMine = msg.sender_id === myId
                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed
                          ${isMine ? 'bg-blue-600 text-white rounded-br-md' : 'bg-gray-100 text-gray-800 rounded-bl-md'}`}>
                          <p>{msg.body}</p>
                          <p className={`text-xs mt-1 ${isMine ? 'text-blue-200' : 'text-gray-400'}`}>{fmt(msg.created_at)}</p>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Reply box */}
              <form onSubmit={sendMessage} className="px-5 py-4 border-t border-gray-100 flex gap-3">
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Type a message…"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className="bg-blue-600 text-white px-4 py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                >
                  <Send size={14} />
                </button>
              </form>
            </div>
          ) : (
            <div className="flex-1 hidden md:flex flex-col items-center justify-center text-center p-8">
              <MessageSquare size={40} className="text-gray-200 mb-4" />
              <p className="text-gray-400 text-sm">Select a conversation to read messages</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <MessagesInner />
    </Suspense>
  )
}
