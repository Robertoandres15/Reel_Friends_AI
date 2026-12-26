import { Person } from "@/components/castd/person"
import type { PersonRow } from "@/lib/account/load"

export const nameOf = (person: Pick<PersonRow, "display_name" | "username">) => person.display_name?.trim() || person.username || "Friend"

export function PersonHeader({ person }: { person: PersonRow }) {
  const name = nameOf(person)
  return (
    <header className="flex flex-col gap-4 pb-6">
      <Person id={person.id} name={name} photo={person.avatar_url} size={104} decorative />
      <div>
        <h1 className={`break-words font-medium ${name.length > 24 ? "text-[30px] leading-[1.1]" : "text-[44px] leading-[1.02]"}`}>{name}</h1>
        {person.username && <p className="break-words pt-1.5 text-[18px] text-soft">@{person.username}</p>}
      </div>
      {person.bio && <p className="whitespace-pre-line break-words text-[18px] leading-[1.4]">{person.bio}</p>}
    </header>
  )
}
