import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import type { ButtonHTMLAttributes } from "react"
import { cn } from "@/lib/utils"
import { Icon, type IconName } from "./icons"

export const focusRing =
  "outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-white"

/** A link inside a sentence. */
export const textLink = cn("rounded-sm text-white underline decoration-1 underline-offset-4", focusRing)

const styles = cva(
  cn(
    "flex min-w-[44px] select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium",
    "transition-[transform,opacity] duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
    "disabled:pointer-events-none disabled:opacity-50",
    focusRing,
  ),
  {
    variants: {
      look: {
        lamp: "bg-lamp text-house",
        outline: "border-[1.5px] border-white bg-house/60 text-white",
        plain: "text-white",
      },
      size: {
        lg: "h-[72px] px-6 text-[25px]",
        md: "h-[58px] px-3 text-[19px]",
        sm: "h-12 px-4 text-[18px]",
        round: "size-[58px] flex-none",
      },
    },
    defaultVariants: { look: "outline", size: "md" },
  },
)

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof styles> & { asChild?: boolean }

export function Button({ look, size, asChild, className, type = "button", ...props }: Props) {
  const classes = cn(styles({ look, size }), className)
  if (asChild) return <Slot className={classes} {...props} />
  return <button type={type} className={classes} {...props} />
}

/** A pill with a small hint under it, such as "Skip / swipe left". */
export function HintButton({
  icon,
  label,
  hint,
  arrow,
  look = "outline",
  className,
  ...props
}: Omit<Props, "asChild" | "size" | "children"> & { icon: IconName; label: string; hint: string; /** The key that does the same, named on the website. */ arrow?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-1.5", className)}>
      <Button look={look} {...props} className="w-full">
        <Icon name={icon} />
        {label}
      </Button>
      <span aria-hidden="true" className="text-[14px] leading-[1.2] text-soft">
        <span className={arrow && "lg:hidden"}>{hint}</span>
        {arrow && <span className="hidden lg:inline">{arrow} arrow</span>}
      </span>
    </div>
  )
}
