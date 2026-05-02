# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Quick Commands

```bash
npm run dev          # Start Vite dev server (http://localhost:5173)
npm run build        # Build production bundle (dist/)
npm run typecheck    # TypeScript strict mode check
npm run lint         # ESLint (0 errors/warnings required)
npm run test         # Run Vitest suite (all tests must pass)
npm run test:watch   # Watch mode for tests during development
npm run format       # Prettier format all source files
```

**Launcher scripts** (convenience wrappers):
- `start.bat` (Windows) or `./start.sh` (macOS/Linux) — run `npm run dev`

## Architecture Overview

### Design Philosophy

**FoxFold Writer** is a structure-aware, ADHD-friendly long-form writing tool. Three core invariants drive the architecture:

1. **AI is a proposer, never an editor** — Every AI-generated change is a `Proposal` row. Users accept or reject. No direct mutations.
2. **Three-layer text binding** — `MapRegion → StructuralNode → DraftText`. Maps reference nodes; nodes reference drafts. This separation enables non-linear writing without losing structure.
3. **One visual grammar for three scales** — Material strength / whole work / chapter use the same `<StateMap>` component with identical color semantics.

### Data Model

**Core entities** (stored in Dexie IndexedDB):

- **Entry** — Discrete unit of source material (character, event, location, setting, theme, scene fragment, unresolved issue). Each has title, body, status, tags, notes, source origin.
- **StructuralNode** — Hierarchical (chapter/scene/beat). Can reference one `MapRegion` via `mapRegionId`. Owns zero or more `DraftText` rows in MVP.
- **DraftText** — The actual prose. Tied 1:1 to a node. Stores content (TipTap JSON), char/word counts, updatedAt.
- **MapRegion** — Grid position (0..1 normalized) on one of three map types (material/work/chapter). Colored by status. Can contain multiple nodes.
- **Relation** — Edges between entries/nodes (mentions, contradicts, depends_on, related).
- **Proposal** — AI-generated change suggestion (create/append/merge/branch/conflict). Status: pending → accepted/rejected.
- **UnresolvedIssue** — Parking lot for questions or blockers.
- **AppSettings** — Singleton: UI language + AI provider (baseURL, apiKey, model).

**Key invariants:**
- A `DraftText` always belongs to exactly one `StructuralNode`.
- A `StructuralNode` *may* reference a `MapRegion`; a node without a region is valid.
- AI code **never** mutates entries/nodes directly; only `acceptProposal()` does after user review.
- Proposals with `targetType: null` always use kind `create`.

### Code Layers

```
src/
├── domain/
│   ├── types.ts          # Type definitions (source of truth)
│   ├── schemas.ts        # Zod validators (runtime safety, AI response parsing)
│   ├── countText.ts      # CJK-aware word/char counting
│   └── ids.ts            # nanoid wrapper (e.g., idFor.entry(), idFor.proposal())
├── db/
│   ├── dexie.ts          # Dexie schema definition
│   ├── repositories.ts   # CRUD + queries (UI never touches Dexie directly)
│   └── seed.ts           # Demo data (small novel with 6 entries, 2 chapters, maps)
├── ai/
│   ├── client.ts         # OpenAI SDK wrapper (configurable baseURL for OpenRouter/Ollama)
│   ├── prompts.ts        # Prompt templates (bilingual, language-aware)
│   └── actions.ts        # Five entry points: split, complete, rewrite, generateGraphLinks, summarizeSelected
├── store/
│   └── useAppStore.ts    # Zustand (page, tabs, active node, query state, etc.)
├── components/
│   ├── map/StateMap.tsx  # Reusable SVG grid map (material/work/chapter via type prop)
│   ├── query/QueryDrawer.tsx  # Retrieval-first search + multi-select + AI synthesis
│   ├── proposal/ProposalList.tsx + ProposalDiff.tsx  # Review proposals
│   ├── entry/EntryEditor.tsx  # Multi-tab editor
│   ├── chapter/ChapterTree.tsx  # Hierarchical node tree
│   ├── editor/Editor.tsx  # TipTap wrapper
│   └── ui/               # Button, Drawer, Modal, Tabs (Radix + Tailwind)
├── pages/
│   ├── SetupPage.tsx     # Raw input → AI actions → proposal review → entry editing
│   ├── WritingPage.tsx   # Long-form editor + chapter tree + state map
│   ├── SettingsModal.tsx # AI config (baseURL, key, model), language, danger zone (clear all / reseed)
│   └── App.tsx           # Navigation, boot (seed + i18n init), toast
├── i18n/
│   ├── index.ts          # i18next setup
│   ├── zh-TW.json        # Traditional Chinese (primary)
│   └── en.json           # English
└── styles.css            # Tailwind base + custom token (status colors)

tests/
├── domain/               # countText, schemas validation
├── db/                   # CRUD, proposal accept semantics
├── ai/                   # AI actions with fake provider
├── components/           # StateMap, MapLegend
└── flows/                # End-to-end setup flow (cardinal invariant verification)
```

### Three Main Flows

#### 1. Setup Page (`/setup`)

**Purpose**: Turn raw input into structured entries via AI proposals.

- **Raw input** (left) → paste fragments, notes, ideas
- **AI actions** (center) — four independent toggles:
  - `split` — cut raw text into multiple entries (generates `create` proposals)
  - `complete` — expand existing entry (generates `append`/`branch` proposals)
  - `rewrite` — improve wording of existing entry (generates `merge` proposal)
  - `links` — suggest relationships between entries (generates `Relation` rows, no proposals)
- **Target dropdown** — for complete/rewrite/conflict checks
- **Open entry tabs** (right) — multi-tab editing before save
- **Proposal queue** (bottom) — pending proposals with Preview/Accept/Reject
- **Never overwrites**: AI always produces proposals; original entry unchanged until user accepts.

#### 2. Writing Page (`/write`)

**Purpose**: Write prose with structure and status visibility.

- **Chapter tree** (left) — hierarchical chapters/scenes/beats, color-coded by status
- **TipTap editor** (center) — long-form writing, CJK-friendly typography, auto-save (500ms debounce)
- **State map** (right) — switchable view (chapter / work / material); click region to jump to node
- **Related entries** panel — entries linked to current node via Relation rows

#### 3. Query Drawer (both pages)

**Purpose**: Retrieval-first search → preview → select → AI synthesis (optional).

- **Search** → substring match on entries/nodes by title/body/tags/notes
- **Result list** — checkboxes, previews, "Open entry" buttons
- **Multi-select actions**:
  - Pin to writing context (stores in `contextEntryIds` for future AI prompts)
  - Mark as unresolved issue
  - **AI summarize** (only selected entries, never hidden global context)

## CJK Considerations

**This is a Chinese-first tool.** Every layer assumes mixed CJK/ASCII content:

- **[src/domain/countText.ts](src/domain/countText.ts)** — Separates CJK char count from word count (space-separated). Uses `Intl.Segmenter` with fallback.
- **Fonts** — `tailwind.config.ts` includes PingFang TC, Noto Sans TC, Noto Serif TC as primary sans/serif.
- **Line height** — `prose-cjk` class sets `line-height: 1.9` and `letter-spacing: 0.02em` for readable CJK prose.
- **Prompts** — System prompt in [src/ai/prompts.ts](src/ai/prompts.ts) explicitly says "preserve user's original language; do not translate."
- **Word splitting** — `splitIntoEntries` uses "topic-based" split logic instead of sentence-based, because Chinese paragraph structure differs from English.

## AI Integration

**OpenAI-compatible client** ([src/ai/client.ts](src/ai/client.ts)):
- Uses official `openai` SDK with configurable `baseURL` (default: OpenAI, can be OpenRouter / Ollama / LM Studio).
- `dangerouslyAllowBrowser: true` acceptable here — single-user local-first app, key never leaves IndexedDB.

**Five independent actions** ([src/ai/actions.ts](src/ai/actions.ts)):
1. `splitIntoEntries(rawText)` → `Proposal[]` (create)
2. `completeEntry(entry)` → `Proposal[]` (append/branch)
3. `rewriteEntry(entry)` → `Proposal[]` (merge)
4. `generateGraphLinks(entryIds?)` → `Relation[]` (no proposals, benign)
5. `summarizeSelected(entries, question)` → `string` (live in Query Drawer)

**Response parsing** — Local providers (Ollama) sometimes ignore `response_format: { type: 'json_object' }`, so `extractJSON()` recovers from ` ```json ` fences and stray prose.

## Key Development Notes

### Vite 8 + Vitest 4 Setup

- `vite.config.ts` imports `defineConfig` from `vitest/config`, **not** `vite`. This merges both Vite and Vitest config in one place.
- Windows native rolldown binding (`@rolldown/binding-win32-x64-msvc`) is an optional dependency; npm's optional dep handling sometimes skips it. If you see rolldown errors, run `npm install @rolldown/binding-win32-x64-msvc --save-dev`.

### Testing Strategy

- **Domain tests** — `countText`, schema validation
- **DB tests** — CRUD + proposal accept semantics (each kind: append/merge/branch/conflict/create)
- **AI tests** — Mock provider; verify Proposal shapes without hitting real API
- **Component tests** — StateMap filter/color logic, MapLegend
- **Flow tests** — End-to-end at data layer, verifying cardinal invariant (AI never overwrites)

Run `npm run test:watch` during development; tests re-run on file changes.

### Proposal Accept Logic

Key pattern in [src/db/repositories.ts:acceptProposal()](src/db/repositories.ts):

- **create** — new entry from payload
- **append** — extend target entry's body, preserve original
- **merge** — replace target's body/title/tags/notes with payload (user decides which fields)
- **branch** — new entry from payload, target unchanged
- **conflict** — set target to `needs_attention` status, add note, no mutation

This layering is what makes "AI never overwrites" work: the invariant is enforced at the repository level.

## Before Making Changes

1. **Type safety first** — Run `npm run typecheck` before committing. Strict mode catches real bugs.
2. **CJK-aware features** — If adding text-based logic (search, split, counting), test with Chinese input.
3. **Preserve the proposal pattern** — New AI actions must return Proposals, not mutate directly.
4. **Test the invariants** — If changing data model or acceptance logic, update/add tests in `tests/flows/`.
5. **i18n coverage** — New UI strings must be added to both `zh-TW.json` and `en.json`.

## Non-Goals (Intentionally Simplified)

- No vector search (substring + tag filtering sufficient for MVP).
- No cloud sync / file export (pure local-first; future: file I/O).
- No Tauri / Electron (web app; can wrap later without code changes).
- No force-directed relationship graphs (StateMap is the navigation surface).
- No background AI (every action is explicit user click).

## File Locations

- **Domain logic** — `src/domain/`
- **Persistence** — `src/db/`
- **AI** — `src/ai/`
- **UI state** — `src/store/useAppStore.ts`
- **i18n** — `src/i18n/`
- **Pages** — `src/pages/`
- **Components** — `src/components/`
- **Tests** — `tests/`
