// Core domain types — this file is the source of truth for the data shapes
// the rest of the app operates on.

export type ID = string

export type Status =
  | 'empty'
  | 'planned'
  | 'in_progress'
  | 'stable'
  | 'needs_attention'

export const ENTRY_TYPES = [
  'character',
  'event',
  'location',
  'setting',
  'theme',
  'scene_fragment',
  'unresolved_issue',
] as const
export type EntryType = (typeof ENTRY_TYPES)[number]

export const NODE_TYPES = ['chapter', 'scene', 'beat'] as const
export type NodeType = (typeof NODE_TYPES)[number]

export const MAP_TYPES = ['material', 'work', 'chapter'] as const
export type MapType = (typeof MAP_TYPES)[number]

export const PROPOSAL_KINDS = [
  'append',
  'merge',
  'branch',
  'conflict',
  'create',
] as const
export type ProposalKind = (typeof PROPOSAL_KINDS)[number]

export type EntrySource = 'manual' | 'ai_split' | 'ai_expand' | 'ai_rewrite'

export interface Entry {
  id: ID
  type: EntryType
  title: string
  body: string
  status: Status
  source: EntrySource
  tags: string[]
  notes: string
  createdAt: number
  updatedAt: number
}

export interface StructuralNode {
  id: ID
  type: NodeType
  parentId: ID | null
  title: string
  order: number
  status: Status
  mapRegionId: ID | null
}

export interface DraftText {
  id: ID
  nodeId: ID
  content: string // TipTap JSON serialized
  charCount: number
  wordCount: number
  updatedAt: number
}

export type Density = 1 | 2 | 4 | 10

export interface MapRegion {
  id: ID
  mapType: MapType
  parentRegionId: ID | null
  x: number
  y: number
  width: number
  height: number
  label: string
  status: Status
  density: Density
}

export type RelationKind =
  | 'mentions'
  | 'contradicts'
  | 'depends_on'
  | 'related'

export interface Relation {
  id: ID
  fromType: 'entry' | 'node'
  fromId: ID
  toType: 'entry' | 'node'
  toId: ID
  kind: RelationKind
}

export interface ProposalPayload {
  title?: string
  body?: string
  type?: EntryType
  tags?: string[]
  notes?: string
  status?: Status
}

export type ProposalStatus = 'pending' | 'accepted' | 'rejected'

export interface Proposal {
  id: ID
  targetType: 'entry' | 'node' | null
  targetId: ID | null
  kind: ProposalKind
  payload: ProposalPayload
  rationale: string
  status: ProposalStatus
  createdAt: number
}

export interface UnresolvedIssue {
  id: ID
  title: string
  description: string
  contextEntryIds: ID[]
  contextNodeIds: ID[]
  status: 'open' | 'resolved'
  createdAt: number
}

export type Language = 'zh-TW' | 'en'

export interface AppSettings {
  id: 'singleton'
  language: Language
  ai: {
    baseURL: string
    apiKey: string
    model: string
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  language: 'zh-TW',
  ai: {
    baseURL: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
}

export const STATUS_COLORS: Record<Status, string> = {
  empty: '#1f2937',
  planned: '#3b82f6',
  in_progress: '#eab308',
  stable: '#22c55e',
  needs_attention: '#ef4444',
}
