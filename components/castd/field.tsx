import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react"
import { cn } from "@/lib/utils"
import { focusRing } from "./button"

const box = cn(
  "mt-1.5 block w-full appearance-none rounded-xl border-[1.5px] border-rule bg-house px-4 text-[18px] text-white placeholder:text-soft/70 disabled:border-line disabled:text-soft",
  focusRing,
  "focus-visible:outline-offset-0",
)

type Words = { label: string; hint?: ReactNode }

const Labelled = ({ label, hint, children }: Words & { children: ReactNode }) => (
  <label className="block min-w-0 text-[16px] text-soft">
    {label}
    {children}
    {hint && <span className="block pt-1.5 text-[15px] leading-[1.3]">{hint}</span>}
  </label>
)

export const Field = ({ label, hint, className, ...props }: Words & InputHTMLAttributes<HTMLInputElement>) => (
  <Labelled label={label} hint={hint}>
    <input className={cn(box, "h-12", className)} {...props} />
  </Labelled>
)

export const TextArea = ({ label, hint, className, ...props }: Words & TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <Labelled label={label} hint={hint}>
    <textarea className={cn(box, "resize-none py-3 leading-[1.35]", className)} {...props} />
  </Labelled>
)
