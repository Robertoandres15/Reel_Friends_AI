"use client"

import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, action, ...props }) => (
        <Toast key={id} {...props}>
          <div className="grid gap-1">
            {title && <ToastTitle>{title}</ToastTitle>}
            {description && (
              <ToastDescription asChild>
                <div>{description}</div>
              </ToastDescription>
            )}
          </div>
          {action}
          {/* Always visible: touch screens have no hover to reveal it. */}
          <ToastClose className="opacity-100" />
        </Toast>
      ))}
      {/* "dark" matches the app's look; the top padding clears the iPhone notch. */}
      <ToastViewport className="dark pointer-events-none pt-[calc(1rem+var(--safe-area-inset-top,0px))]" />
    </ToastProvider>
  )
}
