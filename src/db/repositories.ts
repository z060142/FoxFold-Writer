// Repository layer — UI MUST go through these instead of touching Dexie directly.
// Keeps the surface small, easy to test, easy to swap storage later.

import { getDB } from './dexie'
import { idFor } from '@/domain/ids'
import { countAllFromRich } from '@/domain/countText'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type DraftText,
  type Entry,
  type EntryType,
  type ID,
  type MapRegion,
  type MapType,
  type Proposal,
  type ProposalKind,
  type ProposalPayload,
  type Relation,
  type Status,
  type StructuralNode,
  type UnresolvedIssue,
} from '@/domain/types'

const now = () => Date.now()

// ----- Settings -----

export async function getSettings(): Promise<AppSettings> {
  const s = await getDB().settings.get('singleton')
  if (s) return s
  await getDB().settings.put(DEFAULT_SETTINGS)
  return DEFAULT_SETTINGS
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id'>>,
): Promise<AppSettings> {
  const cur = await getSettings()
  const next: AppSettings = {
    ...cur,
    ...patch,
    ai: { ...cur.ai, ...(patch.ai ?? {}) },
    id: 'singleton',
  }
  await getDB().settings.put(next)
  return next
}

// ----- Entries -----

export interface CreateEntryInput {
  type: EntryType
  title: string
  body?: string
  status?: Status
  source?: Entry['source']
  tags?: string[]
  notes?: string
}

export async function createEntry(input: CreateEntryInput): Promise<Entry> {
  const e: Entry = {
    id: idFor.entry(),
    type: input.type,
    title: input.title,
    body: input.body ?? '',
    status: input.status ?? 'planned',
    source: input.source ?? 'manual',
    tags: input.tags ?? [],
    notes: input.notes ?? '',
    createdAt: now(),
    updatedAt: now(),
  }
  await getDB().entries.put(e)
  return e
}

export async function updateEntry(
  id: ID,
  patch: Partial<Omit<Entry, 'id' | 'createdAt'>>,
): Promise<Entry | null> {
  const e = await getDB().entries.get(id)
  if (!e) return null
  const next: Entry = { ...e, ...patch, id: e.id, createdAt: e.createdAt, updatedAt: now() }
  await getDB().entries.put(next)
  return next
}

export async function deleteEntry(id: ID): Promise<void> {
  await getDB().entries.delete(id)
}

export async function getEntry(id: ID): Promise<Entry | undefined> {
  return getDB().entries.get(id)
}

export async function listEntries(): Promise<Entry[]> {
  return getDB().entries.orderBy('updatedAt').reverse().toArray()
}

export async function searchEntries(query: string): Promise<Entry[]> {
  const q = query.trim().toLowerCase()
  if (!q) return listEntries()
  const all = await listEntries()
  return all.filter((e) => {
    return (
      e.title.toLowerCase().includes(q) ||
      e.body.toLowerCase().includes(q) ||
      e.tags.some((t) => t.toLowerCase().includes(q)) ||
      e.notes.toLowerCase().includes(q)
    )
  })
}

// ----- Nodes -----

export interface CreateNodeInput {
  type: StructuralNode['type']
  parentId?: ID | null
  title: string
  order?: number
  status?: Status
  mapRegionId?: ID | null
}

export async function createNode(input: CreateNodeInput): Promise<StructuralNode> {
  const siblings = await listNodes(input.parentId ?? null)
  const order = input.order ?? siblings.length
  const n: StructuralNode = {
    id: idFor.node(),
    type: input.type,
    parentId: input.parentId ?? null,
    title: input.title,
    order,
    status: input.status ?? 'planned',
    mapRegionId: input.mapRegionId ?? null,
  }
  await getDB().nodes.put(n)
  return n
}

export async function updateNode(
  id: ID,
  patch: Partial<Omit<StructuralNode, 'id'>>,
): Promise<StructuralNode | null> {
  const n = await getDB().nodes.get(id)
  if (!n) return null
  const next: StructuralNode = { ...n, ...patch, id: n.id }
  await getDB().nodes.put(next)
  return next
}

export async function deleteNode(id: ID): Promise<void> {
  // Cascade: delete drafts under this node, and recursively child nodes.
  const children = await getDB().nodes.where('parentId').equals(id).toArray()
  for (const c of children) await deleteNode(c.id)
  const drafts = await getDB().drafts.where('nodeId').equals(id).toArray()
  await getDB().drafts.bulkDelete(drafts.map((d) => d.id))
  await getDB().nodes.delete(id)
}

export async function listNodes(parentId: ID | null = null): Promise<StructuralNode[]> {
  // Dexie cannot index null directly, so for top-level nodes we scan and filter.
  if (parentId === null) {
    const everything = await getDB().nodes.toArray()
    return everything.filter((n) => n.parentId === null).sort((a, b) => a.order - b.order)
  }
  const children = await getDB().nodes.where('parentId').equals(parentId).toArray()
  return children.sort((a, b) => a.order - b.order)
}

export async function listAllNodes(): Promise<StructuralNode[]> {
  const all = await getDB().nodes.toArray()
  return all.sort((a, b) => a.order - b.order)
}

// ----- Drafts -----

export async function getDraftForNode(nodeId: ID): Promise<DraftText | null> {
  const found = await getDB().drafts.where('nodeId').equals(nodeId).first()
  return found ?? null
}

export async function upsertDraft(
  nodeId: ID,
  content: string,
): Promise<DraftText> {
  const existing = await getDraftForNode(nodeId)
  const counts = countAllFromRich(content)
  const draft: DraftText = {
    id: existing?.id ?? idFor.draft(),
    nodeId,
    content,
    charCount: counts.cjkChars + counts.words, // 中英合計做為 charCount
    wordCount: counts.words,
    updatedAt: now(),
  }
  await getDB().drafts.put(draft)
  return draft
}

// ----- Regions -----

export interface CreateRegionInput {
  mapType: MapType
  parentRegionId?: ID | null
  x?: number
  y?: number
  width?: number
  height?: number
  label: string
  status?: Status
  density?: MapRegion['density']
}

export async function createRegion(input: CreateRegionInput): Promise<MapRegion> {
  const r: MapRegion = {
    id: idFor.region(),
    mapType: input.mapType,
    parentRegionId: input.parentRegionId ?? null,
    x: input.x ?? 0,
    y: input.y ?? 0,
    width: input.width ?? 1,
    height: input.height ?? 1,
    label: input.label,
    status: input.status ?? 'empty',
    density: input.density ?? 1,
  }
  await getDB().regions.put(r)
  return r
}

export async function updateRegion(
  id: ID,
  patch: Partial<Omit<MapRegion, 'id'>>,
): Promise<MapRegion | null> {
  const r = await getDB().regions.get(id)
  if (!r) return null
  const next = { ...r, ...patch, id: r.id }
  await getDB().regions.put(next)
  return next
}

export async function listRegions(mapType?: MapType): Promise<MapRegion[]> {
  if (mapType) {
    return getDB().regions.where('mapType').equals(mapType).toArray()
  }
  return getDB().regions.toArray()
}

// ----- Relations -----

export async function createRelation(
  rel: Omit<Relation, 'id'>,
): Promise<Relation> {
  const r: Relation = { ...rel, id: idFor.relation() }
  await getDB().relations.put(r)
  return r
}

export async function listRelations(): Promise<Relation[]> {
  return getDB().relations.toArray()
}

export async function listRelationsFor(id: ID): Promise<Relation[]> {
  const all = await getDB().relations.toArray()
  return all.filter((r) => r.fromId === id || r.toId === id)
}

// ----- Proposals -----

export interface CreateProposalInput {
  targetType: 'entry' | 'node' | null
  targetId: ID | null
  kind: ProposalKind
  payload: ProposalPayload
  rationale: string
}

export async function createProposal(
  input: CreateProposalInput,
): Promise<Proposal> {
  const p: Proposal = {
    id: idFor.proposal(),
    targetType: input.targetType,
    targetId: input.targetId,
    kind: input.kind,
    payload: input.payload,
    rationale: input.rationale,
    status: 'pending',
    createdAt: now(),
  }
  await getDB().proposals.put(p)
  return p
}

export async function listPendingProposals(): Promise<Proposal[]> {
  const all = await getDB().proposals.where('status').equals('pending').toArray()
  return all.sort((a, b) => b.createdAt - a.createdAt)
}

export async function listAllProposals(): Promise<Proposal[]> {
  return (await getDB().proposals.toArray()).sort((a, b) => b.createdAt - a.createdAt)
}

export async function rejectProposal(id: ID): Promise<void> {
  const p = await getDB().proposals.get(id)
  if (!p) return
  await getDB().proposals.put({ ...p, status: 'rejected' })
}

/**
 * Apply a proposal to its target according to its kind.
 * Returns the resulting Entry id (for create/branch this is the new id).
 * AI is never allowed to call this — only the user, after reviewing.
 */
export async function acceptProposal(id: ID): Promise<{ entryId?: ID } | null> {
  const p = await getDB().proposals.get(id)
  if (!p || p.status !== 'pending') return null

  let entryId: ID | undefined

  if (p.kind === 'create') {
    // Build a new entry from payload.
    const e = await createEntry({
      type: p.payload.type ?? 'scene_fragment',
      title: p.payload.title ?? '(untitled)',
      body: p.payload.body ?? '',
      tags: p.payload.tags ?? [],
      notes: p.payload.notes ?? '',
      source: 'ai_split',
      status: p.payload.status ?? 'planned',
    })
    entryId = e.id
  } else if (p.kind === 'branch') {
    // Create a new entry from existing target's context.
    const target =
      p.targetType === 'entry' && p.targetId ? await getEntry(p.targetId) : null
    const e = await createEntry({
      type: p.payload.type ?? target?.type ?? 'scene_fragment',
      title: p.payload.title ?? `${target?.title ?? 'Branch'} (branch)`,
      body: p.payload.body ?? '',
      tags: p.payload.tags ?? target?.tags ?? [],
      notes: p.payload.notes ?? '',
      source: 'ai_expand',
      status: 'planned',
    })
    entryId = e.id
  } else if (p.kind === 'append' && p.targetType === 'entry' && p.targetId) {
    const target = await getEntry(p.targetId)
    if (target) {
      const sep = target.body.endsWith('\n') ? '' : '\n\n'
      const newBody = `${target.body}${sep}${p.payload.body ?? ''}`
      await updateEntry(target.id, {
        body: newBody,
        notes: p.payload.notes ? `${target.notes}\n${p.payload.notes}`.trim() : target.notes,
        source: 'ai_expand',
      })
      entryId = target.id
    }
  } else if (p.kind === 'merge' && p.targetType === 'entry' && p.targetId) {
    const target = await getEntry(p.targetId)
    if (target) {
      // Merge replaces fields that are present in payload.
      await updateEntry(target.id, {
        title: p.payload.title ?? target.title,
        body: p.payload.body ?? target.body,
        tags: p.payload.tags ?? target.tags,
        notes: p.payload.notes ?? target.notes,
        source: 'ai_rewrite',
      })
      entryId = target.id
    }
  } else if (p.kind === 'conflict' && p.targetType === 'entry' && p.targetId) {
    const target = await getEntry(p.targetId)
    if (target) {
      const note = p.payload.notes ? `\n[衝突 / Conflict] ${p.payload.notes}` : ''
      await updateEntry(target.id, {
        status: 'needs_attention',
        notes: `${target.notes}${note}`.trim(),
      })
      entryId = target.id
    }
  }

  await getDB().proposals.put({ ...p, status: 'accepted' })
  return { entryId }
}

// ----- Issues -----

export async function createIssue(
  input: Omit<UnresolvedIssue, 'id' | 'createdAt' | 'status'> & {
    status?: UnresolvedIssue['status']
  },
): Promise<UnresolvedIssue> {
  const i: UnresolvedIssue = {
    id: idFor.issue(),
    createdAt: now(),
    status: input.status ?? 'open',
    title: input.title,
    description: input.description,
    contextEntryIds: input.contextEntryIds,
    contextNodeIds: input.contextNodeIds,
  }
  await getDB().issues.put(i)
  return i
}

export async function listIssues(): Promise<UnresolvedIssue[]> {
  return (await getDB().issues.toArray()).sort((a, b) => b.createdAt - a.createdAt)
}
