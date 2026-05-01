import * as Dialog from '@radix-ui/react-dialog'
import clsx from 'clsx'
import type { ReactNode } from 'react'

interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  side?: 'right' | 'left'
  width?: string
}

export function Drawer({
  open,
  onOpenChange,
  title,
  children,
  side = 'right',
  width = 'w-[420px]',
}: DrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40 data-[state=open]:animate-in data-[state=open]:fade-in" />
        <Dialog.Content
          className={clsx(
            'fixed top-0 bottom-0 z-50 flex flex-col',
            'bg-neutral-950 border-neutral-800 shadow-2xl',
            side === 'right' ? 'right-0 border-l' : 'left-0 border-r',
            width,
          )}
        >
          <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
            <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button className="btn btn-ghost text-sm" aria-label="close">
                ✕
              </button>
            </Dialog.Close>
          </header>
          <div className="flex-1 overflow-auto">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
