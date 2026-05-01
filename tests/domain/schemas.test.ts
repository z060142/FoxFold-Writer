import { describe, expect, test } from 'vitest'
import {
  AIExpandResponseSchema,
  AISplitResponseSchema,
  EntrySchema,
  ProposalSchema,
} from '@/domain/schemas'

describe('schemas', () => {
  test('Entry rejects empty title', () => {
    const r = EntrySchema.safeParse({
      id: 'e1',
      type: 'character',
      title: '',
      body: '',
      status: 'planned',
      source: 'manual',
      tags: [],
      notes: '',
      createdAt: 1,
      updatedAt: 1,
    })
    expect(r.success).toBe(false)
  })

  test('Proposal accepts a valid pending create', () => {
    const r = ProposalSchema.safeParse({
      id: 'p1',
      targetType: null,
      targetId: null,
      kind: 'create',
      payload: { title: 'A', body: 'b' },
      rationale: 'r',
      status: 'pending',
      createdAt: 1,
    })
    expect(r.success).toBe(true)
  })

  test('Proposal rejects invalid kind', () => {
    const r = ProposalSchema.safeParse({
      id: 'p1',
      targetType: null,
      targetId: null,
      kind: 'lol',
      payload: {},
      rationale: '',
      status: 'pending',
      createdAt: 1,
    })
    expect(r.success).toBe(false)
  })

  test('AISplitResponse parses valid split output', () => {
    const r = AISplitResponseSchema.safeParse({
      entries: [
        {
          type: 'character',
          title: 'Alice',
          body: 'a friend',
          tags: ['main'],
          rationale: 'inferred',
        },
      ],
    })
    expect(r.success).toBe(true)
  })

  test('AIExpandResponse rejects merge kind (only append/branch allowed here)', () => {
    const r = AIExpandResponseSchema.safeParse({
      proposals: [{ kind: 'merge', body: 'x' }],
    })
    expect(r.success).toBe(false)
  })
})
