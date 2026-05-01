import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { QueryDrawer } from '@/components/query/QueryDrawer'
import { SetupPage } from '@/pages/SetupPage'
import { WritingPage } from '@/pages/WritingPage'
import { SettingsModal } from '@/pages/SettingsModal'
import { useAppStore } from '@/store/useAppStore'
import { getSettings } from '@/db/repositories'
import { seedIfEmpty } from '@/db/seed'
import { setLanguage } from '@/i18n'
import clsx from 'clsx'

export function App() {
  const { t } = useTranslation()
  const page = useAppStore((s) => s.page)
  const setPage = useAppStore((s) => s.setPage)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const setQueryDrawerOpen = useAppStore((s) => s.setQueryDrawerOpen)
  const status = useAppStore((s) => s.status)
  const setStatus = useAppStore((s) => s.setStatus)

  // Boot: ensure DB is seeded, then load settings to get the language preference.
  useEffect(() => {
    void (async () => {
      await seedIfEmpty()
      const s = await getSettings()
      setLanguage(s.language)
    })()
  }, [])

  // Status auto-clear
  useEffect(() => {
    if (!status) return
    const handle = window.setTimeout(() => setStatus(null), 3500)
    return () => window.clearTimeout(handle)
  }, [status, setStatus])

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <header className="flex items-center gap-3 border-b border-neutral-800 px-4 py-2">
        <div className="font-bold text-lg">{t('app.title')}</div>
        <div className="text-xs text-neutral-500 hidden sm:block">{t('app.tagline')}</div>
        <nav className="ml-6 flex gap-1">
          <button
            className={clsx('btn btn-ghost', page === 'setup' && 'bg-neutral-800 text-white')}
            onClick={() => setPage('setup')}
          >
            {t('nav.setup')}
          </button>
          <button
            className={clsx('btn btn-ghost', page === 'write' && 'bg-neutral-800 text-white')}
            onClick={() => setPage('write')}
          >
            {t('nav.write')}
          </button>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setQueryDrawerOpen(true)}>
            🔍 {t('query.title')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSettingsOpen(true)}>
            ⚙ {t('nav.settings')}
          </Button>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-hidden">
        {page === 'setup' ? <SetupPage /> : <WritingPage />}
      </main>

      <QueryDrawer />
      <SettingsModal />

      {status && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-neutral-800 border border-neutral-700 text-sm shadow-xl z-30 max-w-[80%] truncate"
        >
          {status}
        </div>
      )}
    </div>
  )
}
