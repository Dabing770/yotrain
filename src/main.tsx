import './lib/noStorage' // before anything that reads it
import React from 'react'
import ReactDOM from 'react-dom/client'
import 'katex/dist/katex.min.css'
import './styles.css'
import './calendar.css'
import App from './App'
import { actions, getDb, initDb } from './store'
import { mergeDb, startAutoSync, syncNow } from './lib/sync'
import { startStreak } from './lib/streak'
import { startStudyLog } from './lib/studylog'
import { startAway } from './lib/away'

initDb()
  .then(() => {
    startStudyLog()
    startAway()
  })
  .then(startStreak)
  .then(startAutoSync)
// Increase the material's opacity once content scrolls underneath.
const markScrolled = () => document.documentElement.toggleAttribute('data-scrolled', window.scrollY > 2)
window.addEventListener('scroll', markScrolled, { passive: true })
markScrolled()

if (import.meta.env.DEV) Object.assign(window, { __yt: { actions, getDb, mergeDb, syncNow } })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
