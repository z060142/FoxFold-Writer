import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { TabBar } from '@/components/ui/Tabs'
import { ProposalList } from '@/components/proposal/ProposalList'
import { EntryEditor } from '@/components/entry/EntryEditor'
import { useAppStore, type AIAction } from '@/store/useAppStore'
import { listEntries, createEntry, getEntry } from '@/db/repositories'
import {
  completeEntry,
  generateGraphLinks,
  rewriteEntry,
  splitIntoEntries,
} from '@/ai/actions'

const ACTIONS: { key: AIAction; tKey: string; descKey: string }[] = [
  { key: 'complete', tKey: 'setup.actions.complete', descKey: 'setup.actions.completeDesc' },
  { key: 'rewrite', tKey: 'setup.actions.rewrite', descKey: 'setup.actions.rewriteDesc' },
  { key: 'split', tKey: 'setup.actions.split', descKey: 'setup.actions.splitDesc' },
  { key: 'links', tKey: 'setup.actions.links', descKey: 'setup.actions.linksDesc' },
]

export function SetupPage() {
  const { t } = useTranslation()
  const rawInput = useAppStore((s) => s.rawInput)
  const setRawInput = useAppStore((s) => s.setRawInput)
  const selectedActions = useAppStore((s) => s.selectedActions)
  const toggleAction = useAppStore((s) => s.toggleAction)
  const targetEntryId = useAppStore((s) => s.targetEntryId)
  const setTargetEntryId = useAppStore((s) => s.setTargetEntryId)
  const openTabs = useAppStore((s) => s.openTabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const openTab = useAppStore((s) => s.openTab)
  const closeTab = useAppStore((s) => s.closeTab)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const setStatus = useAppStore((s) => s.setStatus)

  const entries = useLiveQuery(() => listEntries(), []) ?? []
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onGenerate() {
    if (selectedActions.size === 0) return
    setRunning(true)
    setError(null)
    try {
      const tasks: Promise<unknown>[] = []
      if (selectedActions.has('split') && rawInput.trim()) {
        tasks.push(splitIntoEntries(rawInput))
      }
      if (
        (selectedActions.has('complete') || selectedActions.has('rewrite')) &&
        targetEntryId
      ) {
        const target = await getEntry(targetEntryId)
        if (target) {
          if (selectedActions.has('complete')) tasks.push(completeEntry(target))
          if (selectedActions.has('rewrite')) tasks.push(rewriteEntry(target))
        }
      }
      if (selectedActions.has('links')) {
        tasks.push(generateGraphLinks())
      }
      await Promise.all(tasks)
      setStatus(`✔ ${tasks.length} AI action(s) ran. See pending proposals below.`)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (message === 'NO_API_KEY') {
        setError(t('errors.noApiKey'))
      } else {
        setError(t('errors.aiFailed', { message }))
      }
    } finally {
      setRunning(false)
    }
  }

  async function onNewEntry() {
    const e = await createEntry({
      type: 'scene_fragment',
      title: 'Untitled',
      status: 'planned',
      source: 'manual',
    })
    openTab(e.id)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="grid grid-cols-12 gap-3 p-3 flex-1 min-h-0">
        {/* Left: raw input */}
        <section className="col-span-4 card flex flex-col min-h-0">
          <header className="px-3 py-2 border-b border-neutral-800 text-sm font-semibold">
            {t('setup.rawInputLabel')}
          </header>
          <textarea
            className="input flex-1 min-h-0 m-3 font-mono prose-cjk"
            placeholder={t('setup.rawInputPlaceholder')}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
          />
        </section>

        {/* Middle: actions */}
        <section className="col-span-3 card flex flex-col min-h-0">
          <header className="px-3 py-2 border-b border-neutral-800 text-sm font-semibold">
            {t('setup.actions.title')}
          </header>
          <div className="p-3 space-y-2 flex-1 overflow-auto">
            {ACTIONS.map((a) => (
              <label
                key={a.key}
                className="flex items-start gap-2 cursor-pointer p-2 rounded hover:bg-neutral-800/60"
              >
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={selectedActions.has(a.key)}
                  onChange={() => toggleAction(a.key)}
                />
                <div className="flex-1">
                  <div className="text-sm font-medium">{t(a.tKey)}</div>
                  <div className="text-xs text-neutral-400">{t(a.descKey)}</div>
                </div>
              </label>
            ))}
            <div className="pt-2 border-t border-neutral-800">
              <label className="label">{t('setup.targetLabel')}</label>
              <select
                className="input mt-1"
                value={targetEntryId ?? ''}
                onChange={(e) => setTargetEntryId(e.target.value || null)}
              >
                <option value="">{t('setup.noTarget')}</option>
                {entries.map((e) => (
                  <option key={e.id} value={e.id}>
                    [{t(`entryType.${e.type}`)}] {e.title}
                  </option>
                ))}
              </select>
            </div>
            {error && (
              <div className="text-xs text-red-400 border border-red-900/50 bg-red-950/30 rounded px-2 py-1.5">
                {error}
              </div>
            )}
          </div>
          <footer className="border-t border-neutral-800 p-3">
            <Button
              variant="primary"
              className="w-full"
              disabled={running || selectedActions.size === 0}
              onClick={onGenerate}
            >
              {running ? t('common.loading') : t('setup.actions.generate')}
            </Button>
          </footer>
        </section>

        {/* Right: open entry tabs */}
        <section className="col-span-5 card flex flex-col min-h-0">
          <TabBar
            tabs={openTabs.map((tab) => {
              const e = entries.find((x) => x.id === tab.id)
              return {
                id: tab.id,
                label: e?.title ?? '(missing)',
                dirty: tab.isDirty,
              }
            })}
            active={activeTabId}
            onSelect={(id) => setActiveTab(id)}
            onClose={(id) => closeTab(id)}
            trailing={
              <Button size="sm" variant="ghost" onClick={onNewEntry}>
                {t('setup.tabs.newEntry')}
              </Button>
            }
          />
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTabId ? (
              <EntryEditor key={activeTabId} entryId={activeTabId} />
            ) : (
              <div className="p-4 text-sm text-neutral-500">{t('setup.tabs.empty')}</div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom: proposal queue */}
      <section className="card mx-3 mb-3 flex-shrink-0">
        <header className="px-3 py-2 border-b border-neutral-800 text-sm font-semibold flex items-center gap-2">
          {t('setup.proposals.title')}
        </header>
        <div className="max-h-[36vh] overflow-auto">
          <ProposalList />
        </div>
      </section>
    </div>
  )
}
