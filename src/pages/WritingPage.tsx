import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ChapterTree } from '@/components/chapter/ChapterTree'
import { Editor } from '@/components/editor/Editor'
import { MapLegend, StateMap } from '@/components/map/StateMap'
import { Button } from '@/components/ui/Button'
import { useAppStore } from '@/store/useAppStore'
import {
  getDraftForNode,
  listAllNodes,
  listEntries,
  listRegions,
  listRelationsFor,
  upsertDraft,
} from '@/db/repositories'
import { getDB } from '@/db/dexie'
import { countAllFromRich } from '@/domain/countText'
import type { MapType, Status, StructuralNode } from '@/domain/types'

export function WritingPage() {
  const { t } = useTranslation()
  const activeNodeId = useAppStore((s) => s.activeNodeId)
  const setActiveNodeId = useAppStore((s) => s.setActiveNodeId)
  const rightMapType = useAppStore((s) => s.rightMapType)
  const setRightMapType = useAppStore((s) => s.setRightMapType)

  const [content, setContent] = useState('')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const saveTimer = useRef<number | null>(null)

  const allNodesRaw = useLiveQuery(() => listAllNodes(), [])
  const allRegionsRaw = useLiveQuery(() => listRegions(), [])
  const allEntriesRaw = useLiveQuery(() => listEntries(), [])
  const allNodes = useMemo(() => allNodesRaw ?? [], [allNodesRaw])
  const allRegions = useMemo(() => allRegionsRaw ?? [], [allRegionsRaw])
  const allEntries = useMemo(() => allEntriesRaw ?? [], [allEntriesRaw])
  const activeNode = useMemo(
    () => allNodes.find((n) => n.id === activeNodeId) ?? null,
    [allNodes, activeNodeId],
  )

  // Load draft when activeNode changes
  useEffect(() => {
    let cancelled = false
    if (!activeNodeId) {
      setContent('')
      return
    }
    void getDraftForNode(activeNodeId).then((d) => {
      if (cancelled) return
      setContent(d?.content ?? '')
      setSavedAt(d?.updatedAt ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [activeNodeId])

  // Debounced save on edit
  useEffect(() => {
    if (!activeNodeId) return
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    setSaving(true)
    saveTimer.current = window.setTimeout(async () => {
      const d = await upsertDraft(activeNodeId, content)
      setSavedAt(d.updatedAt)
      setSaving(false)
    }, 600)
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
    }
    // We intentionally do NOT depend on `activeNodeId` to avoid double-saving
    // on switch — the load effect handles that boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content])

  const counts = useMemo(() => countAllFromRich(content), [content])

  // Filter regions by current right-map type, scoped if we're showing a chapter
  const mapRegions = useMemo(() => {
    if (rightMapType !== 'chapter') {
      return allRegions.filter((r) => r.mapType === rightMapType)
    }
    // Find the parent (chapter) of the active node, then show its child regions.
    const chapter = activeNode ? findChapterFor(activeNode, allNodes) : null
    if (!chapter || !chapter.mapRegionId) {
      return allRegions.filter((r) => r.mapType === 'chapter')
    }
    return allRegions.filter((r) => r.mapType === 'chapter' && r.parentRegionId === chapter.mapRegionId)
  }, [allRegions, rightMapType, activeNode, allNodes])

  const [relatedEntries, setRelatedEntries] = useState<typeof allEntries>([])
  useEffect(() => {
    if (!activeNodeId) {
      setRelatedEntries([])
      return
    }
    void (async () => {
      const rels = await listRelationsFor(activeNodeId)
      const ids = new Set<string>()
      for (const r of rels) {
        if (r.fromType === 'entry') ids.add(r.fromId)
        if (r.toType === 'entry') ids.add(r.toId)
      }
      setRelatedEntries(allEntries.filter((e) => ids.has(e.id)))
    })()
  }, [activeNodeId, allEntries])

  return (
    <div className="grid grid-cols-12 gap-3 p-3 h-full">
      {/* Left: chapter tree */}
      <aside className="col-span-2 card min-h-0">
        <ChapterTree activeId={activeNodeId} onSelect={(id) => setActiveNodeId(id || null)} />
      </aside>

      {/* Center: editor */}
      <main className="col-span-7 card flex flex-col min-h-0">
        <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-2 text-sm">
          <div className="font-semibold truncate">
            {activeNode ? activeNode.title : '—'}
          </div>
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <span>
              {t('write.wordCount', { cjk: counts.cjkChars, words: counts.words })}
            </span>
            <span>
              {saving
                ? t('write.saving')
                : savedAt
                  ? t('write.savedAt', {
                      time: new Date(savedAt).toLocaleTimeString(),
                    })
                  : ''}
            </span>
          </div>
        </header>
        {activeNodeId ? (
          <Editor content={content} onChange={setContent} />
        ) : (
          <div className="flex-1 grid place-items-center text-sm text-neutral-500 px-6 text-center">
            {t('write.noNode')}
          </div>
        )}
      </main>

      {/* Right: map + related */}
      <aside className="col-span-3 card flex flex-col min-h-0">
        <header className="border-b border-neutral-800 px-3 py-2">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-semibold">{t('write.rightPanel.title')}</div>
            <div className="text-xs text-neutral-400">
              {t(`write.rightPanel.${rightMapType}`)}
            </div>
          </div>
          <div className="flex gap-1">
            {(['chapter', 'work', 'material'] as MapType[]).map((m) => (
              <Button
                key={m}
                size="sm"
                variant={rightMapType === m ? 'primary' : 'ghost'}
                onClick={() => setRightMapType(m)}
              >
                {t(`write.rightPanel.${m}`)}
              </Button>
            ))}
          </div>
        </header>
        <div className="p-3 space-y-3 flex-1 overflow-auto">
          <StateMap
            type={rightMapType}
            regions={mapRegions}
            onRegionClick={(r) => {
              // Click on region → if chapter map, find the node attached to it
              const linked = allNodes.find((n) => n.mapRegionId === r.id)
              if (linked) setActiveNodeId(linked.id)
            }}
          />
          <MapLegend
            labels={
              {
                empty: t('status.empty'),
                planned: t('status.planned'),
                in_progress: t('status.in_progress'),
                stable: t('status.stable'),
                needs_attention: t('status.needs_attention'),
              } as Record<Status, string>
            }
          />
          <div>
            <div className="label mb-2">{t('write.rightPanel.relatedEntries')}</div>
            {relatedEntries.length === 0 ? (
              <div className="text-xs text-neutral-500">
                {t('write.rightPanel.noRelated')}
              </div>
            ) : (
              <ul className="space-y-1.5">
                {relatedEntries.map((e) => (
                  <li
                    key={e.id}
                    className="text-sm text-neutral-200 hover:text-blue-300 cursor-pointer truncate"
                    onClick={() => {
                      // Hand off to Setup page for editing
                      const s = useAppStore.getState()
                      s.setPage('setup')
                      s.openTab(e.id)
                    }}
                  >
                    [{t(`entryType.${e.type}`)}] {e.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}

function findChapterFor(
  node: StructuralNode,
  all: StructuralNode[],
): StructuralNode | null {
  let cur: StructuralNode | null = node
  while (cur && cur.type !== 'chapter') {
    cur = all.find((n) => n.id === cur!.parentId) ?? null
  }
  return cur
}

// Silence unused warning until we surface DB stats elsewhere
void getDB
