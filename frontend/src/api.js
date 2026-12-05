const API_BASE = '/api'
const TOKEN_STORAGE_KEY = 'hr_assist_auth_token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

async function parseJsonOrThrow(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.detail || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

function authHeaders(extra = {}) {
  const token = getStoredToken()
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra
}

export async function fetchStatus() {
  const res = await fetch(`${API_BASE}/status`)
  return parseJsonOrThrow(res)
}

// -------- Authentication --------

export async function registerUser({ name, email, password }) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  })
  return parseJsonOrThrow(res)
}

export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  return parseJsonOrThrow(res)
}

export async function fetchCurrentUser() {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: authHeaders(),
  })
  return parseJsonOrThrow(res)
}

export async function logoutUser() {
  const token = getStoredToken()
  if (!token) return { status: 'logged_out' }
  const res = await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    headers: authHeaders(),
  })
  return parseJsonOrThrow(res)
}

// -------- Protected Conversations & Chat --------

export async function fetchConversations() {
  const res = await fetch(`${API_BASE}/conversations`, {
    headers: authHeaders(),
  })
  return parseJsonOrThrow(res)
}

export async function createConversation({ title = 'New Conversation', category = 'All' } = {}) {
  const res = await fetch(`${API_BASE}/conversations`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ title, category }),
  })
  return parseJsonOrThrow(res)
}

export async function fetchConversationDetail(conversationId) {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}`, {
    headers: authHeaders(),
  })
  return parseJsonOrThrow(res)
}

export async function updateConversationCategory(conversationId, category) {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ category }),
  })
  return parseJsonOrThrow(res)
}

export async function deleteConversation(conversationId) {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  return parseJsonOrThrow(res)
}

export async function askHrQuestion({ question, category, conversationId }) {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      question,
      category: category && category !== 'All' ? category : null,
      conversation_id: conversationId || null,
    }),
  })
  return parseJsonOrThrow(res)
}

export async function submitFeedback({ helpful, response_status, top_document, comment = '' }) {
  const res = await fetch(`${API_BASE}/feedback`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ helpful, response_status, top_document, comment }),
  })
  return parseJsonOrThrow(res)
}

// -------- Documents & Admin --------

export async function fetchDocuments() {
  const res = await fetch(`${API_BASE}/documents`)
  return parseJsonOrThrow(res)
}

export async function fetchDocumentChunks(docId) {
  const res = await fetch(`${API_BASE}/documents/${docId}/chunks`)
  return parseJsonOrThrow(res)
}

export async function verifyAdminCode(adminCode) {
  const res = await fetch(`${API_BASE}/admin/verify`, {
    method: 'POST',
    headers: { 'X-Admin-Code': adminCode },
  })
  return parseJsonOrThrow(res)
}

export async function uploadPolicyDocument({ file, title, category, version, effectiveDate, adminCode }) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('title', title)
  formData.append('category', category)
  formData.append('version', version || 'v1.0')
  formData.append('effective_date', effectiveDate || '')

  const res = await fetch(`${API_BASE}/documents/upload`, {
    method: 'POST',
    headers: { 'X-Admin-Code': adminCode },
    body: formData,
  })
  return parseJsonOrThrow(res)
}

export async function updateDocumentStatus(docId, isActive, adminCode) {
  const res = await fetch(`${API_BASE}/documents/${docId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Code': adminCode,
    },
    body: JSON.stringify({ is_active: isActive }),
  })
  return parseJsonOrThrow(res)
}

export async function deletePolicyDocument(docId, adminCode) {
  const res = await fetch(`${API_BASE}/documents/${docId}`, {
    method: 'DELETE',
    headers: { 'X-Admin-Code': adminCode },
  })
  return parseJsonOrThrow(res)
}

export async function reseedSamplePolicies(adminCode) {
  const res = await fetch(`${API_BASE}/documents/reseed`, {
    method: 'POST',
    headers: { 'X-Admin-Code': adminCode },
  })
  return parseJsonOrThrow(res)
}

export async function fetchAdminMetrics() {
  const res = await fetch(`${API_BASE}/admin/metrics`)
  return parseJsonOrThrow(res)
}
