import React from 'react'
import { FileText, X } from 'lucide-react'

export default function SourceModal({ source, onClose }) {
  if (!source) return null

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-xl w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {source.document_name}{' '}
                <span className="text-xs font-medium text-indigo-600">({source.version || 'v1.0'})</span>
              </h3>
              <p className="text-xs text-slate-500">
                {source.category}
                {source.effective_date ? ` · Effective ${source.effective_date}` : ''} · Page{' '}
                {source.page_number} · {source.section_title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Retrieved Policy Excerpt</span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
              Similarity: {(source.score * 100).toFixed(1)}%
            </span>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {source.excerpt}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
