// Prompts are JSON-mode oriented. We tell the model the exact shape we expect,
// then validate via zod after parsing. Bilingual: the system prompt adapts to
// the user's UI language but reminds the model to keep user content in its
// original language (mixed CJK/EN is normal).

import type { Entry, EntryType, Language } from '@/domain/types'

const ENTRY_TYPE_HINT = [
  'character (角色)',
  'event (事件)',
  'location (場所)',
  'setting (設定/規則)',
  'theme (主題)',
  'scene_fragment (場景片段)',
  'unresolved_issue (待解決問題)',
].join(', ')

function lang(language: Language) {
  if (language === 'zh-TW') {
    return {
      role: '你是一個小說寫作助理。使用者的素材可能是繁體中文、英文或混雜，**請保留原文語言，不要翻譯**。回答僅以指定 JSON 格式回傳，不要加任何 markdown 標記。',
      keepLang: '保留使用者原文的語言',
    }
  }
  return {
    role: 'You are a novelist writing assistant. The user material may be in Traditional Chinese, English, or mixed — **keep the original language, do not translate**. Answer ONLY in the specified JSON format with no markdown fences.',
    keepLang: 'Preserve the original language of user content',
  }
}

export interface PromptPair {
  system: string
  user: string
}

export function splitPrompt(rawText: string, language: Language): PromptPair {
  const L = lang(language)
  const system = `${L.role}

You will receive raw, unstructured writing material. Split it into discrete entries by topic/subject (NOT by sentence). For Chinese text, do not blindly split on punctuation — group by what the fragment is actually about.

Choose a type for each entry from: ${ENTRY_TYPE_HINT}

Return JSON:
{
  "entries": [
    { "type": "<one of the types>", "title": "<short topical title, ${L.keepLang}>", "body": "<faithful excerpt or lightly cleaned-up version, ${L.keepLang}>", "tags": ["<tag>", ...], "rationale": "<one short sentence>" }
  ]
}`
  return {
    system,
    user: rawText,
  }
}

export function expandPrompt(entry: Entry, language: Language): PromptPair {
  const L = lang(language)
  const system = `${L.role}

You will be given an existing writing entry. Suggest 1-3 expansions. For each suggestion choose a kind:
- "append": text to add to the end of body (does not contradict existing)
- "branch": a new related but distinct entry that should not overwrite the original

Return JSON:
{
  "proposals": [
    { "kind": "append" | "branch", "title": "<only for branch, ${L.keepLang}>", "body": "<text to add or new entry body>", "rationale": "<one sentence>" }
  ]
}

Do NOT propose merge/conflict here. The user already has the original; you are only suggesting additions.`
  const user = `Entry type: ${entry.type}
Title: ${entry.title}
Tags: ${entry.tags.join(', ') || '(none)'}
Body:
${entry.body || '(empty)'}`
  return { system, user }
}

export function rewritePrompt(entry: Entry, language: Language): PromptPair {
  const L = lang(language)
  const system = `${L.role}

You will be given an existing entry. Produce ONE rewritten version that improves clarity, flow, or wording — but stays close to the original meaning. The user will review your version side-by-side with the original and decide whether to merge.

Return JSON:
{
  "rewritten": "<the rewritten body, ${L.keepLang}>",
  "rationale": "<one short sentence>"
}`
  const user = `Entry type: ${entry.type}
Title: ${entry.title}
Body:
${entry.body || '(empty)'}`
  return { system, user }
}

export function linksPrompt(entries: Entry[], language: Language): PromptPair {
  const L = lang(language)
  const list = entries
    .map(
      (e) =>
        `- [${e.type}] "${e.title}" :: ${(e.body || '').slice(0, 200).replace(/\n/g, ' ')}`,
    )
    .join('\n')
  const system = `${L.role}

You will be given a list of entries. Suggest links between them. DO NOT modify any text. Only output relationships.

Kinds:
- "mentions": A talks about B
- "depends_on": A only makes sense if B exists
- "contradicts": A and B disagree
- "related": loose thematic relation

Return JSON:
{
  "links": [
    { "fromTitle": "<exact title>", "toTitle": "<exact title>", "kind": "mentions"|"depends_on"|"contradicts"|"related", "rationale": "<one sentence>" }
  ]
}`
  return { system, user: list }
}

export function summarizePrompt(entries: Entry[], question: string, language: Language): PromptPair {
  const L = lang(language)
  const list = entries
    .map((e) => `### [${e.type}] ${e.title}\n${e.body}`)
    .join('\n\n')
  const system = `${L.role}

Summarize the following selected entries. Answer ONLY based on what is in these entries. If the question cannot be answered from the entries, say so honestly. ${L.keepLang}.

Return JSON:
{ "summary": "<plain text summary or answer, ${L.keepLang}>" }`
  const user = `Question: ${question || '(no specific question — give a synthetic summary)'}\n\nEntries:\n${list}`
  return { system, user }
}

// Allowed entry types, exported so the AI client can validate.
export const ENTRY_TYPES_SET = new Set<EntryType>([
  'character',
  'event',
  'location',
  'setting',
  'theme',
  'scene_fragment',
  'unresolved_issue',
])
