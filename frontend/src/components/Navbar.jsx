import React, { useEffect, useRef, useState } from 'react'
import {
  Bot,
  ChevronDown,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react'

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function Navbar({
  currentPage,
  user,
  onNavigate,
  onScrollSection,
  onOpenAuth,
  onOpenProfileModal,
  onLogout,
  isAdminUnlocked,
}) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleLinkClick = (action) => {
    setMobileOpen(false)
    setMenuOpen(false)
    action()
  }

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* HR Assist Logo */}
        <button
          onClick={() => handleLinkClick(() => onNavigate('home'))}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="h-9 w-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm group-hover:bg-blue-700 transition">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-slate-900 block leading-none">
              HR Assist
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Enterprise HR Portal</span>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <button
            onClick={() => onNavigate('home')}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition ${
              currentPage === 'home'
                ? 'text-blue-700 bg-blue-50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            Home
          </button>
          <button
            onClick={() => onScrollSection('about')}
            className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 transition"
          >
            About
          </button>
          <button
            onClick={() => onScrollSection('features')}
            className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 transition"
          >
            Features
          </button>
          <button
            onClick={() => onNavigate('assistant')}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition ${
              currentPage === 'assistant'
                ? 'text-blue-700 bg-blue-50'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            AI Assistant
          </button>
        </nav>

        {/* Right Profile / Sign in */}
        <div className="hidden md:flex items-center gap-2.5">
          {isAdminUnlocked && (
            <button
              onClick={() => onNavigate('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                currentPage === 'admin'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              HR Admin
            </button>
          )}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 shadow-sm transition"
              >
                <span className="h-6 w-6 rounded-lg bg-blue-700 text-white text-[11px] font-bold flex items-center justify-center">
                  {getInitials(user.name)}
                </span>
                <span className="max-w-[130px] truncate">{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="text-xs font-bold text-slate-900 truncate">{user.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                  </div>
                  <button
                    onClick={() => handleLinkClick(() => onNavigate('assistant'))}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-blue-700" />
                    AI Assistant
                  </button>
                  <button
                    onClick={() => handleLinkClick(onOpenProfileModal)}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                    HR Admin Settings
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    onClick={() => handleLinkClick(onLogout)}
                    className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 shadow-sm transition"
            >
              <UserCircle2 className="w-4 h-4 text-blue-700" />
              <span>Profile / Sign in</span>
            </button>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <button
            onClick={() => handleLinkClick(() => onNavigate('home'))}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Home
          </button>
          <button
            onClick={() => handleLinkClick(() => onScrollSection('about'))}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            About
          </button>
          <button
            onClick={() => handleLinkClick(() => onScrollSection('features'))}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Features
          </button>
          <button
            onClick={() => handleLinkClick(() => onNavigate('assistant'))}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-blue-700 bg-blue-50"
          >
            AI Assistant
          </button>
          {user ? (
            <>
              <button
                onClick={() => handleLinkClick(onOpenProfileModal)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                {user.name} · HR Admin Settings
              </button>
              <button
                onClick={() => handleLinkClick(onLogout)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                Logout
              </button>
            </>
          ) : (
            <button
              onClick={() => handleLinkClick(onOpenAuth)}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Profile / Sign in
            </button>
          )}
        </div>
      )}
    </header>
  )
}
