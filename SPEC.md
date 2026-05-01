# FoxFold Writer — Architecture Spec

## 設計原則 / Design principles

1. **AI is a proposer, not an editor.** Every AI mutation goes through a `Proposal` row. The user accepts or rejects. Models cannot mutate content directly.
2. **One visual grammar for three scales.** Material strength / whole work / chapter use the same `<StateMap>` component with the same color semantics — only `MapType` differs.
3. **Mid-layer is mandatory.** Text is bound to `StructuralNode`, not to map regions. Regions reference nodes; nodes reference drafts. This separation is what allows non-linear writing without losing structure.
4. **CJK is a first-class concern.** Word counts, prompt templates, and font stacks all assume mixed CJK/ASCII content from day one.
5. **No background AI.** No autosummary, no proactive suggestions. Every AI call is the user's explicit click.

## Stack

| Layer | Choice | Note |
|---|---|---|
| Build | Vite | local dev, hot reload |
| Framework | React 18 + TypeScript (strict) | |
| State | Zustand | small, no boilerplate |
| Persistence | Dexie (IndexedDB) | local-first, no backend |
| Editor | TipTap (ProseMirror) | CJK-friendly long-form |
| UI primitives | Radix UI + Tailwind | unstyled accessible primitives + utility CSS |
| Map viz | hand-rolled SVG | trivial enough that D3 would add cost |
| Schema | Zod | validates AI responses & DB shapes |
| AI | `openai` SDK with custom `baseURL` | works with OpenAI / OpenRouter / Ollama / LM Studio |
| i18n | i18next + react-i18next | zh-TW / en |
| Test | Vitest + RTL + fake-indexeddb | |

## 資料模型 / Data model

```
Entry (角色 / 事件 / 場所 / 設定 / 主題 / 場景片段 / 待解決問題)
  ↑ Relation
StructuralNode (chapter / scene / beat) ── tree by parentId, order
  ↓ owns
DraftText                         ← actual TipTap HTML
  ↑ optional
MapRegion (mapType: material | work | chapter)

Proposal                          ← AI's proposed change (pending → accepted/rejected)
UnresolvedIssue                   ← parking lot for unresolved questions
AppSettings (singleton)           ← language + AI baseURL/key/model
```

Stored in IndexedDB via Dexie. Indexes are minimal: by id, by parent for trees, by status for filtered lists, by `updatedAt` for "latest".

### 不變式 / Invariants

- A `DraftText` belongs to exactly one `StructuralNode` (1:1 in MVP).
- A `StructuralNode` may reference one `MapRegion` via `mapRegionId` — but a node without a region is valid.
- A `Relation`'s endpoints can be any mix of entry/node, validated by `fromType` / `toType`.
- A `Proposal` with `targetType: null` always uses kind `create`.
- AI code path **must** create `Proposal` rows; only `acceptProposal()` is allowed to mutate target entries/nodes.

## AI 整合 / AI integration

`src/ai/client.ts` wraps the official OpenAI SDK with `dangerouslyAllowBrowser: true`. Acceptable here because:

- single-user local-first app
- key is stored only in IndexedDB on the user's machine
- traffic goes directly to whatever `baseURL` the user configured

`src/ai/actions.ts` exposes five orthogonal entry points, each translating one user-triggered action into one or more `Proposal` rows (or `Relation` rows for `generateGraphLinks`):

```
splitIntoEntries(rawText)        → create proposals
completeEntry(entry)             → append/branch proposals (target=entry)
rewriteEntry(entry)              → merge proposal (target=entry)
generateGraphLinks(entryIds?)    → Relation rows (no proposals; benign)
summarizeSelected(entries, q)    → string (used live in Query Drawer)
```

Each action's prompt template is in `src/ai/prompts.ts`. The system prompt adapts to the user's UI language but explicitly says "preserve the user's original language; do not translate." Output is JSON-mode with `response_format: { type: 'json_object' }`. Local providers (Ollama) sometimes ignore that hint, so `extractJSON()` handles ` ```json ` fences and stray prose.

### 為何不直接覆寫？/ Why proposals?

1. ADHD 寫作者最害怕「AI 把我寫好的東西改掉了」。提案結構讓使用者隨時保有否決權。
2. 比起 token-level diff，並列 before/after 對長段散文更易讀。
3. `branch` 與 `conflict` 兩種提案類型避開了 merge 衝突——AI 認為某段話跟現有的有矛盾時，只標記，不刪除。

## 三大頁面 / Three pages

### Setup `/setup`
- Left col (4/12): raw input textarea
- Mid col (3/12): four independent AI action checkboxes + target dropdown + Generate
- Right col (5/12): tab bar + entry editor (multi-tab)
- Bottom: pending proposals queue with Preview/Accept/Reject

### Write `/write`
- Left col (2/12): chapter/scene tree
- Center (7/12): TipTap editor + word count + autosave
- Right col (3/12): switchable state map (chapter / work / material) + related entries

### Query Drawer (right-side overlay, accessible from both pages)
- Search box + scope radio
- Result list with checkboxes
- Bulk actions: open / pin to context / mark as issue / **AI summarize selection**
- Summary appears only after explicit summarize click

## i18n

Stores `language` in `AppSettings`. On boot, app calls `setLanguage(settings.language)`. The language switch in Settings updates IndexedDB and re-renders. Two JSON dictionaries (`zh-TW.json`, `en.json`) cover all UI strings; entry/draft content is never translated.

## 測試 / Testing

- `tests/domain/countText.test.ts` — CJK + ASCII counting (baseline correctness for word counts).
- `tests/domain/schemas.test.ts` — Zod schemas reject malformed payloads.
- `tests/db/repositories.test.ts` — CRUD + proposal accept semantics for each kind.
- `tests/ai/actions.test.ts` — AI actions with fake provider; verifies proposal shapes and that AI never mutates entries directly.
- `tests/components/StateMap.test.tsx` — type filter + status colors.
- `tests/flows/setupFlow.test.ts` — end-to-end at the data layer for the cardinal invariant.

## 已決定的取捨 / Trade-offs

- **No vector search.** Substring + tag is enough for an MVP corpus.
- **No collaborative editing.** Single user, single device.
- **No cloud sync.** Out of scope. Future: file export/import.
- **No force-directed graphs.** The map IS the navigation surface; relationships are visible via the related-entries panel.
- **No Tauri/Electron yet.** Web app runs in any browser; can be wrapped later without code changes.
- **No diff-of-prose tokenizer.** Side-by-side reading is more useful for chapter-length text.

## 未來方向（非 MVP）/ Future directions

- File export (markdown bundle) and import.
- Vector search for cross-reference within long projects.
- "I'm working in this region" drag-select on maps.
- Plugin slot for additional AI actions.
- Tauri shell for true desktop deploy.
