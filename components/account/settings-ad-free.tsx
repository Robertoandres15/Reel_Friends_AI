"use client"

import { useState } from "react"
import { Button } from "@/components/castd/button"
import { Sheet } from "@/components/castd/sheet"
import { useOnline } from "@/components/castd/states"
import { call } from "@/components/now/api"

export type Plan = { active: boolean; until: string | null }

const dateWords = (date: string) => new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })

/** Works as it did before the redesign: no card is charged yet. */
export function AdFree({ plan, onChange }: { plan: Plan; onChange: (plan: Plan) => void }) {
  const online = useOnline()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const subscribe = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const { paymentIntentId } = await call<{ paymentIntentId: string }>("/api/subscription/create-payment-intent", "POST")
      await new Promise((resolve) => setTimeout(resolve, 2000))
      const { subscription } = await call<{ subscription: { expires_at: string } }>("/api/subscription/confirm-payment", "POST", { paymentIntentId })
      onChange({ active: true, until: subscription.expires_at })
      setAsking(false)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (plan.active)
    return (
      <>
        <p className="text-[30px] font-medium leading-[1.1]">You’re ad-free</p>
        {plan.until && <p className="pt-3 text-[18px] leading-[1.4] text-soft">Until {dateWords(plan.until)}. It ends on its own, and you can subscribe again any time.</p>}
      </>
    )
  return (
    <>
      <p className="text-[30px] font-medium leading-[1.1]">Castd without ads for $2.99 a year</p>
      <p className="pt-3 text-[18px] leading-[1.4] text-soft">It also helps pay for building the app.</p>
      <div className="mt-auto pt-8">
        <Button look="lamp" className="w-full" disabled={!online} onClick={() => setAsking(true)}>
          Subscribe for $2.99 a year
        </Button>
      </div>
      {asking && (
        <Sheet title="One year without ads" onClose={() => !busy && setAsking(false)}>
          <p className="flex justify-between text-[19px]">
            <span>365 days from today</span>
            <span>$2.99</span>
          </p>
          <p role="alert" className="text-[17px] font-medium empty:hidden">
            {failed ? "That payment didn’t go through. Try again." : ""}
          </p>
          <Button look="lamp" className="flex-none" disabled={busy || !online} onClick={subscribe}>
            {busy ? "Processing" : "Subscribe now"}
          </Button>
          <Button look="plain" size="sm" className="flex-none" disabled={busy} onClick={() => setAsking(false)}>
            Not now
          </Button>
        </Sheet>
      )}
    </>
  )
}
