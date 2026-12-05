import React, { useState } from 'react'
import { AlertCircle, CheckCircle2, Lock, ShieldCheck, UserCircle2, X } from 'lucide-react'
import { verifyAdminCode } from '../api'

export default function ProfileModal({
  open,
  onClose,
  adminCode,
  isAdminUnlocked,
  onUnlockAdmin,
  onOpenAdminPortal,
  onSignOutAdmin,
}) {
  const [codeInput, setCodeInput] = useState(adminCode || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (!open) return null

  const handleSignIn = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await verifyAdminCode(codeInput)
      onUnlockAdmin(codeInput)
    } catch (err) {
      setError(err.message || 'Invalid HR Admin access code.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <UserCircle2 className="w-5 h-5 text-blue-700" />
            <h3 className="text-sm font-semibold text-slate-900">Profile & HR Admin Access</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-blue-900">
                {isAdminUnlocked ? 'Signed in as HR Administrator' : 'Employee Self-Service Session'}
              </div>
              <div className="text-[11px] text-blue-700 mt-0.5">
                {isAdminUnlocked
                  ? 'Full access to upload, version, and supersede HR policies.'
                  : 'Standard read-only access to approved HR policies in AI Assistant.'}
              </div>
            </div>
            {isAdminUnlocked && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
          </div>

          {isAdminUnlocked ? (
            <div className="space-y-2.5">
              <button
                onClick={() => {
                  onClose()
                  onOpenAdminPortal()
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-semibold transition"
              >
                <ShieldCheck className="w-4 h-4" />
                Open HR Admin Portal
              </button>
              <button
                onClick={onSignOutAdmin}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium transition"
              >
                Switch Back to Employee Mode
              </button>
            </div>
          ) : (
            <form onSubmit={handleSignIn} className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Lock className="w-3.5 h-3.5 text-blue-700" />
                <span>Sign in as HR Document Administrator</span>
              </div>
              <input
                type="password"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter HR Admin access code"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCodeInput('hr-admin-2026')}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
                >
                  Use Demo Code
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold transition disabled:opacity-60"
                >
                  {loading ? 'Verifying...' : 'Sign in'}
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Demo code: <code>hr-admin-2026</code>
              </p>
              {error && (
                <p className="text-xs text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{error}</span>
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
