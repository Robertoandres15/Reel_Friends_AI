"use client"

import { type FormEvent, useState } from "react"
import { Button, focusRing } from "@/components/castd/button"
import { Person } from "@/components/castd/person"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import { COMMENT_MAX, type ListComment, type ListPage } from "@/lib/lists/types"
import { names } from "@/lib/matches/words"
import { cn } from "@/lib/utils"

type Props = {
  list: ListPage
  busy: boolean
  problem: string | null
  /** Resolves to true once it is posted. */
  onSend: (text: string) => Promise<boolean>
  onDelete: (commentId: string) => void
  onReport: (comment: ListComment) => void
  onClose: () => void
}

const dayOf = (at: string) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" })

/** Who liked the list, and what people said, oldest first. */
export function CommentsSheet({ list, busy, problem, onSend, onDelete, onReport, onClose }: Props) {
  const online = useOnline()
  const [text, setText] = useState("")
  const [deleting, setDeleting] = useState<string | null>(null)

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (text.trim() && (await onSend(text.trim()))) setText("")
  }

  return (
    <Sheet title="Likes and comments" onClose={onClose}>
      <p className="text-[16px] text-soft">{list.likedBy.length > 0 ? `${names(list.likedBy)} liked it.` : "No likes yet."}</p>
      {list.comments.length > 0 ? (
        <ul className="-mx-1 min-h-0 overflow-y-auto px-1">
          {list.comments.map((comment) => (
            <li key={comment.id} className="flex gap-3 border-t border-line py-3">
              <Person {...comment.person} size={36} decorative />
              <div className="min-w-0 flex-1">
                <p className="text-[16px] text-soft">
                  {comment.person.name}, {dayOf(comment.at)}
                </p>
                <p className="break-words text-[18px] leading-[1.35]">{comment.text}</p>
                {!comment.mine && (
                  <button
                    type="button"
                    aria-label={`Report or block ${comment.person.name}`}
                    onClick={() => onReport(comment)}
                    className={cn("-mb-2 h-11 rounded-sm text-[16px] text-soft underline underline-offset-4", focusRing, "focus-visible:-outline-offset-2")}
                  >
                    Report or block
                  </button>
                )}
              </div>
              {comment.canDelete && (
                <button
                  type="button"
                  disabled={busy || !online}
                  aria-label={`${deleting === comment.id ? "Confirm deleting" : "Delete"} the comment by ${comment.person.name}`}
                  onClick={() => (deleting === comment.id ? onDelete(comment.id) : setDeleting(comment.id))}
                  className={cn("-my-1 h-11 flex-none rounded-sm px-1 text-[16px] font-medium underline underline-offset-4 disabled:opacity-50", focusRing, "focus-visible:-outline-offset-2")}
                >
                  {deleting === comment.id ? "Delete it?" : "Delete"}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-line pt-4 text-[18px]">No comments yet.</p>
      )}
      <form onSubmit={send} className="flex flex-none items-end gap-2 border-t border-line pt-3">
        <label className="min-w-0 flex-1 text-[16px] text-soft">
          Add a comment
          <input
            value={text}
            maxLength={COMMENT_MAX}
            autoComplete="off"
            enterKeyHint="send"
            onChange={(event) => setText(event.target.value)}
            className={cn("mt-1.5 block h-12 w-full rounded-xl border-[1.5px] border-rule bg-house px-4 text-[17px] text-white", focusRing, "focus-visible:outline-offset-0")}
          />
        </label>
        <Button type="submit" size="sm" look="lamp" disabled={busy || !online || !text.trim()}>
          Send
        </Button>
      </form>
      <p role="alert" className="text-[16px] empty:hidden">
        {problem}
      </p>
      <Button size="sm" className="flex-none" onClick={onClose}>
        Close
      </Button>
    </Sheet>
  )
}
