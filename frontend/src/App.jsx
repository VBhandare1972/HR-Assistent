import React, { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import Navbar from './components/Navbar'
import HomePage from './components/HomePage'
import AuthPage from './components/AuthPage'
import ChatView from './components/ChatView'
import AdminView from './components/AdminView'
import ProfileModal from './components/ProfileModal'
import {
  fetchCurrentUser,
  fetchStatus,
  getStoredToken,
  logoutUser,
  setStoredToken,
} from './api'

function pathToPage(pathname) {
  if (pathname === '/assistant') return 'assistant'
  if (pathname === '/login' || pathname === '/signup') return 'auth'
  if (pathname === '/admin') return 'admin'
  return 'home'
}

function pageToPath(page) {
  if (page === 'assistant') return '/assistant'
  if (page === 'auth') return '/login'
  if (page === 'admin') return '/admin'
  return '/'
}

export default function App() {
  const [currentPage, setCurrentPage] = useState(() => pathToPage(window.location.pathname))
  const [authMode, setAuthMode] = useState(() =>
    window.location.pathname === '/signup' ? 'signup' : 'login',
  )
  const [redirectNotice, setRedirectNotice] = useState('')

  const [user, setUser] = useState(null)
  const [authChecking, setAuthChecking] = useState(() => Boolean(getStoredToken()))

  const [status, setStatus] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [adminCode, setAdminCode] = useState('')
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false)

  const navigate = useCallback((page, { notice = '', mode = 'login', replace = false } = {}) => {
    setCurrentPage(page)
    setRedirectNotice(notice)
    if (page === 'auth') {
      setAuthMode(mode)
    }
    const targetPath = page === 'auth' && mode === 'signup' ? '/signup' : pageToPath(page)
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({}, '', targetPath)
      } else {
        window.history.pushState({}, '', targetPath)
      }
    }
  }, [])

  const refreshStatus = useCallback(async () => {
    setRefreshing(true)
    try {
      const data = await fetchStatus()
      setStatus(data)
    } catch {
      setStatus(null)
    } finally {
      setRefreshing(false)
    }
  }, [])

  // Restore session on browser load / refresh
  useEffect(() => {
    refreshStatus()

    const token = getStoredToken()
    if (!token) {
      setAuthChecking(false)
      if (pathToPage(window.location.pathname) === 'assistant') {
        navigate('auth', {
          notice: 'Please sign in or create an account to access the AI Assistant.',
          replace: true,
        })
      }
      return
    }

    let cancelled = false
    fetchCurrentUser()
      .then((profile) => {
        if (cancelled) return
        setUser(profile)
      })
      .catch(() => {
        if (cancelled) return
        setStoredToken('')
        setUser(null)
        if (pathToPage(window.location.pathname) === 'assistant') {
          navigate('auth', {
            notice: 'Your session expired. Please sign in again to continue.',
            replace: true,
          })
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false)
      })

    return () => {
      cancelled = true
    }
  }, [navigate, refreshStatus])

  // Browser back/forward button support
  useEffect(() => {
    const onPopState = () => {
      const target = pathToPage(window.location.pathname)
      if (target === 'assistant' && !user && !getStoredToken()) {
        navigate('auth', {
          notice: 'Please sign in or create an account to access the AI Assistant.',
          replace: true,
        })
      } else {
        setCurrentPage(target)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [user, navigate])

  const requestAssistantAccess = useCallback(() => {
    if (user) {
      navigate('assistant')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      navigate('auth', {
        notice: 'Please log in or sign up to access the HR Assist AI conversation workspace.',
        mode: 'login',
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [user, navigate])

  const handleNavigate = (page) => {
    if (page === 'assistant') {
      requestAssistantAccess()
      return
    }
    navigate(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const scrollToSection = (sectionId) => {
    if (currentPage !== 'home') {
      navigate('home')
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
      }, 80)
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const handleAuthSuccess = (authResult) => {
    setStoredToken(authResult.access_token)
    setUser(authResult.user)
    setRedirectNotice('')
    navigate('assistant', { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleLogout = async () => {
    try {
      await logoutUser()
    } catch {
      // Clear local session regardless
    }
    setStoredToken('')
    setUser(null)
    setProfileOpen(false)
    navigate('home', { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleUnauthorized = useCallback(() => {
    setStoredToken('')
    setUser(null)
    navigate('auth', {
      notice: 'Your session ended or is invalid. Please log in again to access the AI Assistant.',
      replace: true,
    })
  }, [navigate])

  const handleUnlockAdmin = (code) => {
    setAdminCode(code)
    setIsAdminUnlocked(true)
  }

  const handleSignOutAdmin = () => {
    setAdminCode('')
    setIsAdminUnlocked(false)
    setProfileOpen(false)
    if (currentPage === 'admin') {
      navigate('home')
    }
  }

  // Only show loading gate when directly opening /assistant while verifying saved token
  const showSessionLoader = authChecking && currentPage === 'assistant'

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentPage={currentPage}
        user={user}
        onNavigate={handleNavigate}
        onScrollSection={scrollToSection}
        onOpenAuth={() => {
          navigate('auth', { mode: 'login' })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        onOpenProfileModal={() => setProfileOpen(true)}
        onLogout={handleLogout}
        isAdminUnlocked={isAdminUnlocked}
      />

      <main className="flex-1 flex flex-col min-h-0">
        {showSessionLoader ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <div className="flex items-center gap-2.5 text-sm text-slate-600 bg-white px-5 py-3 rounded-xl border border-slate-200 shadow-sm">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
              <span>Restoring your HR Assist session...</span>
            </div>
          </div>
        ) : (
          <>
            {currentPage === 'home' && (
              <HomePage
                status={status}
                onStartConversation={requestAssistantAccess}
                onExploreFeatures={() => scrollToSection('features')}
              />
            )}

            {currentPage === 'auth' && (
              <AuthPage
                initialMode={authMode}
                redirectNotice={redirectNotice}
                onAuthSuccess={handleAuthSuccess}
                onBackHome={() => navigate('home')}
              />
            )}

            {currentPage === 'assistant' && user && (
              <ChatView
                user={user}
                status={status}
                onRefreshStatus={refreshStatus}
                refreshing={refreshing}
                onLogout={handleLogout}
                onOpenProfileModal={() => setProfileOpen(true)}
                onUnauthorized={handleUnauthorized}
              />
            )}

            {currentPage === 'admin' && (
              <AdminView
                adminCode={adminCode}
                isAdminUnlocked={isAdminUnlocked}
                onUnlockAdmin={handleUnlockAdmin}
                onBackToAssistant={() => handleNavigate('assistant')}
                onDocumentsChanged={refreshStatus}
              />
            )}
          </>
        )}
      </main>

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        adminCode={adminCode}
        isAdminUnlocked={isAdminUnlocked}
        onUnlockAdmin={handleUnlockAdmin}
        onOpenAdminPortal={() => navigate('admin')}
        onSignOutAdmin={handleSignOutAdmin}
      />
    </div>
  )
}
