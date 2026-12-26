"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"
import { Poster, Stage } from "@/components/castd/artwork"
import { Button, focusRing } from "@/components/castd/button"
import { Icon } from "@/components/castd/icons"
import { Person } from "@/components/castd/person"
import { SafeImage } from "@/components/castd/safe-image"
import { ErrorState, LoadingState, MessageState, OfflineNotice, useOnline } from "@/components/castd/states"
import { RoundButton, TopButtons } from "@/components/castd/top-buttons"
import { showtimesUrl } from "@/components/matches/api"
import { HOUSE_ART, SignedOutError } from "@/components/now/api"
import { useLoad } from "@/components/now/use-now"
import { names } from "@/lib/matches/words"
import { plural } from "@/lib/now/format"
import { type MediaType, parseKey } from "@/lib/now/types"
import { shareTitle } from "@/lib/share"
import type { MyList, Providers, TitleInfo, TitlePage, TitleSocial } from "@/lib/title/types"
import { cn } from "@/lib/utils"
import { addTitle, getTitle, recommendTitle, removeTitle } from "./api"
import { ListsSheet } from "./lists-sheet"
import { RecommendSheet } from "./recommend-sheet"

/** C3, for movies and series. Shared links open here, so it also works signed out. */
export function TitleScreen({ mediaType }: { mediaType: MediaType }) {
  const key = `${mediaType}-${useSearchParams().get("id") ?? ""}`
  return parseKey(key) ? <Loader key={key} titleKey={key} /> : <Missing />
}

function Loader({ titleKey }: { titleKey: string }) {
  const { state, reload } = useLoad(useCallback(() => getTitle(titleKey), [titleKey]))
  if (state.status === "ready") return state.data === "missing" ? <Missing /> : <Title {...state.data} />
  return (
    <Stage art={HOUSE_ART}>
      <TopButtons />
      <OfflineNotice />
      {state.status === "loading" ? <LoadingState /> : <ErrorState onRetry={reload} />}
    </Stage>
  )
}

function Missing() {
  return (
    <Stage art={HOUSE_ART}>
      <TopButtons />
      <MessageState
        title="We can’t find that title"
        action={
          <Button asChild look="lamp">
            <Link href="/everything">Search for it</Link>
          </Button>
        }
      >
        The link may be old or incomplete.
      </MessageState>
    </Stage>
  )
}

const headline = (title: string) => {
  const longestWord = Math.max(...title.split(/\s+/).map((word) => word.length))
  if (title.length > 70 || longestWord > 18) return "text-[28px] leading-[1.08]"
  return title.length > 48 ? "text-[33px] leading-[1.06]" : "text-[38px] leading-[1.04]"
}

function Title({ title, social: loaded }: TitlePage) {
  const router = useRouter()
  const online = useOnline()
  const [social, setSocial] = useState(loaded)
  const [sheet, setSheet] = useState<"lists" | "recommend" | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const { art } = title

  const saved = social?.wishlists.filter((list) => list.itemId) ?? []

  /** Runs one change. On failure nothing on screen moves except the message. */
  const change = async (work: Promise<TitleSocial>, done: (now: TitleSocial) => string | null) => {
    setBusy(true)
    setNote(null)
    try {
      const now = await work
      setSocial(now)
      setNote(done(now))
      return true
    } catch (error) {
      if (error instanceof SignedOutError) router.push("/auth/login")
      else setNote("That didn’t go through. Try again.")
      return false
    } finally {
      setBusy(false)
    }
  }

  const savedNote = (now: TitleSocial) => {
    const list = now.wishlists.find((each) => each.itemId)
    if (!list) return null
    return now.savedBy.length ? `Saved to ${list.name}. ${names(now.savedBy)} saved it too.` : `Saved to ${list.name}.`
  }
  const add = () => {
    if (!social) return router.push("/auth/login")
    if (saved.length > 0 || social.wishlists.length > 1) {
      setNote(null)
      return setSheet("lists")
    }
    void change(addTitle(title), savedNote)
  }
  const toggle = (list: MyList) =>
    change(list.itemId ? removeTitle(title, list.itemId) : addTitle(title, { listId: list.id }), () => null)
  const openRecommend = () => {
    if (!social) return router.push("/auth/login")
    setNote(null)
    setSheet("recommend")
  }
  const closeAfter = async (work: Promise<TitleSocial>, words: string) => {
    if (await change(work, () => words)) setSheet(null)
  }

  const share = async () => {
    const result = await shareTitle(title.mediaType, title.tmdbId, title.title)
    if (result === "copied") setNote("Link copied.")
    if (result === "failed") setNote("The link couldn’t be shared.")
  }

  const match = saved.length > 0 && social!.savedBy.length > 0

  return (
    <Stage art={art.kind === "poster" ? art : HOUSE_ART} className="overflow-clip">
      {art.kind === "tall" && (
        <div aria-hidden="true" className="absolute inset-x-0 -top-[110px] -z-10 h-[720px] md:top-0 md:h-[620px]">
          <picture>
            {art.wide && <source media="(min-width: 1024px)" srcSet={art.wide.src} />}
            <SafeImage src={art.src} alt="" className="size-full object-cover lg:object-[50%_25%]" />
          </picture>
        </div>
      )}
      <TopButtons>
        <RoundButton icon="share" label="Share" onClick={share} />
      </TopButtons>
      <OfflineNotice />
      {art.kind === "poster" ? (
        <div className="flex min-h-[212px] flex-1 flex-col px-gutter pb-8 pt-1">
          <Poster src={art.src} title={title.title} />
        </div>
      ) : (
        <div className="min-h-[140px] flex-1 short:min-h-[110px]" />
      )}
      <main
        className={cn(
          "relative flex flex-col gap-[13px] px-gutter [&>*]:w-full [&>*]:max-w-[520px]",
          art.kind === "tall" &&
            "before:absolute before:inset-x-0 before:-top-[132px] before:bottom-0 before:-z-10 before:!max-w-none before:bg-[linear-gradient(to_bottom,rgba(9,11,14,0),rgba(9,11,14,0.82)_130px,#090B0E_210px)]",
        )}
      >
        <h1 className={cn("break-words font-normal", headline(title.title))}>{title.title}</h1>
        {title.facts && <p className="text-[16px] text-soft">{title.facts}</p>}
        {title.overview && <Overview text={title.overview} />}
        {social && <FriendsLine social={social} />}
        <WhereToWatch title={title} />
        {/* Always in reach, however long the page is. */}
        <div
          className="sticky bottom-0 z-10 -mx-gutter -mt-[13px] flex !w-auto !max-w-[calc(520px+2*var(--gutter))] flex-col gap-2 px-gutter pb-[var(--safe-bottom)] pt-[13px]"
          style={{ backgroundColor: art.kind === "poster" ? art.background : "#090B0E" }}
        >
          <p role="status" className="text-[16px] empty:hidden">
            {!sheet && note}
            {!sheet && note && match && (
              <>
                {" "}
                <Link href={`/matches?id=${title.key}`} className={cn("inline-flex min-h-[44px] items-center font-medium text-lamp underline underline-offset-4", focusRing)}>
                  Open match
                </Link>
              </>
            )}
          </p>
          <div className="grid grid-cols-[1.4fr_1fr] gap-2.5">
            <Button look={saved.length ? "outline" : "lamp"} className="text-[20px]" disabled={busy || !online} onClick={add}>
              <Icon name={saved.length ? "check" : "plus"} />
              {saved.length ? "Saved" : "Add to list"}
            </Button>
            <Button className="px-2" disabled={busy || !online} onClick={openRecommend}>
              {social?.recommendation ? "Your note" : "Recommend"}
            </Button>
          </div>
        </div>
      </main>
      {sheet === "lists" && (
        <ListsSheet
          title={title.title}
          lists={social!.wishlists}
          busy={busy || !online}
          problem={note}
          onToggle={toggle}
          onCreate={(newList) => change(addTitle(title, { newList }), () => null)}
          onClose={() => {
            setSheet(null)
            setNote(savedNote(social!))
          }}
        />
      )}
      {sheet === "recommend" && (
        <RecommendSheet
          title={title.title}
          current={social!.recommendation}
          busy={busy || !online}
          problem={note}
          onSend={(words) => closeAfter(recommendTitle(title, words), "Your friends will see it on their Now screen.")}
          onStop={() => closeAfter(removeTitle(title, social!.recommendation!.itemId), "You’re no longer recommending it.")}
          onClose={() => {
            setSheet(null)
            setNote(null)
          }}
        />
      )}
    </Stage>
  )
}

const LONG_OVERVIEW = 190

function Overview({ text }: { text: string }) {
  const [open, setOpen] = useState(text.length <= LONG_OVERVIEW)
  return (
    <div>
      <p className={cn("leading-[1.38]", !open && "line-clamp-3")}>{text}</p>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className={cn("-mb-3 min-h-[44px] pr-4 text-left font-medium", focusRing)}>
          Read more
        </button>
      )}
    </div>
  )
}

const FACES = 4

function FriendsLine({ social: { savedBy, recommendedBy } }: { social: TitleSocial }) {
  const people = [...new Map([...savedBy, ...recommendedBy].map((person) => [person.id, person])).values()]
  if (people.length === 0) return null
  const quoted = recommendedBy.find((person) => person.note)
  const recommended = quoted
    ? `${quoted.name}: “${quoted.note}”`
    : recommendedBy.length > 0 && `${names(recommendedBy)} ${recommendedBy.length === 1 ? "recommends" : "recommend"} it`
  return (
    <div className="flex items-center gap-3">
      <span className="flex flex-none">
        {people.slice(0, FACES).map((person, i) => (
          <Person key={person.id} {...person} size={36} ring="cutout" className={i > 0 ? "-ml-[9px]" : undefined} />
        ))}
      </span>
      <p className="min-w-0 text-[16px] leading-[1.25]">
        {savedBy.length > 0 && <span className="block">{plural(savedBy.length, "friend", "friends")} saved it</span>}
        {recommended && <span className="line-clamp-3 break-words text-soft">{recommended}</span>}
      </p>
    </div>
  )
}

const NAMED = 3
const some = (all: string[]) => (all.length > NAMED + 1 ? `${all.slice(0, NAMED).join(", ")} and ${all.length - NAMED} more` : all.join(", "))

/** No prices: we have no source for them. */
function WhereToWatch({ title }: { title: TitleInfo }) {
  const { stream, rent, buy, link }: Providers = title.providers
  const services = [
    { label: "Stream", names: stream },
    { label: "Rent", names: rent },
    { label: "Buy", names: buy },
  ].filter((row) => row.names.length > 0)

  if (!title.inTheaters && services.length === 0) {
    return <p className="border-t border-rule/60 pt-3 text-[16px] text-soft">Not in US theaters or on a US service we know of.</p>
  }
  return (
    <div>
      {title.inTheaters && <Row label="Theater" text="In theaters now" action="Showtimes" href={showtimesUrl(title.title)} />}
      {services.map((row) => (
        <Row key={row.label} label={row.label} text={some(row.names)} action="Options" href={link} />
      ))}
      {services.length > 0 && <p className="border-t border-rule/60 pt-2 text-[14px] text-soft">US services, from JustWatch</p>}
    </div>
  )
}

function Row({ label, text, action, href }: { label: string; text: string; action: string; href: string | null }) {
  const className = "grid min-h-[46px] grid-cols-[78px_1fr_auto] items-center gap-x-0 border-t border-rule/60 py-1"
  const inside = (
    <>
      <span className="font-semibold">{label}</span>
      <span className="line-clamp-2 pr-3 text-[16px] leading-[1.2] text-soft">{text}</span>
      {href && <span className="font-medium text-lamp">{action}</span>}
    </>
  )
  if (!href) return <div className={className}>{inside}</div>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn(className, focusRing)}>
      {inside}
    </a>
  )
}
