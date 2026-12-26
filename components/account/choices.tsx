import { Icon } from "@/components/castd/icons"
import { cn } from "@/lib/utils"

const pill = cn(
  "flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-rule px-[18px] text-[18px] has-[:checked]:border-white has-[:checked]:bg-white has-[:checked]:text-house",
  "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-white",
)
const legend = "pb-3 text-[18px] text-soft"

/** Pick any number. */
export function Several({ label, options, chosen, onToggle }: { label: string; options: string[]; chosen: string[]; onToggle: (option: string) => void }) {
  return (
    <fieldset>
      <legend className={legend}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className={pill}>
            <input type="checkbox" className="sr-only" checked={chosen.includes(option)} onChange={() => onToggle(option)} />
            {chosen.includes(option) && <Icon name="check" size={18} />}
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Pick one. */
export function One({ label, name, options, chosen, onChoose }: { label: string; name: string; options: readonly (readonly [string, string])[]; chosen: string; onChoose: (value: string) => void }) {
  return (
    <fieldset>
      <legend className={legend}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, words]) => (
          <label key={value} className={pill}>
            <input type="radio" name={name} value={value} className="sr-only" checked={chosen === value} onChange={() => onChoose(value)} />
            {words}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
