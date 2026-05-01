import Dexie, { type Table } from 'dexie'
import type {
  AppSettings,
  DraftText,
  Entry,
  MapRegion,
  Proposal,
  Relation,
  StructuralNode,
  UnresolvedIssue,
} from '@/domain/types'

export class FoxFoldDB extends Dexie {
  entries!: Table<Entry, string>
  nodes!: Table<StructuralNode, string>
  drafts!: Table<DraftText, string>
  regions!: Table<MapRegion, string>
  relations!: Table<Relation, string>
  proposals!: Table<Proposal, string>
  issues!: Table<UnresolvedIssue, string>
  settings!: Table<AppSettings, string>

  constructor(name = 'foxfold') {
    super(name)
    this.version(1).stores({
      // Indexes are listed by primary key first, then secondary.
      entries: 'id, type, status, updatedAt, *tags',
      nodes: 'id, parentId, type, order, mapRegionId',
      drafts: 'id, nodeId, updatedAt',
      regions: 'id, mapType, parentRegionId, status',
      relations: 'id, fromId, toId, kind',
      proposals: 'id, targetType, targetId, status, createdAt, kind',
      issues: 'id, status, createdAt',
      settings: 'id',
    })
  }
}

// 單例 — 測試會 inject 自己的實例
let _instance: FoxFoldDB | null = null

export function getDB(): FoxFoldDB {
  if (!_instance) _instance = new FoxFoldDB()
  return _instance
}

export function setDB(db: FoxFoldDB): void {
  _instance = db
}

export function resetDB(): void {
  _instance = null
}
