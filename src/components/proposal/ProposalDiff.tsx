import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import type { Proposal, Entry } from '@/domain/types'
import { getEntry } from '@/db/repositories'

interface Props {
  proposal: Proposal
}

/**
 * Side-by-side before/after preview. Deliberately simple — no token-level diff,
 * because for prose changes a clean two-column read is more useful than red/green
 * noise.
 */
export function ProposalDiff({ proposal }: Props) {
  const { t } = useTranslation()
  const [target, setTarget] = useState<Entry | null>(null)

  useEffect(() => {
    let cancelled = false
    if (proposal.targetType === 'entry' && proposal.targetId) {
      void getEntry(proposal.targetId).then((e) => {
        if (!cancelled) setTarget(e ?? null)
      })
    } else {
      setTarget(null)
    }
    return () => {
      cancelled = true
    }
  }, [proposal.targetId, proposal.targetType])

  const after = renderAfter(proposal, target)
  const before = target ? `${target.title}\n\n${target.body}` : '—'

  return (
    <div className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <div className="label mb-1">{t('setup.proposals.before')}</div>
        <pre className="card p-2 whitespace-pre-wrap text-xs leading-relaxed text-neutral-300 max-h-64 overflow-auto">
          {before}
        </pre>
      </div>
      <div>
        <div className="label mb-1">{t('setup.proposals.after')}</div>
        <pre className="card p-2 whitespace-pre-wrap text-xs leading-relaxed text-emerald-200 max-h-64 overflow-auto">
          {after}
        </pre>
      </div>
      {proposal.rationale && (
        <div className="col-span-2 text-xs text-neutral-400">
          <span className="label">{t('setup.proposals.rationale')}: </span>
          {proposal.rationale}
        </div>
      )}
    </div>
  )
}

function renderAfter(p: Proposal, target: Entry | null): string {
  switch (p.kind) {
    case 'append': {
      const body = `${target?.body ?? ''}\n\n${p.payload.body ?? ''}`.trim()
      return `${target?.title ?? p.payload.title ?? ''}\n\n${body}`
    }
    case 'merge': {
      return `${p.payload.title ?? target?.title ?? ''}\n\n${p.payload.body ?? target?.body ?? ''}`
    }
    case 'branch':
    case 'create': {
      const tagStr = p.payload.tags?.join(', ') ?? ''
      return `[${p.payload.type ?? target?.type ?? ''}] ${p.payload.title ?? ''}${
        tagStr ? `\n#${tagStr}` : ''
      }\n\n${p.payload.body ?? ''}`
    }
    case 'conflict': {
      return `(status → needs_attention)\n${p.payload.notes ?? ''}`
    }
    default:
      return JSON.stringify(p.payload, null, 2)
  }
}
