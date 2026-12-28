import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useT } from './i18n'
import { useMemo } from 'react'
import { getDb, getSettings, updateSettings, useDbLoaded, useSettings } from './store'
import { SUBJECTS, SUBJECT_NAME, SUBJECT_SHORT, subjectOf, useSubject, useSubjectDb } from './subjects'
import { wrongItems } from './lib/review'
import { Loading, Segmented } from './components/ui'
import Icon, { type IconName } from './components/Icon'
import { StreakChip } from './components/Streak'
import { TodayChip } from './components/TodayChip'
import AwayDialog from './components/AwayDialog'
import { useThumb } from './lib/useThumb'
import Home from './pages/Home'
import Calendar from './pages/Calendar'
import Library from './pages/Library'
import ExamPage from './pages/ExamPage'
import History from './pages/History'
import Progress from './pages/Progress'
import Review from './pages/Review'
import Settings from './pages/Settings'
import Quiz, { QuizSetPage } from './pages/Quiz'
import { quizSubject } from './lib/quiz'
import { openBook, useOpenPage } from './lib/book'

// The editor (MathQuill + MathJax) is heavy: load it only on answer pages.
const Practice = lazy(() => import('./pages/Practice'))
const Mock = lazy(() => import('./pages/Mock'))
// Every lesson brings its own experiment, and nobody else needs them.
const Sim = lazy(() => import('./pages/Sim'))
const SimLesson = lazy(() => import('./pages/SimLesson'))
// The reader brings pdf.js along: only when a page of the book is opened.
const BookReader = lazy(() => import('./components/BookReader'))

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
          <button className="btn" aria-label="Reload" onClick={() => location.reload()}>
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
    root.dataset.subject = s.subject
    root.lang = s.lang
  }, [s.theme, s.lang, s.subject])
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

/** Opening an exam, a question, a mock or a multiple-choice set of the other subject switches the site to that subject. */
function FollowSubject() {
  const { pathname } = useLocation()
  const loaded = useDbLoaded()
  useEffect(() => {
    const [, page, id] = pathname.split('/')
    const examId = page === 'mock' ? getDb().mocks.find((m) => m.id === id)?.examId : page === 'exam' || page === 'practice' ? id : undefined
    const quiz = page === 'quiz' ? getDb().quizzes[id ?? ''] : undefined
    if (page === 'sim') updateSettings({ subject: 'fy' })
    else if (quiz) updateSettings({ subject: quizSubject(quiz) })
    // multiple choice has no Book of Proof
    else if (page === 'quiz' && getDb().quizzes && getSettings().subject === 'bop') updateSettings({ subject: 'ma' })
    else if (examId) updateSettings({ subject: subjectOf(examId) })
  }, [pathname, loaded])
  return null
}

function SubjectSwitch() {
  const { t, lang } = useT()
  const subject = useSubject()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <div className="subject-switch" aria-label={t('subject')}>
      <Segmented
        value={subject}
        options={SUBJECTS.map((s) => ({ value: s, label: SUBJECT_SHORT[s][lang] === SUBJECT_NAME[s][lang] ? SUBJECT_NAME[s][lang] : <span title={SUBJECT_NAME[s][lang]}>{SUBJECT_SHORT[s][lang]}</span> }))}
        onChange={(s) => {
          if (s === subject) return
          updateSettings({ subject: s })
          // these pages belong to one subject (and the library's filters too): start from the other one's library
          if (/^\/(exam|practice|mock|library|sim)/.test(pathname)) navigate('/library')
          else if (pathname.startsWith('/quiz')) navigate(s === 'bop' ? '/library' : '/quiz')
        }}
      />
    </div>
  )
}

function Nav() {
  const { t, lang } = useT()
  const { pathname } = useLocation()
  const db = useSubjectDb()
  const subject = useSubject()
  const wrongCount = useMemo(() => wrongItems(db).length, [db])
  const items: { to: string; icon: IconName; label: string; end?: boolean; badge?: number }[] = [
    { to: '/', icon: 'home', label: t('navHome'), end: true },
    { to: '/library', icon: 'library', label: t('navLibrary') },
    // multiple choice is written for the exam
    ...(subject === 'bop' ? [] : [{ to: '/quiz', icon: 'choice' as const, label: t('navQuiz') }]),
    { to: '/review', icon: 'wrong', label: t('navReview'), badge: wrongCount },
    { to: '/progress', icon: 'trend', label: t('navProgress') },
    { to: '/history', icon: 'chart', label: t('navHistory') },
    { to: '/settings', icon: 'settings', label: t('navSettings') },
  ]
  const loaded = useDbLoaded()
  const nav = useRef<HTMLElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  useThumb(nav, thumb, 'a.active', `${pathname} ${lang} ${wrongCount} ${subject}`)
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <NavLink to="/" end className="brand" aria-label="Yotrain" />
        <nav className="nav" ref={nav}>
          <span className="nav-thumb" ref={thumb} aria-hidden />
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} title={i.label} className={({ isActive }) => (isActive || (i.to === '/library' && pathname === '/sim') ? 'active' : '')}>
              <Icon name={i.icon} />
              <span className="nav-label">{i.label}</span>
              {!!i.badge && <span className="nav-badge">{i.badge}</span>}
            </NavLink>
          ))}
        </nav>
        {loaded && (
          <div className="top-chips">
            <TodayChip />
            <StreakChip />
          </div>
        )}
        <SubjectSwitch />
      </div>
    </header>
  )
}

function Book() {
  const page = useOpenPage()
  const { pathname } = useLocation()
  // leaving the page of the site leaves the book too
  useEffect(() => () => openBook(null), [pathname])
  if (page === null) return null
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={null}>
        <BookReader page={page} />
      </Suspense>
    </ErrorBoundary>
  )
}

export default function App() {
  useTheme()
  const loaded = useDbLoaded()
  return (
    <HashRouter>
      <ScrollToTop />
      <FollowSubject />
      <Nav />
      <main className="main">
        {!loaded ? (
          <Loading />
        ) : (
          <Guard>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/library" element={<Library />} />
              <Route path="/exam/:examId" element={<ExamPage />} />
              <Route path="/practice/:examId/:num" element={<Practice />} />
              <Route path="/mock/:mockId" element={<Mock />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/quiz/:id" element={<QuizSetPage />} />
              <Route path="/sim" element={<Sim />} />
              <Route path="/sim/:module/:lesson/:step?" element={<SimLesson />} />
              <Route path="/review" element={<Review />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/history" element={<History />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
          </Guard>
        )}
      </main>
      <Book />
      {loaded && <AwayDialog />}
    </HashRouter>
  )
}
