import clsx from 'clsx'
import type { ReactNode } from 'react'

interface TabBarProps {
  tabs: { id: string; label: string; dirty?: boolean }[]
  active: string | null
  onSelect: (id: string) => void
  onClose?: (id: string) => void
  trailing?: ReactNode
}

export function TabBar({ tabs, active, onSelect, onClose, trailing }: TabBarProps) {
  return (
    <div className="flex items-stretch border-b border-neutral-800 bg-neutral-900 overflow-x-auto">
      {tabs.map((t) => (
        <div
          key={t.id}
          className={clsx(
            'group flex items-center gap-2 px-3 py-1.5 text-sm border-r border-neutral-800 cursor-pointer select-none',
            active === t.id ? 'bg-neutral-950 text-white' : 'text-neutral-300 hover:bg-neutral-800',
          )}
          onClick={() => onSelect(t.id)}
          role="tab"
          aria-selected={active === t.id}
        >
          <span className="truncate max-w-[14rem]">{t.label}</span>
          {t.dirty && <span className="h-1.5 w-1.5 rounded-full bg-blue-400" aria-label="unsaved" />}
          {onClose && (
            <button
              className="opacity-50 hover:opacity-100 ml-1 text-xs"
              onClick={(e) => {
                e.stopPropagation()
                onClose(t.id)
              }}
              aria-label={`close ${t.label}`}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      <div className="ml-auto flex items-center pr-2">{trailing}</div>
    </div>
  )
}
