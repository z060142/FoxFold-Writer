// End-to-end flow test at the data layer (no UI).
// Verifies the cardinal invariant: AI never overwrites entries directly,
// only via accepted proposals.

import { beforeEach, describe, expect, test } from 'vitest'
import { FoxFoldDB, setDB } from '@/db/dexie'
import {
  acceptProposal,
  createEntry,
  getEntry,
  listEntries,
  listPendingProposals,
} from '@/db/repositories'
import {
  completeEntry,
  setProvider,
  splitIntoEntries,
} from '@/ai/actions'
import type { ChatProvider } from '@/ai/client'

class StubProvider implements ChatProvider {
  responses: string[]
  i = 0
  constructor(responses: string[]) {
    this.responses = responses
  }
  async chat(): Promise<string> {
    return this.responses[this.i++] ?? '{}'
  }
}

describe('Setup flow — material → split → review → accept → entries', () => {
  beforeEach(() => {
    setDB(new FoxFoldDB(`flow_${Date.now()}_${Math.random()}`))
    setProvider(null)
  })

  test('full happy path', async () => {
    setProvider(
      new StubProvider([
        JSON.stringify({
          entries: [
            { type: 'character', title: '林宛若', body: '主角', tags: [], rationale: '' },
            { type: 'location', title: '聞夏書店', body: '舊書店', tags: [], rationale: '' },
          ],
        }),
      ]),
    )

    // Before splitting, no entries
    expect((await listEntries()).length).toBe(0)

    // Run split AI action — produces proposals only, no entries yet
    const proposals = await splitIntoEntries('一段中文素材')
    expect(proposals).toHaveLength(2)
    expect((await listEntries()).length).toBe(0)
    expect((await listPendingProposals()).length).toBe(2)

    // User accepts both proposals
    for (const p of proposals) {
      await acceptProposal(p.id)
    }

    // Now entries exist
    const entries = await listEntries()
    expect(entries).toHaveLength(2)
    expect(entries.map((e) => e.title).sort()).toEqual(['林宛若', '聞夏書店'])
    expect((await listPendingProposals()).length).toBe(0)
  })

  test('expand on existing entry never overwrites', async () => {
    const e = await createEntry({ type: 'character', title: 'A', body: '原始內容' })
    setProvider(
      new StubProvider([
        JSON.stringify({
          proposals: [
            { kind: 'append', body: '加長段落', rationale: '' },
            { kind: 'branch', title: 'A 的童年', body: '童年場景', rationale: '' },
          ],
        }),
      ]),
    )
    const proposals = await completeEntry(e)
    // Original is untouched while proposals are pending
    let now = await getEntry(e.id)
    expect(now?.body).toBe('原始內容')

    // Accept the append → original gets extended
    const appendP = proposals.find((p) => p.kind === 'append')!
    await acceptProposal(appendP.id)
    now = await getEntry(e.id)
    expect(now?.body).toContain('原始內容')
    expect(now?.body).toContain('加長段落')

    // Accept the branch → new entry created, original unchanged besides earlier append
    const branchP = proposals.find((p) => p.kind === 'branch')!
    const result = await acceptProposal(branchP.id)
    expect(result?.entryId).toBeDefined()
    expect(result?.entryId).not.toBe(e.id)
    const all = await listEntries()
    expect(all).toHaveLength(2)
  })
})
