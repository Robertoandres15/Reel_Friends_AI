import Link from "next/link"
import { AuthPage, authActions } from "@/components/auth/auth-page"
import { Button } from "@/components/castd/button"

export default function CheckEmailPage() {
  return (
    <AuthPage title="Check your email" intro="We sent you a link. Open it to confirm your address and finish making your account.">
      <div className={authActions}>
        <Button asChild>
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
      </div>
    </AuthPage>
  )
}
