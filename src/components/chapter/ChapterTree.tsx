import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { getDB } from '@/db/dexie'
import { createNode, deleteNode } from '@/db/repositories'
import { STATUS_COLORS, type StructuralNode } from '@/domain/types'

interface Props {
  activeId: string | null
  onSelect: (id: string) => void
}

export function ChapterTree({ activeId, onSelect }: Props) {
  const { t } = useTranslation()
  const nodes = useLiveQuery(async () => {
    const all = await getDB().nodes.toArray()
    return all.sort((a, b) => a.order - b.order)
  }, [])

  const tree = useMemo(() => buildTree(nodes ?? []), [nodes])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  // Auto-expand chapters by default once nodes load
  useEffect(() => {
    if (!nodes) return
    setExpanded((prev) => {
      if (prev.size > 0) return prev
      const next = new Set<string>()
      nodes.filter((n) => n.type === 'chapter').forEach((n) => next.add(n.id))
      return next
    })
  }, [nodes])

  async function addChapter() {
    const n = await createNode({
      type: 'chapter',
      title: t('write.addChapter').replace('+ ', ''),
      parentId: null,
      status: 'planned',
    })
    onSelect(n.id)
  }

  async function addScene(parentId: string) {
    const n = await createNode({
      type: 'scene',
      title: t('write.addScene').replace('+ ', ''),
      parentId,
      status: 'planned',
    })
    setExpanded((p) => new Set(p).add(parentId))
    onSelect(n.id)
  }

  async function remove(id: string) {
    await deleteNode(id)
    if (activeId === id) onSelect('')
  }

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between px-3 py-2 border-b border-neutral-800">
        <div className="text-sm font-semibold">{t('write.chaptersTitle')}</div>
        <button className="btn btn-ghost text-xs" onClick={addChapter}>
          {t('write.addChapter')}
        </button>
      </header>
      <ul className="flex-1 overflow-auto py-2">
        {tree.map((ch) => (
          <NodeRow
            key={ch.node.id}
            depth={0}
            node={ch.node}
            children={ch.children}
            activeId={activeId}
            expanded={expanded}
            onToggle={(id) =>
              setExpanded((p) => {
                const n = new Set(p)
                if (n.has(id)) n.delete(id)
                else n.add(id)
                return n
              })
            }
            onSelect={onSelect}
            onAddChild={addScene}
            onRemove={remove}
          />
        ))}
      </ul>
    </div>
  )
}

interface RowProps {
  node: StructuralNode
  children: TreeNode[]
  depth: number
  activeId: string | null
  expanded: Set<string>
  onToggle: (id: string) => void
  onSelect: (id: string) => void
  onAddChild: (parentId: string) => void
  onRemove: (id: string) => void
}

function NodeRow({
  node,
  children,
  depth,
  activeId,
  expanded,
  onToggle,
  onSelect,
  onAddChild,
  onRemove,
}: RowProps) {
  const isOpen = expanded.has(node.id)
  const hasChildren = children.length > 0
  return (
    <>
      <li
        className={clsx(
          'group flex items-center gap-1.5 pr-2 py-1 cursor-pointer hover:bg-neutral-800/50',
          activeId === node.id && 'bg-neutral-800',
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => onSelect(node.id)}
      >
        <button
          className="w-4 text-neutral-500 hover:text-neutral-200 text-xs"
          onClick={(e) => {
            e.stopPropagation()
            if (hasChildren || node.type === 'chapter') onToggle(node.id)
          }}
          aria-label={isOpen ? 'collapse' : 'expand'}
        >
          {hasChildren ? (isOpen ? '▾' : '▸') : node.type === 'chapter' ? '▸' : '·'}
        </button>
        <span
          className="inline-block h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: STATUS_COLORS[node.status] }}
          aria-label={`status: ${node.status}`}
        />
        <span className="flex-1 truncate text-sm">{node.title}</span>
        {node.type === 'chapter' && (
          <button
            className="opacity-0 group-hover:opacity-100 text-xs text-neutral-400 hover:text-neutral-100"
            onClick={(e) => {
              e.stopPropagation()
              onAddChild(node.id)
            }}
            aria-label="add scene"
          >
            +
          </button>
        )}
        <button
          className="opacity-0 group-hover:opacity-100 text-xs text-neutral-500 hover:text-red-400"
          onClick={(e) => {
            e.stopPropagation()
            if (window.confirm(`Delete "${node.title}"?`)) onRemove(node.id)
          }}
          aria-label="delete"
        >
          ✕
        </button>
      </li>
      {isOpen &&
        children.map((c) => (
          <NodeRow
            key={c.node.id}
            depth={depth + 1}
            node={c.node}
            children={c.children}
            activeId={activeId}
            expanded={expanded}
            onToggle={onToggle}
            onSelect={onSelect}
            onAddChild={onAddChild}
            onRemove={onRemove}
          />
        ))}
    </>
  )
}

interface TreeNode {
  node: StructuralNode
  children: TreeNode[]
}

function buildTree(nodes: StructuralNode[]): TreeNode[] {
  const byId = new Map<string, TreeNode>()
  nodes.forEach((n) => byId.set(n.id, { node: n, children: [] }))
  const roots: TreeNode[] = []
  nodes.forEach((n) => {
    const tn = byId.get(n.id)!
    if (n.parentId && byId.has(n.parentId)) {
      byId.get(n.parentId)!.children.push(tn)
    } else {
      roots.push(tn)
    }
  })
  const sortFn = (a: TreeNode, b: TreeNode) => a.node.order - b.node.order
  roots.sort(sortFn)
  byId.forEach((tn) => tn.children.sort(sortFn))
  return roots
}
