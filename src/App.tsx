import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useT } from './i18n'
import { useMemo } from 'react'
import { useDb, useDbLoaded, useSettings } from './store'
import { isDue, reviewItems } from './lib/review'
import { Loading } from './components/ui'
import Home from './pages/Home'
import Library from './pages/Library'
import ExamPage from './pages/ExamPage'
import History from './pages/History'
import Review from './pages/Review'
import Settings from './pages/Settings'

// The editor (MathQuill + MathJax) is heavy: load it only on answer pages.
const Practice = lazy(() => import('./pages/Practice'))
const Mock = lazy(() => import('./pages/Mock'))

class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }
  render() {
    if (this.state.error)
      return (
        <div className="card error-box">
          <strong>Error</strong>
          <pre className="small muted">{String(this.state.error.message)}</pre>
          <button className="btn" onClick={() => location.reload()}>
            ↻
          </button>
        </div>
      )
    return this.props.children
  }
}

function Guard({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>
}

function useTheme() {
  const [s] = useSettings()
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = s.theme
    root.lang = s.lang
  }, [s.theme, s.lang])
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function Nav() {
  const { t } = useT()
  const db = useDb()
  const due = useMemo(() => reviewItems(db).active.filter((r) => isDue(r)).length, [db])
  const items = [
    { to: '/', label: t('navHome'), end: true },
    { to: '/library', label: t('navLibrary') },
    { to: '/review', label: t('navReview'), badge: due },
    { to: '/history', label: t('navHistory') },
    { to: '/settings', label: t('navSettings') },
  ]
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden>
            ∫
          </span>
          <span className="brand-name">Yotrain</span>
        </NavLink>
        <nav className="nav">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              {i.label}
              {'badge' in i && !!i.badge && <span className="nav-badge">{i.badge}</span>}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}

export default function App() {
  useTheme()
  const loaded = useDbLoaded()
  return (
    <HashRouter>
      <ScrollToTop />
      <Nav />
      <main className="main">
        {!loaded ? (
          <Loading />
        ) : (
          <Guard>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/library" element={<Library />} />
              <Route path="/exam/:examId" element={<ExamPage />} />
              <Route path="/practice/:examId/:num" element={<Practice />} />
              <Route path="/mock/:mockId" element={<Mock />} />
              <Route path="/review" element={<Review />} />
              <Route path="/history" element={<History />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
          </Guard>
        )}
      </main>
    </HashRouter>
  )
}
