import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import {
  ENTRY_TYPES,
  type Entry,
  type EntryType,
  type Status,
} from '@/domain/types'
import { deleteEntry, getEntry, updateEntry } from '@/db/repositories'
import { useAppStore } from '@/store/useAppStore'

const STATUSES: Status[] = [
  'planned',
  'in_progress',
  'stable',
  'needs_attention',
  'empty',
]

interface Props {
  entryId: string
}

export function EntryEditor({ entryId }: Props) {
  const { t } = useTranslation()
  const [entry, setEntry] = useState<Entry | null>(null)
  const [draft, setDraft] = useState<Entry | null>(null)
  const markDirty = useAppStore((s) => s.markTabDirty)
  const closeTab = useAppStore((s) => s.closeTab)
  const setStatus = useAppStore((s) => s.setStatus)

  useEffect(() => {
    let cancelled = false
    void getEntry(entryId).then((e) => {
      if (cancelled) return
      setEntry(e ?? null)
      setDraft(e ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [entryId])

  if (!draft || !entry) {
    return <div className="p-4 text-sm text-neutral-500">{t('common.loading')}</div>
  }

  const dirty = !sameEntry(entry, draft)

  function onChange<K extends keyof Entry>(key: K, value: Entry[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
    markDirty(entryId, true)
  }

  async function onSave() {
    if (!draft) return
    const updated = await updateEntry(draft.id, {
      title: draft.title,
      type: draft.type,
      body: draft.body,
      status: draft.status,
      tags: draft.tags,
      notes: draft.notes,
    })
    if (updated) {
      setEntry(updated)
      setDraft(updated)
      markDirty(entryId, false)
      setStatus(`✔ saved "${updated.title}"`)
    }
  }

  async function onDelete() {
    if (!entry) return
    if (!window.confirm(`Delete "${entry.title}"?`)) return
    await deleteEntry(entry.id)
    closeTab(entry.id)
    setStatus(`× deleted "${entry.title}"`)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-auto p-4 space-y-3">
        <div>
          <label className="label">{t('setup.fields.title')}</label>
          <input
            className="input mt-1"
            value={draft.title}
            onChange={(e) => onChange('title', e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t('setup.fields.type')}</label>
            <select
              className="input mt-1"
              value={draft.type}
              onChange={(e) => onChange('type', e.target.value as EntryType)}
            >
              {ENTRY_TYPES.map((tp) => (
                <option key={tp} value={tp}>
                  {t(`entryType.${tp}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t('setup.fields.status')}</label>
            <select
              className="input mt-1"
              value={draft.status}
              onChange={(e) => onChange('status', e.target.value as Status)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`status.${s}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label">{t('setup.fields.body')}</label>
          <textarea
            className="input mt-1 min-h-[200px] font-mono prose-cjk"
            value={draft.body}
            onChange={(e) => onChange('body', e.target.value)}
          />
        </div>
        <div>
          <label className="label">{t('setup.fields.tags')}</label>
          <input
            className="input mt-1"
            value={draft.tags.join(', ')}
            onChange={(e) =>
              onChange(
                'tags',
                e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean),
              )
            }
          />
        </div>
        <div>
          <label className="label">{t('setup.fields.notes')}</label>
          <textarea
            className="input mt-1 min-h-[60px]"
            value={draft.notes}
            onChange={(e) => onChange('notes', e.target.value)}
          />
        </div>
      </div>
      <footer className="flex items-center gap-2 border-t border-neutral-800 px-4 py-2">
        <Button variant="primary" onClick={onSave} disabled={!dirty}>
          {t('setup.tabs.save')}
        </Button>
        <Button onClick={() => closeTab(entryId)}>{t('setup.tabs.close')}</Button>
        <Button variant="danger" onClick={onDelete} className="ml-auto">
          {t('setup.tabs.delete')}
        </Button>
      </footer>
    </div>
  )
}

function sameEntry(a: Entry, b: Entry): boolean {
  return (
    a.title === b.title &&
    a.body === b.body &&
    a.type === b.type &&
    a.status === b.status &&
    a.notes === b.notes &&
    a.tags.length === b.tags.length &&
    a.tags.every((t, i) => t === b.tags[i])
  )
}
