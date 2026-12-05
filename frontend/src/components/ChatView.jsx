import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Bot,
  ChevronDown,
  Clock,
  FolderKanban,
  History,
  Info,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
} from 'lucide-react'
import {
  askHrQuestion,
  createConversation,
  deleteConversation,
  fetchConversationDetail,
  fetchConversations,
  submitFeedback,
  updateConversationCategory,
} from '../api'
import SourceModal from './SourceModal'

const HR_TOPICS = [
  { id: 'All', label: 'All HR Policies', hint: 'Search across all approved documents' },
  { id: 'Leave Policy', label: 'Leave & Time Off', hint: 'Annual, casual, sick & parental leave' },
  { id: 'Attendance & WFH', label: 'Attendance & WFH', hint: 'Working hours & hybrid rules' },
  { id: 'Onboarding & Joining', label: 'Onboarding & Joining', hint: 'Documents, BGV & probation' },
  { id: 'Benefits & Perks', label: 'Benefits & Perks', hint: 'Insurance, PF & allowances' },
]

const SUGGESTED_QUESTIONS = [
  'What is the leave policy?',
  'What are the working hours?',
  'What documents are required for onboarding?',
  'What is the work-from-home policy?',
]

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  status: 'answered',
  mode: 'system',
  model_used: 'hr-assist-rag',
  answer:
    "Hello! I'm your HR Assist AI. I'm here to help you find answers to your HR-related questions. What would you like to know today?",
  sources: [],
  warnings: [],
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatAnswerLines(text) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0)
  return lines.map((line, idx) => {
    const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('• ')
    const cleanLine = isBullet ? line.trim().slice(2) : line
    const parts = cleanLine.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    const rendered = parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={pIdx} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        )
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return (
          <span key={pIdx} className="text-xs text-blue-700 font-medium">
            {part.slice(1, -1)}
          </span>
        )
      }
      return <span key={pIdx}>{part}</span>
    })

    if (isBullet) {
      return (
        <li key={idx} className="ml-4 list-disc text-slate-700 leading-relaxed">
          {rendered}
        </li>
      )
    }
    return (
      <p key={idx} className="text-slate-800 leading-relaxed">
        {rendered}
      </p>
    )
  })
}

export default function ChatView({
  user,
  status,
  onRefreshStatus,
  refreshing,
  onLogout,
  onOpenProfileModal,
  onUnauthorized,
}) {
  const [conversations, setConversations] = useState([])
  const [activeConvId, setActiveConvId] = useState(null)
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [category, setCategory] = useState('All')
  const [loadingHistory, setLoadingHistory] = useState(true)

  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [selectedSource, setSelectedSource] = useState(null)
  const [feedbackMap, setFeedbackMap] = useState({})
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  const messagesContainerRef = useRef(null)
  const profileMenuRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const scrollToBottom = () => {
    setTimeout(() => {
      const el = messagesContainerRef.current
      if (el) {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
      }
    }, 50)
  }

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status === 401) {
        onUnauthorized?.()
        return true
      }
      return false
    },
    [onUnauthorized],
  )

  const loadConversations = useCallback(async () => {
    setLoadingHistory(true)
    try {
      const list = await fetchConversations()
      if (list.length > 0) {
        setConversations(list)
        const first = await fetchConversationDetail(list[0].id)
        setActiveConvId(first.id)
        setCategory(first.category || 'All')
        setMessages(first.messages.length > 0 ? first.messages : [WELCOME_MESSAGE])
      } else {
        const created = await createConversation({ title: 'New Conversation', category: 'All' })
        setConversations([
          {
            id: created.id,
            title: created.title,
            category: created.category,
            created_at: created.created_at,
            updated_at: created.updated_at,
          },
        ])
        setActiveConvId(created.id)
        setCategory(created.category || 'All')
        setMessages(created.messages.length > 0 ? created.messages : [WELCOME_MESSAGE])
      }
    } catch (err) {
      handleAuthError(err)
    } finally {
      setLoadingHistory(false)
    }
  }, [handleAuthError])

  useEffect(() => {
    if (user?.id) {
      loadConversations()
    }
  }, [user?.id, loadConversations])

  const handleSelectConversation = async (convId) => {
    if (convId === activeConvId) return
    try {
      const detail = await fetchConversationDetail(convId)
      setActiveConvId(detail.id)
      setCategory(detail.category || 'All')
      setMessages(detail.messages.length > 0 ? detail.messages : [WELCOME_MESSAGE])
      setValidationError('')
    } catch (err) {
      handleAuthError(err)
    }
  }

  const handleNewChat = async () => {
    try {
      const created = await createConversation({ title: 'New Conversation', category })
      setConversations((prev) => [
        {
          id: created.id,
          title: created.title,
          category: created.category,
          created_at: created.created_at,
          updated_at: created.updated_at,
        },
        ...prev,
      ])
      setActiveConvId(created.id)
      setMessages(created.messages.length > 0 ? created.messages : [WELCOME_MESSAGE])
      setQuestion('')
      setValidationError('')
    } catch (err) {
      handleAuthError(err)
    }
  }

  const handleSelectTopic = async (topicId) => {
    setCategory(topicId)
    if (activeConvId) {
      try {
        await updateConversationCategory(activeConvId, topicId)
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConvId ? { ...c, category: topicId } : c)),
        )
      } catch (err) {
        handleAuthError(err)
      }
    }
  }

  const handleDeleteSession = async (e, convId) => {
    e.stopPropagation()
    try {
      await deleteConversation(convId)
      const remaining = conversations.filter((c) => c.id !== convId)
      if (remaining.length === 0) {
        const created = await createConversation({ title: 'New Conversation', category: 'All' })
        setConversations([
          {
            id: created.id,
            title: created.title,
            category: created.category,
            created_at: created.created_at,
            updated_at: created.updated_at,
          },
        ])
        setActiveConvId(created.id)
        setCategory('All')
        setMessages(created.messages)
      } else {
        setConversations(remaining)
        if (convId === activeConvId) {
          const detail = await fetchConversationDetail(remaining[0].id)
          setActiveConvId(detail.id)
          setCategory(detail.category || 'All')
          setMessages(detail.messages)
        }
      }
    } catch (err) {
      handleAuthError(err)
    }
  }

  const handleSend = async (customQuestion) => {
    const text = (customQuestion ?? question).trim()
    if (!text) {
      setValidationError('Please enter an HR question before submitting.')
      return
    }
    setValidationError('')

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      answer: text,
    }
    setMessages((prev) => [...prev, userMsg])
    if (!customQuestion) setQuestion('')
    setLoading(true)
    scrollToBottom()

    try {
      const res = await askHrQuestion({
        question: text,
        category,
        conversationId: activeConvId,
      })
      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        ...res,
      }
      setMessages((prev) => [...prev, assistantMsg])
      if (res.conversation_id) {
        setActiveConvId(res.conversation_id)
      }
      const updatedList = await fetchConversations()
      setConversations(updatedList)
    } catch (err) {
      if (handleAuthError(err)) return
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          status: 'validation_error',
          mode: 'guardrail',
          model_used: 'error-handler',
          answer: err.message || 'Unable to process your request right now.',
          sources: [],
          warnings: [],
        },
      ])
    } finally {
      setLoading(false)
      scrollToBottom()
    }
  }

  const handleFeedback = async (msg, helpful) => {
    if (feedbackMap[msg.id]) return
    try {
      await submitFeedback({
        helpful,
        response_status: msg.status,
        top_document: msg.sources?.[0]?.document_name || null,
      })
      setFeedbackMap((prev) => ({ ...prev, [msg.id]: helpful ? 'up' : 'down' }))
    } catch (err) {
      handleAuthError(err)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    handleSend()
  }

  const onlyWelcome = !messages.some((m) => m.role === 'user')

  return (
    <div className="flex-1 flex flex-col lg:flex-row lg:h-[calc(100vh-4rem)] lg:overflow-hidden min-h-0 bg-slate-50">
      {/* Left Sidebar: New Chat, Chat History, HR Topics */}
      <aside className="w-full lg:w-72 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-0">
        <div className="p-4 border-b border-slate-100">
          <button
            onClick={handleNewChat}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {/* Per-User Chat History */}
          <div>
            <div className="px-2 mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Chat History
              </span>
              {loadingHistory && <span className="text-[10px] normal-case">Loading...</span>}
            </div>
            <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConvId
                return (
                  <div
                    key={conv.id}
                    onClick={() => handleSelectConversation(conv.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && handleSelectConversation(conv.id)}
                    className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition ${
                      isActive
                        ? 'bg-blue-50 text-blue-800 font-semibold border border-blue-200/80'
                        : 'text-slate-600 hover:bg-slate-100/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      <span className="truncate">{conv.title}</span>
                    </div>
                    <button
                      onClick={(e) => handleDeleteSession(e, conv.id)}
                      title="Delete conversation"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-600 transition"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          {/* HR Topics */}
          <div>
            <div className="px-2 mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <FolderKanban className="w-3.5 h-3.5" />
              <span>HR Topics</span>
            </div>
            <div className="space-y-1">
              {HR_TOPICS.map((topic) => {
                const selected = category === topic.id
                return (
                  <button
                    key={topic.id}
                    onClick={() => handleSelectTopic(topic.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl transition border ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-50/70 hover:bg-blue-50/60 text-slate-700 border-slate-200/60'
                    }`}
                  >
                    <div className="text-xs font-semibold">{topic.label}</div>
                    <div className={`text-[10px] mt-0.5 ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                      {topic.hint}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Conversation Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Workspace Header: HR Assist branding, Assistant Status, and User Profile Menu */}
        <div className="relative z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-blue-50 border border-blue-200/80 text-blue-700 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">HR Assist AI</h2>
              <p className="text-[11px] text-slate-500">
                Scope:{' '}
                <span className="font-medium text-blue-700">
                  {category === 'All' ? 'All Approved Policies' : category}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  status ? (status.ollama_connected ? 'bg-emerald-500' : 'bg-blue-500') : 'bg-slate-400'
                }`}
              />
              <span className="font-medium">
                {status
                  ? status.ollama_connected
                    ? `Online · Ollama (${status.configured_chat_model})`
                    : `Online · Local RAG (${status.active_documents ?? status.total_documents} policies)`
                  : 'Connecting...'}
              </span>
              <button
                onClick={onRefreshStatus}
                title="Refresh assistant status"
                className="text-slate-400 hover:text-slate-700 transition"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Logged-in User Profile Menu inside Chat Interface */}
            {user && (
              <div className="relative" ref={profileMenuRef}>
                <button
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800 transition"
                >
                  <span className="h-5 w-5 rounded-md bg-blue-700 text-white text-[10px] font-bold flex items-center justify-center">
                    {getInitials(user.name)}
                  </span>
                  <span className="max-w-[120px] truncate">{user.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <div className="text-xs font-bold text-slate-900 truncate">{user.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                    </div>
                    <button
                      onClick={() => {
                        setProfileMenuOpen(false)
                        onOpenProfileModal?.()
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                      HR Admin Settings
                    </button>
                    <button
                      onClick={() => {
                        setProfileMenuOpen(false)
                        onLogout?.()
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Messages Thread */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user'
            const voted = feedbackMap[msg.id]
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3.5 ${
                    isUser
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'bg-white/95 backdrop-blur border border-slate-200/90 text-slate-800 space-y-3 shadow-sm'
                  }`}
                >
                  {isUser ? (
                    <p className="text-sm leading-relaxed">{msg.answer}</p>
                  ) : (
                    <>
                      {msg.status === 'conflict' && (
                        <div className="flex items-center gap-2 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Conflicting Policy Values Detected — HR Confirmation Recommended</span>
                        </div>
                      )}
                      {msg.status === 'escalation_required' && (
                        <div className="flex items-center gap-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span>HR Representative Escalation Required</span>
                        </div>
                      )}
                      {msg.status === 'out_of_scope' && (
                        <div className="flex items-center gap-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span>Out of Scope / Guardrail Notice</span>
                        </div>
                      )}
                      {msg.status === 'unavailable' && (
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>Information Not Found in Available Policy Documents</span>
                        </div>
                      )}

                      <div className="text-sm space-y-1.5">{formatAnswerLines(msg.answer)}</div>

                      {msg.escalation_guidance && (
                        <div className="flex items-start gap-2 text-xs text-slate-600 bg-blue-50/50 border border-blue-100 px-3 py-2 rounded-lg">
                          <Info className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                          <span>{msg.escalation_guidance}</span>
                        </div>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="pt-2.5 border-t border-slate-100 space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-blue-700" />
                            Verified Source References
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.sources.map((src, idx) => (
                              <button
                                key={`${src.document_id}-${src.page_number}-${idx}`}
                                onClick={() => setSelectedSource(src)}
                                className="text-left p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 transition group"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-800 group-hover:text-blue-800 truncate">
                                    {src.document_name}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                                    {src.version || 'v1.0'} · Page {src.page_number}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {src.section_title} · {(src.score * 100).toFixed(0)}% match
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {msg.response_time_ms != null && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] text-slate-400">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {msg.response_time_ms} ms
                            </span>
                            <span>Engine: {msg.model_used}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {voted ? (
                              <span className="text-emerald-600 font-medium">Feedback recorded</span>
                            ) : (
                              <>
                                <span className="text-slate-400">Helpful?</span>
                                <button
                                  onClick={() => handleFeedback(msg, true)}
                                  title="Helpful answer"
                                  className="p-1 rounded hover:bg-emerald-50 hover:text-emerald-600 transition"
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleFeedback(msg, false)}
                                  title="Needs improvement"
                                  className="p-1 rounded hover:bg-rose-50 hover:text-rose-600 transition"
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            )
          })}

          {onlyWelcome && (
            <div className="max-w-3xl pl-11 space-y-2 animate-fade-up">
              <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Suggested questions</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSend(q)}
                    disabled={loading}
                    className="text-left text-xs font-medium px-3.5 py-2.5 rounded-xl bg-white hover:bg-blue-50/80 text-slate-700 hover:text-blue-800 border border-slate-200 hover:border-blue-300 shadow-sm transition disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="flex gap-3 items-center">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-500 shadow-sm">
                Searching approved HR documents and preparing grounded response...
              </div>
            </div>
          )}
        </div>

        {/* Bottom Message Input + Send Button */}
        <form onSubmit={handleSubmit} className="bg-white border-t border-slate-200 p-4 px-4 sm:px-6">
          {validationError && (
            <div className="mb-2.5 flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value)
                if (validationError) setValidationError('')
              }}
              placeholder="Ask about leave policy, working hours, onboarding documents, or WFH rules..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50/60 focus:bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>

      <SourceModal source={selectedSource} onClose={() => setSelectedSource(null)} />
    </div>
  )
}
