import { create } from 'zustand'
import type { Entry, ID, MapType, StructuralNode } from '@/domain/types'

export type Page = 'setup' | 'write'

export interface OpenTab {
  id: ID // entry id
  isDirty: boolean
}

interface AppState {
  page: Page
  setPage: (p: Page) => void

  // Setup page state
  rawInput: string
  setRawInput: (s: string) => void
  selectedActions: Set<AIAction>
  toggleAction: (a: AIAction) => void
  targetEntryId: ID | null
  setTargetEntryId: (id: ID | null) => void
  openTabs: OpenTab[]
  activeTabId: ID | null
  openTab: (entryId: ID) => void
  closeTab: (entryId: ID) => void
  setActiveTab: (entryId: ID | null) => void
  markTabDirty: (entryId: ID, dirty: boolean) => void

  // Writing page state
  activeNodeId: ID | null
  setActiveNodeId: (id: ID | null) => void
  rightMapType: MapType
  setRightMapType: (t: MapType) => void

  // Writing context — entries pinned for AI prompts
  contextEntryIds: ID[]
  pinEntry: (id: ID) => void
  unpinEntry: (id: ID) => void
  clearContext: () => void

  // Query drawer
  queryDrawerOpen: boolean
  setQueryDrawerOpen: (o: boolean) => void

  // Settings modal
  settingsOpen: boolean
  setSettingsOpen: (o: boolean) => void

  // Toast / status (very lightweight)
  status: string | null
  setStatus: (s: string | null) => void
}

export type AIAction = 'complete' | 'rewrite' | 'split' | 'links'

export const useAppStore = create<AppState>((set, get) => ({
  page: 'setup',
  setPage: (page) => set({ page }),

  rawInput: '',
  setRawInput: (rawInput) => set({ rawInput }),
  selectedActions: new Set<AIAction>(),
  toggleAction: (a) => {
    const cur = new Set(get().selectedActions)
    if (cur.has(a)) cur.delete(a)
    else cur.add(a)
    set({ selectedActions: cur })
  },
  targetEntryId: null,
  setTargetEntryId: (id) => set({ targetEntryId: id }),
  openTabs: [],
  activeTabId: null,
  openTab: (entryId) => {
    const tabs = get().openTabs
    if (!tabs.some((t) => t.id === entryId)) {
      set({ openTabs: [...tabs, { id: entryId, isDirty: false }] })
    }
    set({ activeTabId: entryId })
  },
  closeTab: (entryId) => {
    const tabs = get().openTabs.filter((t) => t.id !== entryId)
    set({
      openTabs: tabs,
      activeTabId: get().activeTabId === entryId ? (tabs[0]?.id ?? null) : get().activeTabId,
    })
  },
  setActiveTab: (id) => set({ activeTabId: id }),
  markTabDirty: (entryId, dirty) => {
    set({
      openTabs: get().openTabs.map((t) => (t.id === entryId ? { ...t, isDirty: dirty } : t)),
    })
  },

  activeNodeId: null,
  setActiveNodeId: (id) => set({ activeNodeId: id }),
  rightMapType: 'chapter',
  setRightMapType: (t) => set({ rightMapType: t }),

  contextEntryIds: [],
  pinEntry: (id) => {
    if (!get().contextEntryIds.includes(id)) {
      set({ contextEntryIds: [...get().contextEntryIds, id] })
    }
  },
  unpinEntry: (id) =>
    set({ contextEntryIds: get().contextEntryIds.filter((x) => x !== id) }),
  clearContext: () => set({ contextEntryIds: [] }),

  queryDrawerOpen: false,
  setQueryDrawerOpen: (o) => set({ queryDrawerOpen: o }),

  settingsOpen: false,
  setSettingsOpen: (o) => set({ settingsOpen: o }),

  status: null,
  setStatus: (s) => set({ status: s }),
}))

// Helpers for selectors
export type { Entry, StructuralNode }
