"use client"

import * as Dialog from "@radix-ui/react-dialog"
import type { ReactNode } from "react"

/** A panel from the bottom of the screen. Escape or a tap outside closes it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-house/70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[80dvh] max-w-[520px] flex-col gap-4 rounded-t-3xl bg-panel px-6 pb-[var(--safe-bottom)] pt-6 text-white antialiased outline-none sm:bottom-6 sm:rounded-3xl"
        >
          <Dialog.Title className="text-[22px] font-medium leading-tight">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
