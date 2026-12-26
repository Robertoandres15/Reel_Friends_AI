import Link from "next/link"
import { AuthPage, authActions } from "@/components/auth/auth-page"
import { Button } from "@/components/castd/button"

export default function AuthCodeErrorPage() {
  return (
    <AuthPage title="That link didn’t work" intro="It may have expired or been used already. Try again, or ask us for help if it keeps happening.">
      <div className={authActions}>
        <Button asChild look="lamp">
          <Link href="/auth/signup">Try again</Link>
        </Button>
        <Button asChild>
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
        <Button asChild look="plain" size="sm">
          <Link href="/support">Get help</Link>
        </Button>
      </div>
    </AuthPage>
  )
}
