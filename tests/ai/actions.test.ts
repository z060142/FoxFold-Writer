import { beforeEach, describe, expect, test } from 'vitest'
import { FoxFoldDB, setDB } from '@/db/dexie'
import {
  completeEntry,
  generateGraphLinks,
  rewriteEntry,
  setProvider,
  splitIntoEntries,
  summarizeSelected,
} from '@/ai/actions'
import {
  createEntry,
  listAllProposals,
  listPendingProposals,
  listRelations,
} from '@/db/repositories'
import type { ChatProvider } from '@/ai/client'

function freshDB() {
  const db = new FoxFoldDB(`ai_test_${Date.now()}_${Math.random()}`)
  setDB(db)
  return db
}

class FakeProvider implements ChatProvider {
  responses: string[]
  i = 0
  constructor(responses: string[]) {
    this.responses = responses
  }
  async chat(): Promise<string> {
    const r = this.responses[this.i] ?? '{}'
    this.i++
    return r
  }
}

describe('AI actions', () => {
  beforeEach(() => {
    freshDB()
    setProvider(null)
  })

  test('splitIntoEntries → create proposals', async () => {
    setProvider(
      new FakeProvider([
        JSON.stringify({
          entries: [
            {
              type: 'character',
              title: '林宛若',
              body: '主角，書店店員',
              tags: ['主角'],
              rationale: '從段落辨認',
            },
            {
              type: 'event',
              title: '暴雨之夜',
              body: '颱風夜書店淹水',
              tags: [],
              rationale: '事件',
            },
          ],
        }),
      ]),
    )
    const proposals = await splitIntoEntries('一段中英混雜的素材')
    expect(proposals).toHaveLength(2)
    expect(proposals[0]!.kind).toBe('create')
    const all = await listPendingProposals()
    expect(all).toHaveLength(2)
  })

  test('completeEntry → append/branch proposals targeting the entry', async () => {
    const e = await createEntry({ type: 'character', title: 'A', body: 'orig' })
    setProvider(
      new FakeProvider([
        JSON.stringify({
          proposals: [
            { kind: 'append', body: 'more depth', rationale: 'r' },
            { kind: 'branch', title: 'A — younger', body: 'a child', rationale: 'r' },
          ],
        }),
      ]),
    )
    const proposals = await completeEntry(e)
    expect(proposals.map((p) => p.kind).sort()).toEqual(['append', 'branch'])
    expect(proposals.every((p) => p.targetId === e.id)).toBe(true)
  })

  test('rewriteEntry → single merge proposal, original untouched until accepted', async () => {
    const e = await createEntry({ type: 'event', title: 'E', body: 'rough' })
    setProvider(
      new FakeProvider([
        JSON.stringify({ rewritten: 'polished version', rationale: 'cleaner flow' }),
      ]),
    )
    const proposals = await rewriteEntry(e)
    expect(proposals).toHaveLength(1)
    expect(proposals[0]!.kind).toBe('merge')
    expect(proposals[0]!.payload.body).toBe('polished version')
  })

  test('generateGraphLinks creates Relation rows by matching titles', async () => {
    const a = await createEntry({ type: 'character', title: 'Alice', body: '' })
    const b = await createEntry({ type: 'event', title: 'Crash', body: 'Alice crashed' })
    setProvider(
      new FakeProvider([
        JSON.stringify({
          links: [
            {
              fromTitle: 'Alice',
              toTitle: 'Crash',
              kind: 'mentions',
              rationale: 'r',
            },
            // Should be filtered: unknown title
            {
              fromTitle: 'Ghost',
              toTitle: 'Crash',
              kind: 'related',
              rationale: '',
            },
            // Should be filtered: self-link
            {
              fromTitle: 'Alice',
              toTitle: 'Alice',
              kind: 'related',
              rationale: '',
            },
          ],
        }),
      ]),
    )
    const created = await generateGraphLinks()
    expect(created).toHaveLength(1)
    expect(created[0]!.fromId).toBe(a.id)
    expect(created[0]!.toId).toBe(b.id)
    const rels = await listRelations()
    expect(rels).toHaveLength(1)
  })

  test('summarizeSelected returns summary text', async () => {
    setProvider(new FakeProvider([JSON.stringify({ summary: '兩個條目都圍繞著主角的處境。' })]))
    const a = await createEntry({ type: 'character', title: 'A', body: '' })
    const b = await createEntry({ type: 'event', title: 'B', body: '' })
    const result = await summarizeSelected([a, b], '他們的關係？')
    expect(result).toContain('主角')
  })

  test('extractJSON tolerates code fences from local Ollama', async () => {
    setProvider(
      new FakeProvider([
        '```json\n{"entries":[{"type":"theme","title":"x","body":"y","tags":[],"rationale":""}]}\n```',
      ]),
    )
    const proposals = await splitIntoEntries('x')
    expect(proposals).toHaveLength(1)
    const all = await listAllProposals()
    expect(all[0]!.payload.title).toBe('x')
  })
})
