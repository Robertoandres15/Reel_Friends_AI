"use client"

import { type FormEvent, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import type { ListInfo, ListType } from "@/lib/lists/types"
import { titleCount } from "@/lib/lists/words"
import { LIST_NAME_MAX } from "@/lib/title/types"
import { cn } from "@/lib/utils"

export type ListValues = { name: string; type: ListType; isPublic: boolean }

type Props = {
  /** The list being changed. Missing for a new one. */
  list?: ListInfo
  count?: number
  busy: boolean
  problem: string | null
  onSave: (values: ListValues) => void
  onDelete?: () => void
  onClose: () => void
}

/** Makes a list, or changes its name and who can see it. */
export function ListFormSheet({ list, count = 0, busy, problem, onSave, onDelete, onClose }: Props) {
  const online = useOnline()
  const [name, setName] = useState(list?.name ?? "")
  const [type, setType] = useState<ListType>("wishlist")
  const [isPublic, setIsPublic] = useState(list?.isPublic ?? true)
  const [deleting, setDeleting] = useState(false)
  const alert = (
    <p role="alert" className="text-[16px] empty:hidden">
      {problem}
    </p>
  )

  if (deleting && list) {
    return (
      <Sheet title={`Delete ${list.name}?`} onClose={onClose}>
        <p className="text-[18px] text-soft">
          {count > 0 ? `Its ${titleCount(count)}, likes and comments go too.` : "Its likes and comments go too."} This can’t be undone.
        </p>
        {alert}
        <Button disabled={busy || !online} onClick={onDelete}>
          Delete list
        </Button>
        <Button look="lamp" autoFocus onClick={() => setDeleting(false)}>
          Keep it
        </Button>
      </Sheet>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim()) onSave({ name: name.trim(), type: list?.type ?? type, isPublic })
  }

  return (
    <Sheet title={list ? "Edit list" : "New list"} onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-col gap-4">
        <div className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1 pb-1">
          <label className="text-[16px] text-soft">
            Name
            <input
              value={name}
              maxLength={Math.max(LIST_NAME_MAX, list?.name.length ?? 0)}
              autoComplete="off"
              placeholder="Rainy days"
              onChange={(event) => setName(event.target.value)}
              className={cn("mt-1.5 block h-12 w-full rounded-xl border-[1.5px] border-rule bg-house px-4 text-[18px] text-white placeholder:text-soft", focusRing, "focus-visible:outline-offset-0")}
            />
          </label>
          {!list && (
            <Choice
              label="What is it for?"
              value={type}
              onChange={setType}
              options={[
                { value: "wishlist", name: "Wishlist", hint: "Things you want to watch." },
                { value: "recommendations", name: "Recommend", hint: "Things friends should watch." },
              ]}
            />
          )}
          <Choice
            label="Who can see it?"
            value={isPublic ? "public" : "private"}
            onChange={(value) => setIsPublic(value === "public")}
            options={[
              { value: "public", name: "Public", hint: "Anyone on Castd can like it and comment." },
              { value: "private", name: "Private", hint: (list?.type ?? type) === "wishlist" ? "Only you. Its titles never make a match." : "Only you. Friends won’t get its titles." },
            ]}
          />
        </div>
        {alert}
        <Button look="lamp" type="submit" className="flex-none" disabled={busy || !online || !name.trim()}>
          {list ? "Save" : "Create list"}
        </Button>
        <div className="flex flex-none gap-2.5">
          {onDelete && (
            <Button size="sm" className="flex-1" onClick={() => setDeleting(true)}>
              Delete list
            </Button>
          )}
          <Button look="plain" size="sm" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
  )
}

type ChoiceProps<T extends string> = {
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; name: string; hint: string }[]
}

function Choice<T extends string>({ label, value, onChange, options }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="text-[16px] text-soft">{label}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="cursor-pointer rounded-xl border-[1.5px] border-rule bg-house p-3 has-[:checked]:border-lamp has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-white"
          >
            <input type="radio" name={label} className="sr-only" checked={value === option.value} onChange={() => onChange(option.value)} />
            <span className={cn("block text-[18px] font-medium", value === option.value && "text-lamp")}>{option.name}</span>
            <span className="block text-[15px] leading-[1.25] text-soft">{option.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
