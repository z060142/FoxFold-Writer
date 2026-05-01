import { z } from 'zod'
import { ENTRY_TYPES, MAP_TYPES, NODE_TYPES, PROPOSAL_KINDS } from './types'

export const StatusSchema = z.enum([
  'empty',
  'planned',
  'in_progress',
  'stable',
  'needs_attention',
])

export const EntryTypeSchema = z.enum(ENTRY_TYPES)
export const NodeTypeSchema = z.enum(NODE_TYPES)
export const MapTypeSchema = z.enum(MAP_TYPES)
export const ProposalKindSchema = z.enum(PROPOSAL_KINDS)

export const EntrySchema = z.object({
  id: z.string(),
  type: EntryTypeSchema,
  title: z.string().min(1),
  body: z.string(),
  status: StatusSchema,
  source: z.enum(['manual', 'ai_split', 'ai_expand', 'ai_rewrite']),
  tags: z.array(z.string()),
  notes: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
})

export const StructuralNodeSchema = z.object({
  id: z.string(),
  type: NodeTypeSchema,
  parentId: z.string().nullable(),
  title: z.string(),
  order: z.number(),
  status: StatusSchema,
  mapRegionId: z.string().nullable(),
})

export const DraftTextSchema = z.object({
  id: z.string(),
  nodeId: z.string(),
  content: z.string(),
  charCount: z.number().int().nonnegative(),
  wordCount: z.number().int().nonnegative(),
  updatedAt: z.number(),
})

export const MapRegionSchema = z.object({
  id: z.string(),
  mapType: MapTypeSchema,
  parentRegionId: z.string().nullable(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  height: z.number().min(0).max(1),
  label: z.string(),
  status: StatusSchema,
  density: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(10)]),
})

export const ProposalPayloadSchema = z.object({
  title: z.string().optional(),
  body: z.string().optional(),
  type: EntryTypeSchema.optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
  status: StatusSchema.optional(),
})

export const ProposalSchema = z.object({
  id: z.string(),
  targetType: z.enum(['entry', 'node']).nullable(),
  targetId: z.string().nullable(),
  kind: ProposalKindSchema,
  payload: ProposalPayloadSchema,
  rationale: z.string(),
  status: z.enum(['pending', 'accepted', 'rejected']),
  createdAt: z.number(),
})

// AI 回傳模式：用於解析 LLM 輸出
export const AISplitResponseSchema = z.object({
  entries: z
    .array(
      z.object({
        type: EntryTypeSchema,
        title: z.string().min(1),
        body: z.string(),
        tags: z.array(z.string()).default([]),
        rationale: z.string().default(''),
      }),
    )
    .min(1),
})

export const AIExpandResponseSchema = z.object({
  proposals: z
    .array(
      z.object({
        kind: z.enum(['append', 'branch']),
        title: z.string().optional(),
        body: z.string(),
        rationale: z.string().default(''),
      }),
    )
    .min(1),
})

export const AIRewriteResponseSchema = z.object({
  rewritten: z.string().min(1),
  rationale: z.string().default(''),
})

export const AILinkResponseSchema = z.object({
  links: z.array(
    z.object({
      fromTitle: z.string(),
      toTitle: z.string(),
      kind: z.enum(['mentions', 'contradicts', 'depends_on', 'related']),
      rationale: z.string().default(''),
    }),
  ),
})

export const AISummaryResponseSchema = z.object({
  summary: z.string().min(1),
})
