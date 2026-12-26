import { cn } from "@/lib/utils"

const sizes = {
  sm: ["pr-[15px] text-[30px] tracking-[0.6px]", "top-1 h-[23px] w-[13px]"],
  md: ["pr-[17px] text-[34px] tracking-[0.7px]", "top-1 h-[27px] w-[14px]"],
  lg: ["pr-[19px] text-[38px] tracking-[0.8px]", "top-[5px] h-[30px] w-4"],
}

/** The name with its small beam of light. */
export function Wordmark({ size = "sm", beam = "bg-current", className }: { size?: keyof typeof sizes; beam?: string; className?: string }) {
  const [text, light] = sizes[size]
  return (
    <div role="img" aria-label="Castd" className={cn("relative w-max", text, "leading-none", className)}>
      castd
      <span aria-hidden="true" className={cn("absolute right-0 [clip-path:polygon(0_42%,100%_0,100%_100%,0_58%)]", light, beam)} />
    </div>
  )
}
