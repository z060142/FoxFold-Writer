// AI actions are the *only* code path that calls the model. They always
// produce Proposals (or, for "links", Relations), never write directly.
// Each action is independently invokable.

import { extractJSON, makeProvider, type ChatProvider } from './client'
import {
  expandPrompt,
  linksPrompt,
  rewritePrompt,
  splitPrompt,
  summarizePrompt,
} from './prompts'
import {
  AIExpandResponseSchema,
  AILinkResponseSchema,
  AIRewriteResponseSchema,
  AISplitResponseSchema,
  AISummaryResponseSchema,
} from '@/domain/schemas'
import {
  createProposal,
  createRelation,
  getSettings,
  listEntries,
} from '@/db/repositories'
import type { Entry, ID, Proposal, Relation } from '@/domain/types'

let providerOverride: ChatProvider | null = null

/** Inject a custom provider — used by tests and potentially by a mock toggle. */
export function setProvider(p: ChatProvider | null): void {
  providerOverride = p
}

async function getProvider(): Promise<ChatProvider> {
  if (providerOverride) return providerOverride
  const settings = await getSettings()
  if (!settings.ai.apiKey && !settings.ai.baseURL.includes('localhost')) {
    throw new Error('NO_API_KEY')
  }
  return makeProvider(settings.ai)
}

/** Split raw text → multiple `create` proposals. */
export async function splitIntoEntries(rawText: string): Promise<Proposal[]> {
  if (!rawText.trim()) return []
  const provider = await getProvider()
  const settings = await getSettings()
  const { system, user } = splitPrompt(rawText, settings.language)

  const raw = await provider.chat({ system, user, json: true })
  const parsed = AISplitResponseSchema.parse(extractJSON(raw))

  const proposals: Proposal[] = []
  for (const e of parsed.entries) {
    const p = await createProposal({
      targetType: null,
      targetId: null,
      kind: 'create',
      payload: {
        type: e.type,
        title: e.title,
        body: e.body,
        tags: e.tags,
      },
      rationale: e.rationale,
    })
    proposals.push(p)
  }
  return proposals
}

/** Complete/expand existing entry → append/branch proposals. */
export async function completeEntry(entry: Entry): Promise<Proposal[]> {
  const provider = await getProvider()
  const settings = await getSettings()
  const { system, user } = expandPrompt(entry, settings.language)

  const raw = await provider.chat({ system, user, json: true })
  const parsed = AIExpandResponseSchema.parse(extractJSON(raw))

  const proposals: Proposal[] = []
  for (const pr of parsed.proposals) {
    const p = await createProposal({
      targetType: 'entry',
      targetId: entry.id,
      kind: pr.kind,
      payload:
        pr.kind === 'append'
          ? { body: pr.body }
          : { type: entry.type, title: pr.title ?? `${entry.title} (branch)`, body: pr.body },
      rationale: pr.rationale,
    })
    proposals.push(p)
  }
  return proposals
}

/** Rewrite entry → single merge proposal. */
export async function rewriteEntry(entry: Entry): Promise<Proposal[]> {
  const provider = await getProvider()
  const settings = await getSettings()
  const { system, user } = rewritePrompt(entry, settings.language)

  const raw = await provider.chat({ system, user, json: true })
  const parsed = AIRewriteResponseSchema.parse(extractJSON(raw))

  const p = await createProposal({
    targetType: 'entry',
    targetId: entry.id,
    kind: 'merge',
    payload: { body: parsed.rewritten },
    rationale: parsed.rationale,
  })
  return [p]
}

/** Link generation — does not modify text, only creates Relation rows. */
export async function generateGraphLinks(entryIds?: ID[]): Promise<Relation[]> {
  const provider = await getProvider()
  const settings = await getSettings()
  const allEntries = await listEntries()
  const entries = entryIds
    ? allEntries.filter((e) => entryIds.includes(e.id))
    : allEntries
  if (entries.length < 2) return []

  const { system, user } = linksPrompt(entries, settings.language)
  const raw = await provider.chat({ system, user, json: true })
  const parsed = AILinkResponseSchema.parse(extractJSON(raw))

  const titleMap = new Map(entries.map((e) => [e.title, e.id]))
  const created: Relation[] = []
  for (const link of parsed.links) {
    const fromId = titleMap.get(link.fromTitle)
    const toId = titleMap.get(link.toTitle)
    if (!fromId || !toId || fromId === toId) continue
    const r = await createRelation({
      fromType: 'entry',
      fromId,
      toType: 'entry',
      toId,
      kind: link.kind,
    })
    created.push(r)
  }
  return created
}

/** Summarize selected entries — only runs after user explicitly selects. */
export async function summarizeSelected(
  entries: Entry[],
  question: string,
): Promise<string> {
  if (entries.length === 0) return ''
  const provider = await getProvider()
  const settings = await getSettings()
  const { system, user } = summarizePrompt(entries, question, settings.language)
  const raw = await provider.chat({ system, user, json: true })
  const parsed = AISummaryResponseSchema.parse(extractJSON(raw))
  return parsed.summary
}
