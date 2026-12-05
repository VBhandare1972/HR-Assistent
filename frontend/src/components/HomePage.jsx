import React from 'react'
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Database,
  FileSearch,
  Layers,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'

const FEATURES = [
  {
    title: 'Smart Conversations',
    description: 'Ask questions in natural language.',
    detail:
      'Phrase questions the way you naturally speak — HR Assist understands intent across different wordings.',
    icon: MessageSquareText,
  },
  {
    title: 'Policy Search',
    description: 'Find information in HR documents.',
    detail:
      'Retrieves relevant passages across leave, attendance, WFH, onboarding, and employee benefits handbooks.',
    icon: FileSearch,
  },
  {
    title: 'Reliable Responses',
    description: 'Answers supported by document sources.',
    detail:
      'Every response includes document title, version, page number, and section citations — never guessing.',
    icon: BookOpenCheck,
  },
  {
    title: 'Quick Assistance',
    description: 'Get HR information whenever needed.',
    detail:
      'Instant self-service answers 24/7, with clear HR escalation guidance for personal or complex requests.',
    icon: Zap,
  },
]

const FLOW_STEPS = [
  {
    step: '01',
    title: 'HR Assist – Home',
    subtitle: 'Introduction · Features · About',
    desc: 'Understand how the assistant works, what HR policies are covered, and how company data stays protected.',
  },
  {
    step: '02',
    title: 'AI Assistant',
    subtitle: 'Chat · History · HR Questions',
    desc: 'Open the dedicated workspace to start new conversations, filter by HR topic, and review previous threads.',
  },
  {
    step: '03',
    title: 'RAG + AI Backend',
    subtitle: 'Document Retrieval · LLM · Sources',
    desc: 'FastAPI and PyMuPDF index approved PDFs into embeddings so every answer is grounded in verified passages.',
  },
]

export default function HomePage({ status, onStartConversation, onExploreFeatures }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-slate-50 via-white to-blue-50/40">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-24 right-10 h-80 w-80 rounded-full bg-blue-100/60 blur-3xl" />
          <div className="absolute top-20 -left-16 h-72 w-72 rounded-full bg-slate-200/50 blur-3xl" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-24">
          <div className="max-w-3xl mx-auto text-center space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur border border-blue-200/80 text-blue-800 text-xs font-semibold shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Document-Grounded Enterprise HR Assistant</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 leading-[1.1]">
              Your Smart Companion for Everything HR
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
              Get instant answers to workplace policies, employee benefits, leave information and
              HR-related questions with your intelligent AI-powered assistant.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <button
                onClick={onStartConversation}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-sm font-semibold shadow-md shadow-slate-900/10 transition"
              >
                <span>Start Conversation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={onExploreFeatures}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/90 hover:bg-blue-50/70 text-slate-800 border border-slate-200 text-sm font-semibold shadow-sm transition"
              >
                Explore Features
              </button>
            </div>
          </div>

          {/* Informational Trust & Coverage Bar (no fake chat preview) */}
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
            <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-blue-700 uppercase tracking-wide">
                <Database className="w-4 h-4" />
                Approved Knowledge Base
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {status ? `${status.active_documents ?? status.total_documents} Active Policies` : 'HR Policy Library'}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {status
                  ? `${status.total_chunks} indexed passages ready for instant retrieval.`
                  : 'Leave, attendance, WFH, onboarding, and benefits covered.'}
              </p>
            </div>

            <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-blue-700 uppercase tracking-wide">
                <CheckCircle2 className="w-4 h-4" />
                Transparent Grounding
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">Source-Cited</div>
              <p className="mt-1 text-xs text-slate-500">
                Displays document name, version, and page numbers, or states when info is missing.
              </p>
            </div>

            <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-blue-700 uppercase tracking-wide">
                <ShieldCheck className="w-4 h-4" />
                Privacy-First Local RAG
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">100% Local</div>
              <p className="mt-1 text-xs text-slate-500">
                Processed locally with FastAPI, PyMuPDF, and local retrieval — zero external API leaks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About HR Assist */}
      <section id="about" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200/70 px-3 py-1 rounded-full">
              About HR Assist
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Instant HR policy clarity without digging through multiple documents
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Employees often spend valuable time searching across scattered handbooks, policy PDFs,
              and internal guidelines for routine answers. HR Assist unifies approved HR
              documentation into one trustworthy workspace so employees get clear, consistent
              responses in seconds while HR teams focus on high-value human support.
            </p>
            <div className="pt-2 space-y-2 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Answers strictly from approved HR policy versions</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Flags conflicting policies and routes sensitive cases to HR</span>
              </div>
            </div>
          </div>

          {/* 3-Step Recommended Navigation & Architecture Flow */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {FLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-white/85 backdrop-blur border border-slate-200/90 p-5 shadow-sm hover:shadow-md hover:border-blue-200 transition flex flex-col"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                    Step {item.step}
                  </span>
                  <Layers className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-[11px] font-medium text-blue-700 mt-0.5">{item.subtitle}</p>
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section
        id="features"
        className="border-t border-slate-200/80 bg-white/70 py-16 lg:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200/70 px-3 py-1 rounded-full">
              Key Features
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Built for accuracy, speed, and enterprise trust
            </h2>
            <p className="text-sm text-slate-600">
              Designed to help employees get dependable answers backed by verified HR policy sources.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl bg-white/90 backdrop-blur border border-slate-200/90 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-blue-200 transition"
                >
                  <div className="h-11 w-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                  <p className="mt-1 text-xs font-semibold text-blue-700">{feat.description}</p>
                  <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{feat.detail}</p>
                </div>
              )
            })}
          </div>

          {/* Bottom CTA */}
          <div className="mt-14 rounded-2xl bg-slate-900 text-white p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-lg">
            <div className="space-y-1.5">
              <h3 className="text-xl font-bold">Ready to ask an HR question?</h3>
              <p className="text-sm text-slate-300">
                Open the AI Assistant workspace to search leave, onboarding, WFH, and benefits policies.
              </p>
            </div>
            <button
              onClick={onStartConversation}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shrink-0 transition"
            >
              <span>Start Conversation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>HR Assist · Document-Grounded Enterprise HR Assistant</span>
          <span>100% Local RAG · FastAPI · PyMuPDF · React & Tailwind CSS</span>
        </div>
      </footer>
    </div>
  )
}
