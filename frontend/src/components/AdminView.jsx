import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  RefreshCw,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react'
import {
  deletePolicyDocument,
  fetchAdminMetrics,
  fetchDocumentChunks,
  fetchDocuments,
  reseedSamplePolicies,
  updateDocumentStatus,
  uploadPolicyDocument,
  verifyAdminCode,
} from '../api'

const POLICY_CATEGORIES = [
  'Leave Policy',
  'Attendance & WFH',
  'Onboarding & Joining',
  'Benefits & Perks',
  'General HR',
]

export default function AdminView({
  adminCode: externalAdminCode = '',
  isAdminUnlocked = false,
  onUnlockAdmin,
  onBackToAssistant,
  onDocumentsChanged,
}) {
  const [adminCode, setAdminCode] = useState(externalAdminCode)
  const [authorized, setAuthorized] = useState(isAdminUnlocked)
  const [authError, setAuthError] = useState('')

  const [documents, setDocuments] = useState([])
  const [metrics, setMetrics] = useState(null)
  const [loadingDocs, setLoadingDocs] = useState(false)

  const [selectedFile, setSelectedFile] = useState(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('General HR')
  const [version, setVersion] = useState('v1.0')
  const [effectiveDate, setEffectiveDate] = useState('2026-12-05')
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState({ type: '', message: '' })

  const [inspectDoc, setInspectDoc] = useState(null)
  const [chunks, setChunks] = useState([])
  const [loadingChunks, setLoadingChunks] = useState(false)

  useEffect(() => {
    setAdminCode(externalAdminCode)
    setAuthorized(isAdminUnlocked)
  }, [externalAdminCode, isAdminUnlocked])

  const loadAdminData = async () => {
    setLoadingDocs(true)
    try {
      const [docs, met] = await Promise.all([fetchDocuments(), fetchAdminMetrics()])
      setDocuments(docs)
      setMetrics(met)
    } catch (err) {
      setUploadStatus({ type: 'error', message: err.message })
    } finally {
      setLoadingDocs(false)
    }
  }

  useEffect(() => {
    loadAdminData()
  }, [])

  const handleUnlock = async (e) => {
    e.preventDefault()
    setAuthError('')
    try {
      await verifyAdminCode(adminCode)
      setAuthorized(true)
      onUnlockAdmin?.(adminCode)
    } catch (err) {
      setAuthError(err.message || 'Invalid admin code')
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!selectedFile) {
      setUploadStatus({ type: 'error', message: 'Please choose a PDF, DOCX, TXT, or MD file to upload.' })
      return
    }
    setUploading(true)
    setUploadStatus({ type: '', message: '' })

    try {
      const created = await uploadPolicyDocument({
        file: selectedFile,
        title,
        category,
        version,
        effectiveDate,
        adminCode,
      })
      setUploadStatus({
        type: 'success',
        message: `Indexed "${created.title}" (${created.version}, ${created.page_count} page(s), ${created.chunk_count} chunk(s)).`,
      })
      setSelectedFile(null)
      setTitle('')
      await loadAdminData()
      onDocumentsChanged?.()
    } catch (err) {
      setUploadStatus({ type: 'error', message: err.message })
    } finally {
      setUploading(false)
    }
  }

  const handleToggleActive = async (doc) => {
    setUploadStatus({ type: '', message: '' })
    try {
      const updated = await updateDocumentStatus(doc.id, !doc.is_active, adminCode)
      setUploadStatus({
        type: 'success',
        message: updated.is_active
          ? `Activated "${updated.title}" (${updated.version}) in the live search index.`
          : `Marked "${updated.title}" (${updated.version}) as superseded and removed from live search.`,
      })
      await loadAdminData()
      onDocumentsChanged?.()
    } catch (err) {
      setUploadStatus({ type: 'error', message: err.message })
    }
  }

  const handleDelete = async (doc) => {
    setUploadStatus({ type: '', message: '' })
    try {
      await deletePolicyDocument(doc.id, adminCode)
      setUploadStatus({ type: 'success', message: `Removed "${doc.title}" from the search index.` })
      await loadAdminData()
      onDocumentsChanged?.()
    } catch (err) {
      setUploadStatus({ type: 'error', message: err.message })
    }
  }

  const handleReseed = async () => {
    setUploadStatus({ type: '', message: '' })
    try {
      const res = await reseedSamplePolicies(adminCode)
      setUploadStatus({
        type: 'success',
        message:
          res.added > 0
            ? `Restored ${res.added} sample HR policy document(s).`
            : 'All sample HR policy documents are already loaded.',
      })
      await loadAdminData()
      onDocumentsChanged?.()
    } catch (err) {
      setUploadStatus({ type: 'error', message: err.message })
    }
  }

  const handleInspect = async (doc) => {
    setInspectDoc(doc)
    setLoadingChunks(true)
    try {
      const data = await fetchDocumentChunks(doc.id)
      setChunks(data)
    } catch {
      setChunks([])
    } finally {
      setLoadingChunks(false)
    }
  }

  const activeCount = documents.filter((d) => d.is_active).length

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">HR Admin Document Governance</h2>
            <p className="text-xs text-slate-500">
              Upload approved policies with version & effective dates, mark superseded versions, and inspect chunks
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {onBackToAssistant && (
              <button
                onClick={onBackToAssistant}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to AI Assistant
              </button>
            )}
            {authorized ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                <Unlock className="w-3.5 h-3.5" />
                HR Admin Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium">
                <Lock className="w-3.5 h-3.5" />
                Read-Only Mode
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Active Policies</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {activeCount} <span className="text-xs font-normal text-slate-400">/ {documents.length}</span>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Active Chunks</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {documents.filter((d) => d.is_active).reduce((acc, d) => acc + d.chunk_count, 0)}
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Queries Processed</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{metrics?.total_queries ?? 0}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Avg Latency</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {metrics?.avg_response_time_ms ?? 0} <span className="text-xs font-normal text-slate-500">ms</span>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500">Helpful Feedback</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {metrics?.helpful_feedback ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">/ {metrics?.total_feedback ?? 0}</span>
            </div>
          </div>
        </div>

        {!authorized ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-xl shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
                <Lock className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-slate-900">Authorised HR Admin Verification</h3>
                <p className="text-xs text-slate-500 mt-1">
                  To protect approved HR policies, uploading, superseding, or deleting documents requires the HR Admin access code.
                </p>
                <form onSubmit={handleUnlock} className="mt-4 flex flex-wrap gap-2">
                  <input
                    type="password"
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    placeholder="Enter HR Admin access code"
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-semibold transition"
                  >
                    Unlock Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminCode('hr-admin-2026')}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
                  >
                    Use Demo Code
                  </button>
                </form>
                <p className="text-[11px] text-slate-400 mt-2">
                  Default demo code: <code>hr-admin-2026</code>
                </p>
                {authError && (
                  <p className="text-xs text-rose-600 mt-2 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" /> {authError}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Upload Approved HR Policy Document</h3>
                <p className="text-xs text-slate-500">
                  Supports <code>.pdf</code> (PyMuPDF), <code>.docx</code>, <code>.txt</code>, and <code>.md</code> up to 10 MB
                </p>
              </div>
              <button
                onClick={handleReseed}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Restore Sample Policies
              </button>
            </div>

            <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Policy File</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null
                    setSelectedFile(f)
                    if (f && !title) {
                      setTitle(f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '))
                    }
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-slate-300 rounded-xl p-1"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Document Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Travel Expense Policy"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {POLICY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Version</label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="v1.0"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Effective Date</label>
                <input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-4 flex justify-end">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-semibold transition disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  {uploading ? 'Extracting & Indexing...' : 'Upload & Index Policy'}
                </button>
              </div>
            </form>

            {uploadStatus.message && (
              <div
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs border ${
                  uploadStatus.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                {uploadStatus.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{uploadStatus.message}</span>
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">HR Policy Knowledge Base</h3>
            {loadingDocs && <span className="text-xs text-slate-400">Loading...</span>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-semibold">Document</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Version / Date</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Pages / Chunks</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className={doc.is_active ? 'hover:bg-slate-50/70' : 'bg-slate-50/60 opacity-75'}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                        <div>
                          <div className="font-medium text-slate-900">{doc.title}</div>
                          <div className="text-xs text-slate-400">
                            {doc.filename} · {(doc.file_size_bytes / 1024).toFixed(1)} KB
                            {doc.is_sample && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                                Sample
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium">
                        {doc.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <div className="font-semibold text-slate-800">{doc.version || 'v1.0'}</div>
                      <div className="text-[11px] text-slate-400">{doc.effective_date || '—'}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {doc.is_active ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                          Approved
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-600 font-medium">
                          Superseded
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {doc.page_count} pg · {doc.chunk_count} ch
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => handleInspect(doc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs text-slate-700 hover:bg-slate-100 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Chunks
                      </button>
                      {authorized && (
                        <>
                          <button
                            onClick={() => handleToggleActive(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 text-xs text-amber-800 hover:bg-amber-50 transition"
                          >
                            {doc.is_active ? (
                              <>
                                <Archive className="w-3.5 h-3.5" />
                                Supersede
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" />
                                Activate
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => handleDelete(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-xs text-rose-700 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {documents.length === 0 && !loadingDocs && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-400">
                      No policy documents indexed yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {inspectDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[82vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {inspectDoc.title} ({inspectDoc.version}) — Extracted Chunks
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectDoc.filename} · {chunks.length} chunk(s)
                </p>
              </div>
              <button
                onClick={() => setInspectDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {loadingChunks ? (
                <p className="text-sm text-slate-500">Loading chunks...</p>
              ) : (
                chunks.map((c) => (
                  <div key={c.chunk_index} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">
                        Chunk #{c.chunk_index + 1} · {c.section_title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                        Page {c.page_number}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">{c.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
