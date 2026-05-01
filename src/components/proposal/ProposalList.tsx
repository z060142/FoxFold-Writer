import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { ProposalDiff } from './ProposalDiff'
import {
  acceptProposal,
  listPendingProposals,
  rejectProposal,
} from '@/db/repositories'
import { useAppStore } from '@/store/useAppStore'

export function ProposalList() {
  const { t } = useTranslation()
  const proposals = useLiveQuery(() => listPendingProposals(), []) ?? []
  const [openId, setOpenId] = useState<string | null>(null)
  const openTab = useAppStore((s) => s.openTab)
  const setStatus = useAppStore((s) => s.setStatus)

  if (proposals.length === 0) {
    return (
      <div className="text-sm text-neutral-500 px-4 py-3">
        {t('setup.proposals.empty')}
      </div>
    )
  }

  async function onAccept(id: string) {
    const result = await acceptProposal(id)
    if (result?.entryId) {
      openTab(result.entryId)
      setStatus(`✔ proposal accepted → entry ${result.entryId}`)
    } else {
      setStatus(`✔ proposal accepted`)
    }
  }

  async function onReject(id: string) {
    await rejectProposal(id)
    setStatus(`× proposal rejected`)
  }

  return (
    <ul className="divide-y divide-neutral-800">
      {proposals.map((p) => (
        <li key={p.id} className="px-4 py-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-xs uppercase text-neutral-300">
              {t(`proposal.kind.${p.kind}`)}
            </span>
            <span className="text-neutral-200 truncate">
              {p.payload.title || p.payload.body?.slice(0, 60) || '(no content)'}
            </span>
            <span className="ml-auto flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOpenId(openId === p.id ? null : p.id)}
              >
                {t('setup.proposals.preview')}
              </Button>
              <Button size="sm" variant="primary" onClick={() => onAccept(p.id)}>
                {t('setup.proposals.accept')}
              </Button>
              <Button size="sm" onClick={() => onReject(p.id)}>
                {t('setup.proposals.reject')}
              </Button>
            </span>
          </div>
          {openId === p.id && (
            <div className="mt-3">
              <ProposalDiff proposal={p} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
