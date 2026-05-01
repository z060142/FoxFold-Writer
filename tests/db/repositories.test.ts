import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { FoxFoldDB, setDB } from '@/db/dexie'
import {
  acceptProposal,
  createEntry,
  createNode,
  createProposal,
  deleteEntry,
  getEntry,
  listEntries,
  listNodes,
  listPendingProposals,
  rejectProposal,
  searchEntries,
  upsertDraft,
  getDraftForNode,
  updateEntry,
} from '@/db/repositories'

let counter = 0
function freshDB() {
  counter += 1
  const db = new FoxFoldDB(`test_${counter}_${Date.now()}`)
  setDB(db)
  return db
}

describe('repositories — entries', () => {
  beforeEach(() => {
    freshDB()
  })

  test('createEntry then list and search', async () => {
    const e = await createEntry({ type: 'character', title: '林宛若', body: '主角' })
    expect(e.id).toBeDefined()
    expect(e.status).toBe('planned')
    const all = await listEntries()
    expect(all).toHaveLength(1)
    const found = await searchEntries('宛若')
    expect(found).toHaveLength(1)
    const noMatch = await searchEntries('asdf')
    expect(noMatch).toHaveLength(0)
  })

  test('updateEntry preserves createdAt and updates updatedAt', async () => {
    const e = await createEntry({ type: 'character', title: 'A' })
    const before = e.createdAt
    await new Promise((r) => setTimeout(r, 5))
    const updated = await updateEntry(e.id, { title: 'B' })
    expect(updated?.title).toBe('B')
    expect(updated?.createdAt).toBe(before)
    expect(updated!.updatedAt).toBeGreaterThan(before)
  })

  test('deleteEntry removes it', async () => {
    const e = await createEntry({ type: 'character', title: 'X' })
    await deleteEntry(e.id)
    const found = await getEntry(e.id)
    expect(found).toBeUndefined()
  })
})

describe('repositories — nodes & drafts', () => {
  beforeEach(() => {
    freshDB()
  })

  test('createNode under chapter listed in order', async () => {
    const ch = await createNode({ type: 'chapter', title: 'Ch1', parentId: null })
    await createNode({ type: 'scene', title: 's2', parentId: ch.id, order: 1 })
    await createNode({ type: 'scene', title: 's1', parentId: ch.id, order: 0 })
    const children = await listNodes(ch.id)
    expect(children.map((c) => c.title)).toEqual(['s1', 's2'])
  })

  test('upsertDraft computes counts', async () => {
    const ch = await createNode({ type: 'scene', title: 's', parentId: null })
    const d = await upsertDraft(ch.id, '中文五個字 and four words here')
    expect(d.wordCount).toBeGreaterThan(0)
    expect(d.charCount).toBeGreaterThan(0)
    const reloaded = await getDraftForNode(ch.id)
    expect(reloaded?.id).toBe(d.id)
  })
})

describe('repositories — proposals', () => {
  beforeEach(() => {
    freshDB()
  })

  test('accepting a create proposal makes a new entry', async () => {
    const p = await createProposal({
      targetType: null,
      targetId: null,
      kind: 'create',
      payload: { type: 'character', title: 'New', body: 'body' },
      rationale: 'r',
    })
    const result = await acceptProposal(p.id)
    expect(result?.entryId).toBeDefined()
    const e = await getEntry(result!.entryId!)
    expect(e?.title).toBe('New')
    expect(e?.source).toBe('ai_split')
    const pending = await listPendingProposals()
    expect(pending).toHaveLength(0)
  })

  test('append proposal extends body, keeps id', async () => {
    const e = await createEntry({ type: 'character', title: 'A', body: 'first' })
    const p = await createProposal({
      targetType: 'entry',
      targetId: e.id,
      kind: 'append',
      payload: { body: 'second' },
      rationale: '',
    })
    await acceptProposal(p.id)
    const after = await getEntry(e.id)
    expect(after?.body).toContain('first')
    expect(after?.body).toContain('second')
  })

  test('branch proposal creates a new entry without modifying target', async () => {
    const e = await createEntry({ type: 'character', title: 'A', body: 'orig' })
    const p = await createProposal({
      targetType: 'entry',
      targetId: e.id,
      kind: 'branch',
      payload: { title: 'A — branch', body: 'new' },
      rationale: '',
    })
    const result = await acceptProposal(p.id)
    expect(result?.entryId).not.toBe(e.id)
    const orig = await getEntry(e.id)
    expect(orig?.body).toBe('orig')
  })

  test('conflict proposal flips status without touching body', async () => {
    const e = await createEntry({ type: 'event', title: 'X', body: 'b' })
    const p = await createProposal({
      targetType: 'entry',
      targetId: e.id,
      kind: 'conflict',
      payload: { notes: 'might collide with Y' },
      rationale: '',
    })
    await acceptProposal(p.id)
    const after = await getEntry(e.id)
    expect(after?.status).toBe('needs_attention')
    expect(after?.body).toBe('b')
  })

  test('rejecting moves status and does not modify target', async () => {
    const e = await createEntry({ type: 'character', title: 'A', body: 'b' })
    const p = await createProposal({
      targetType: 'entry',
      targetId: e.id,
      kind: 'append',
      payload: { body: 'NO' },
      rationale: '',
    })
    await rejectProposal(p.id)
    const after = await getEntry(e.id)
    expect(after?.body).toBe('b')
    const pending = await listPendingProposals()
    expect(pending).toHaveLength(0)
  })
})

afterEach(() => {
  // best-effort cleanup
})
