import React from 'react'
import ReactDOM from 'react-dom/client'
import 'katex/dist/katex.min.css'
import './styles.css'
import App from './App'
import { actions, getDb, initDb } from './store'

initDb()
if (import.meta.env.DEV) Object.assign(window, { __yt: { actions, getDb } })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
