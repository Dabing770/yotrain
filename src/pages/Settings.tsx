import { useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { LANG_NAMES, useT, type Lang } from '../i18n'
import { actions, getDb, useSettings, type Db } from '../store'
import { Segmented } from '../components/ui'
import { testConnection, testVision } from '../lib/deepseek'
import { getSyncState, gistUrl, mergeDb, onSyncState, syncNow } from '../lib/sync'
import { fmtDate, fmtDay } from '../lib/format'
import { coach } from '../lib/coach'
import { clearPrompts } from '../lib/weakness'
import PracticePrompt from '../components/PracticePrompt'
import { useExamSchedule } from '../components/ExamCountdown'
import { localDate } from '../lib/calendar'

const MODELS = ['deepseek-chat', 'deepseek-reasoner']

export default function Settings() {
  const { t, lang } = useT()
  const [s, update] = useSettings()
  const sync = useSyncExternalStore(onSyncState, getSyncState)
  const [showToken, setShowToken] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [test, setTest] = useState<{ state: 'idle' | 'busy' | 'ok' | 'fail'; msg?: string }>({ state: 'idle' })
  const [dataMsg, setDataMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const customModel = !MODELS.includes(s.model)
  const { upcoming } = useExamSchedule()
  // a chosen exam that has passed or was deleted shows as the automatic choice, which it falls back to
  const homeExam = s.homeExam === 'none' || upcoming.some((e) => e.id === s.homeExam) ? s.homeExam : ''

  const [vtest, setVtest] = useState<{ state: 'idle' | 'busy' | 'ok' | 'fail'; msg?: string }>({ state: 'idle' })
  const runTest = async () => {
    setTest({ state: 'busy' })
    setVtest({ state: 'idle' })
    try {
      const r = await testConnection(s)
      setTest({ state: 'ok', msg: `${s.model}: “${r.slice(0, 40)}”` })
    } catch (e) {
      setTest({ state: 'fail', msg: String((e as Error).message || e) })
      return
    }
    if (!s.visionModel.trim()) return
    // the picture model is separate: check that it really reads pictures (a small red square)
    setVtest({ state: 'busy' })
    try {
      const r = await testVision(s)
      setVtest(/red/i.test(r) ? { state: 'ok', msg: `${s.visionModel}: “${r.slice(0, 30)}”` } : { state: 'fail', msg: `${s.visionModel}: “${r.slice(0, 60)}”` })
    } catch (e) {
      setVtest({ state: 'fail', msg: String((e as Error).message || e) })
    }
  }

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ app: 'yotrain', version: 1, exportedAt: new Date().toISOString(), db: getDb() }, null, 1)], {
      type: 'application/json',
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `yotrain-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importData = async (file: File) => {
    try {
      const j = JSON.parse(await file.text())
      const db = (j.app === 'yotrain' ? j.db : j) as Partial<Db>
      if (!Array.isArray(db.attempts) || !Array.isArray(db.mocks)) throw new Error()
      // Merge rather than replace, so that synced devices agree afterwards.
      actions.replaceAll(mergeDb(getDb(), db))
      setDataMsg(t('importOk'))
    } catch {
      setDataMsg(t('importFail'))
    }
  }

  return (
    <div className="settings">
      <header className="page-head">
        <h1>{t('setTitle')}</h1>
      </header>

      <section className="card settings-group">
        <div className="setting">
          <span className="setting-label">{t('setLang')}</span>
          <Segmented<Lang>
            value={s.lang}
            onChange={(lang) => update({ lang })}
            options={(Object.keys(LANG_NAMES) as Lang[]).map((l) => ({ value: l, label: LANG_NAMES[l] }))}
          />
        </div>
        <div className="setting">
          <span className="setting-label">{t('setTheme')}</span>
          <Segmented
            value={s.theme}
            onChange={(theme) => update({ theme })}
            options={[
              { value: 'system', label: t('themeSystem') },
              { value: 'light', label: t('themeLight') },
              { value: 'dark', label: t('themeDark') },
            ]}
          />
        </div>
        <div className="setting col">
          <label className="setting-label" htmlFor="home-exam">
            {t('setHomeExam')}
          </label>
          <select id="home-exam" value={homeExam} onChange={(e) => update({ homeExam: e.target.value })}>
            <option value="">{t('homeExamNext')}</option>
            {upcoming.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {fmtDay(+localDate(e.date), lang)}
              </option>
            ))}
            <option value="none">{t('homeExamNone')}</option>
          </select>
          <p className="muted small">
            {upcoming.length ? t('homeExamHelp') : t('homeExamEmpty')} <Link to="/calendar">{t('homeExamCalendar')} →</Link>
          </p>
        </div>
        <div className="setting col">
          <label className="check">
            <input type="checkbox" checked={s.askAway} onChange={(e) => update({ askAway: e.target.checked })} /> {t('setAskAway')}
          </label>
          <p className="muted small">{t('setAskAwayHelp')}</p>
        </div>
      </section>

      <h2 className="group-title">{t('setAI')}</h2>
      <section className="card settings-group">
        <div className="setting col">
          <label className="setting-label" htmlFor="apikey">
            {t('apiKey')}
          </label>
          <div className="input-row">
            <input
              id="apikey"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-…"
              value={s.apiKey}
              onChange={(e) => update({ apiKey: e.target.value.trim() })}
            />
            <button className="btn ghost small" onClick={() => setShowKey(!showKey)}>
              {showKey ? t('hide') : t('show')}
            </button>
          </div>
          <p className="muted small">
            {t('apiKeyHelp')}{' '}
            <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">
              {t('getKey')} ↗
            </a>
          </p>
        </div>
        <div className="setting col">
          <label className="setting-label" htmlFor="model">
            {t('model')}
          </label>
          <div className="input-row">
            <select
              id="model"
              value={customModel ? '__custom' : s.model}
              onChange={(e) => update({ model: e.target.value === '__custom' ? '' : e.target.value })}
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="__custom">…</option>
            </select>
            {customModel && <input value={s.model} placeholder="model id" onChange={(e) => update({ model: e.target.value.trim() })} />}
          </div>
          <p className="muted small">{t('modelHelp')}</p>
        </div>
        <div className="setting col">
          <label className="setting-label" htmlFor="vision-model">
            {t('visionModel')}
          </label>
          <input
            id="vision-model"
            value={s.visionModel}
            placeholder={t('visionOff')}
            onChange={(e) => update({ visionModel: e.target.value.trim() })}
          />
          <p className="muted small">{t('visionHelp')}</p>
        </div>
        <div className="setting col">
          <label className="setting-label" htmlFor="baseurl">
            {t('baseUrl')}
          </label>
          <input id="baseurl" value={s.baseUrl} onChange={(e) => update({ baseUrl: e.target.value.trim() })} />
        </div>
        <div className="setting">
          <span className="setting-label">{t('feedbackLang')}</span>
          <select value={s.feedbackLang} onChange={(e) => update({ feedbackLang: e.target.value as Lang | 'ui' })}>
            <option value="ui">{t('sameAsUi')}</option>
            {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </select>
        </div>
        <div className="setting">
          <button className="btn" onClick={runTest} disabled={!s.apiKey || test.state === 'busy'}>
            {test.state === 'busy' ? <span className="spinner" /> : null} {t('testKey')}
          </button>
          {test.state === 'ok' && <span className="ok small">✓ {t('testOk')} · {test.msg}</span>}
          {test.state === 'fail' && <span className="warn small">{t('testFail')}: {test.msg}</span>}
          {vtest.state === 'busy' && <span className="muted small"><span className="spinner" /> {t('visionTesting')}</span>}
          {vtest.state === 'ok' && <span className="ok small">✓ {t('visionOk')} · {vtest.msg}</span>}
          {vtest.state === 'fail' && <span className="warn small">{t('visionFail')}: {vtest.msg}</span>}
        </div>
      </section>

      <PracticePrompt />

      <h2 className="group-title">{t('setSync')}</h2>
      <section className="card settings-group">
        <p className="muted small">{t('syncHelp')}</p>
        <ol className="small sync-steps">
          <li>
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
              {t('syncStep1')} ↗
            </a>
          </li>
          <li>{t('syncStep2')}</li>
          <li>{t('syncStep3')}</li>
        </ol>
        <div className="setting col">
          <label className="setting-label" htmlFor="sync-token">
            {t('syncToken')}
          </label>
          <div className="input-row">
            <input
              id="sync-token"
              type={showToken ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              placeholder="github_pat_…"
              value={s.syncToken}
              onChange={(e) => update({ syncToken: e.target.value.trim() })}
            />
            <button className="btn ghost small" onClick={() => setShowToken(!showToken)}>
              {showToken ? t('hide') : t('show')}
            </button>
          </div>
        </div>
        <div className="setting">
          <label className="check">
            <input type="checkbox" checked={s.syncAuto} onChange={(e) => update({ syncAuto: e.target.checked })} /> {t('syncAuto')}
          </label>
        </div>
        <div className="setting wrap">
          <button className="btn" disabled={!s.syncToken || sync.status === 'syncing'} onClick={() => syncNow().catch(() => {})}>
            {sync.status === 'syncing' ? <span className="spinner" /> : '⇅'} {t('syncNow')}
          </button>
          {sync.status === 'error' && (
            <span className="warn small">
              {/^GitHub 401/.test(sync.error ?? '')
                ? t('syncBadToken')
                : /^GitHub (403|404)/.test(sync.error ?? '')
                  ? t('syncNoScope')
                  : /fetch|network/i.test(sync.error ?? '')
                    ? t('syncOffline')
                    : sync.error}
            </span>
          )}
          {sync.status !== 'error' && s.lastSyncAt > 0 && (
            <span className="ok small">
              ✓ {t('syncLast')} {fmtDate(s.lastSyncAt, lang)}
            </span>
          )}
          {gistUrl() && (
            <a className="small" href={gistUrl()!} target="_blank" rel="noreferrer">
              Gist ↗
            </a>
          )}
          {s.syncToken && (
            <button
              className="btn ghost small"
              onClick={() => {
                if (confirm(t('syncDisconnectConfirm'))) update({ syncToken: '', syncGistId: '', lastSyncAt: 0 })
              }}
            >
              {t('syncDisconnect')}
            </button>
          )}
        </div>
        <p className="muted small">{t('syncPrivacy')}</p>
      </section>

      <h2 className="group-title">{t('setData')}</h2>
      <section className="card settings-group">
        <p className="muted small">{t('dataHelp')}</p>
        <div className="setting wrap">
          <button className="btn" onClick={exportData}>
            {t('exportData')}
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            {t('importData')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importData(f)
              e.target.value = ''
            }}
          />
          <button
            className="btn danger"
            onClick={async () => {
              if (confirm(t('clearDataConfirm'))) {
                await actions.clearAll()
                clearPrompts()
                coach.clear()
                setDataMsg(t('cleared'))
              }
            }}
          >
            {t('clearData')}
          </button>
          {dataMsg && <span className="muted small">{dataMsg}</span>}
        </div>
      </section>

      <h2 className="group-title">{t('about')}</h2>
      <section className="card settings-group">
        <p className="small">{t('aboutText')}</p>
        {/* From Uiverse.io by vaibhavchandranv - https://uiverse.io/vaibhavchandranv/serious-mule-45
            MIT License, Copyright (c) vaibhavchandranv (vaibhav chandra) */}
        <a
          className="gh-star"
          href="https://github.com/Dabing770/yotrain"
          target="_blank"
          rel="noreferrer"
        >
          <span className="gh-star-text">{t('starGithub')}</span>
          <svg
            aria-hidden="true"
            fill="currentColor"
            viewBox="0 0 47.94 47.94"
            xmlns="http://www.w3.org/2000/svg"
            width="20px"
            height="20px"
            className="gh-star-icon"
          >
            <path d="M26.285,2.486l5.407,10.956c0.376,0.762,1.103,1.29,1.944,1.412l12.091,1.757 c2.118,0.308,2.963,2.91,1.431,4.403l-8.749,8.528c-0.608,0.593-0.886,1.448-0.742,2.285l2.065,12.042 c0.362,2.109-1.852,3.717-3.746,2.722l-10.814-5.685c-0.752-0.395-1.651-0.395-2.403,0l-10.814,5.685 c-1.894,0.996-4.108-0.613-3.746-2.722l2.065-12.042c0.144-0.837-0.134-1.692-0.742-2.285l-8.749-8.528 c-1.532-1.494-0.687-4.096,1.431-4.403l12.091-1.757c0.841-0.122,1.568-0.65,1.944-1.412l5.407-10.956 C22.602,0.567,25.338,0.567,26.285,2.486z" />
          </svg>
        </a>
      </section>
    </div>
  )
}
