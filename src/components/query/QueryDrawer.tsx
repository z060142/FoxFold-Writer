import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { useAppStore } from '@/store/useAppStore'
import {
  createIssue,
  listAllNodes,
  searchEntries,
} from '@/db/repositories'
import { summarizeSelected } from '@/ai/actions'
import type { Entry, StructuralNode } from '@/domain/types'

type Scope = 'all' | 'entries' | 'nodes' | 'drafts'

interface ResultItem {
  kind: 'entry' | 'node'
  id: string
  title: string
  preview: string
  raw: Entry | StructuralNode
}

export function QueryDrawer() {
  const { t } = useTranslation()
  const open = useAppStore((s) => s.queryDrawerOpen)
  const setOpen = useAppStore((s) => s.setQueryDrawerOpen)
  const setPage = useAppStore((s) => s.setPage)
  const openTab = useAppStore((s) => s.openTab)
  const setActiveNodeId = useAppStore((s) => s.setActiveNodeId)
  const pinEntry = useAppStore((s) => s.pinEntry)
  const contextEntryIds = useAppStore((s) => s.contextEntryIds)
  const setStatus = useAppStore((s) => s.setStatus)

  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<Scope>('all')
  const [results, setResults] = useState<ResultItem[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [summary, setSummary] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSearch() {
    setError(null)
    setSummary(null)
    setSelected(new Set())
    const items: ResultItem[] = []
    if (scope === 'all' || scope === 'entries') {
      const entries = await searchEntries(query)
      for (const e of entries) {
        items.push({
          kind: 'entry',
          id: e.id,
          title: `[${t(`entryType.${e.type}`)}] ${e.title}`,
          preview: e.body.slice(0, 200),
          raw: e,
        })
      }
    }
    if (scope === 'all' || scope === 'nodes') {
      const nodes = await listAllNodes()
      const q = query.trim().toLowerCase()
      const filtered = q ? nodes.filter((n) => n.title.toLowerCase().includes(q)) : nodes
      for (const n of filtered) {
        items.push({
          kind: 'node',
          id: n.id,
          title: `· ${n.title}`,
          preview: `${n.type} · ${n.status}`,
          raw: n,
        })
      }
    }
    setResults(items)
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function selectedItems(): ResultItem[] {
    return results.filter((r) => selected.has(r.id))
  }

  async function onSummarize() {
    setBusy(true)
    setError(null)
    try {
      const items = selectedItems()
      const entries = items
        .filter((r) => r.kind === 'entry')
        .map((r) => r.raw as Entry)
      if (entries.length === 0) {
        setError('No entries selected (only entries can be summarized).')
        return
      }
      const result = await summarizeSelected(entries, query)
      setSummary(result)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (message === 'NO_API_KEY') setError(t('errors.noApiKey'))
      else setError(t('errors.aiFailed', { message }))
    } finally {
      setBusy(false)
    }
  }

  function onOpen(item: ResultItem) {
    if (item.kind === 'entry') {
      setPage('setup')
      openTab(item.id)
      setOpen(false)
    } else {
      setPage('write')
      setActiveNodeId(item.id)
      setOpen(false)
    }
  }

  function onAddToContext() {
    for (const r of selectedItems()) {
      if (r.kind === 'entry') pinEntry(r.id)
    }
    setStatus(`✔ added ${selected.size} item(s) to writing context`)
  }

  async function onMarkIssue() {
    const items = selectedItems()
    const entryIds = items.filter((r) => r.kind === 'entry').map((r) => r.id)
    const nodeIds = items.filter((r) => r.kind === 'node').map((r) => r.id)
    await createIssue({
      title: query || '(untitled issue)',
      description: '',
      contextEntryIds: entryIds,
      contextNodeIds: nodeIds,
    })
    setStatus(`✔ issue created`)
  }

  return (
    <Drawer open={open} onOpenChange={setOpen} title={t('query.title')} width="w-[480px]">
      <div className="p-4 space-y-3">
        <input
          className="input"
          placeholder={t('query.placeholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void onSearch()
          }}
        />
        <div className="flex items-center gap-2 text-xs">
          <span className="label">{t('query.scope')}:</span>
          {(['all', 'entries', 'nodes'] as Scope[]).map((s) => (
            <label key={s} className="flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                name="scope"
                checked={scope === s}
                onChange={() => setScope(s)}
              />
              {t(`query.scopes.${s}`)}
            </label>
          ))}
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => void onSearch()}>
            {t('query.search')}
          </Button>
        </div>

        {error && (
          <div className="text-xs text-red-400 border border-red-900/50 bg-red-950/30 rounded px-2 py-1.5">
            {error}
          </div>
        )}

        <div>
          <div className="label mb-1">{t('query.results')}</div>
          {results.length === 0 ? (
            <div className="text-xs text-neutral-500">{t('query.noResults')}</div>
          ) : (
            <ul className="space-y-1.5">
              {results.map((r) => (
                <li
                  key={r.id}
                  className="card px-2.5 py-2 hover:border-neutral-700 cursor-pointer"
                  onClick={() => toggleSelect(r.id)}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={selected.has(r.id)}
                      onChange={() => toggleSelect(r.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{r.title}</div>
                      <div className="text-xs text-neutral-400 line-clamp-2">
                        {r.preview}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpen(r)
                      }}
                    >
                      {t('query.actions.open')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {selected.size > 0 && (
          <div className="border-t border-neutral-800 pt-3 space-y-2">
            <div className="text-xs text-neutral-400">
              {t('query.selected', { n: selected.size })}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" onClick={onAddToContext}>
                {t('query.actions.addToContext')}
              </Button>
              <Button size="sm" onClick={() => void onMarkIssue()}>
                {t('query.actions.markIssue')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={() => void onSummarize()}
              >
                {busy ? t('query.summaryRunning') : t('query.actions.summarize')}
              </Button>
            </div>
            {contextEntryIds.length > 0 && (
              <div className="text-xs text-neutral-500">
                Pinned in writing context: {contextEntryIds.length}
              </div>
            )}
          </div>
        )}

        {summary && (
          <div className="border-t border-neutral-800 pt-3">
            <div className="label mb-1">{t('query.summaryTitle')}</div>
            <pre className="card p-3 whitespace-pre-wrap text-sm leading-relaxed text-neutral-200 prose-cjk">
              {summary}
            </pre>
          </div>
        )}
      </div>
    </Drawer>
  )
}
