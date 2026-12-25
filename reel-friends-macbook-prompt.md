# Combine the old and new Reel Friends (Castd) fixes

You are in my local clone of `Robertoandres15/Reel_Friends_AI` on my MacBook. Combine two sets of fixes that have never been together, test them, and open a pull request. Don't merge, deploy to production, or submit to the App Store without asking me.

## Background

- **Old fixes** are probably only on this Mac. The live site (reel-friends.ai) was deployed by hand with the Vercel CLI from the `mobile-app-store-fix` branch, at commit `14038d7fb9cf104809c5e7c04e0ebd4561be2d9a`, "Fix login failing on capitalized/padded email input". That commit is not on GitHub.
- **New fixes** are on GitHub in `main`, merged as pull request #33 (merge commit `e4a84e7`).
- When #33 went live it dropped the old fixes, so the site was rolled back to Vercel deployment `dpl_GbtUNT4aZyW5neX7FpPrpdcYsW2W`.

### Old fixes to keep

1. Login works when the email has capital letters or spaces around it. Read `14038d7` for the details.
2. The live `app/explore/page.tsx` and `app/lists/page.tsx` differ from `main`. The reason is unknown, so find out from the local commits or uncommitted changes. SHA-1 of the live files (`shasum <file>`):
   - `app/explore/page.tsx`: `269952e7251617c434648f9b3cb8bf002998f317`
   - `app/lists/page.tsx`: `d2c923d50aaac465489790c726461d5179fa1ca3`
3. Any other local work not in `main`. The file comparison with the live site was incomplete, so there may be more.

### New fixes to keep (already in `main`)

1. The Share button works on movie and TV pages: `components/share-button.tsx`, `lib/share.ts`, and the `@capacitor/share` plugin.
2. `/explore/movie` and `/explore/tv` open without signing in (`middleware.ts`). Other protected pages still require login. Back goes to `/explore` when there is no history.
3. Toast messages are visible: `components/ui/toaster.tsx`, mounted in `app/client-layout.tsx`.

## Steps

1. **Look before changing anything.** Run `git status`, `git stash list`, `git branch -vv`, `git fetch origin`, and `git log --oneline origin/main..mobile-app-store-fix`. Don't discard, reset, clean or overwrite any local work. The manual deployment may have included uncommitted changes. If `14038d7` isn't here, check `git reflog` and other clones, then stop and tell me.
2. **Back up the old work.** If there are uncommitted source changes, show me what they are and ask before committing them. Don't commit build output (`build/`, `out/`, `ios/App/build/`), `.env` files or secrets. Then run `git push origin mobile-app-store-fix`. Never force-push.
3. **Combine.** Create `combine-live-and-main` from `origin/main` and merge `mobile-app-store-fix` into it. Resolve conflicts so both sets of fixes survive, and ask me if two changes really contradict each other.
4. **Confirm nothing was lost.** Summarize what changed in the Explore and Lists pages. Check that login, signup and password reset treat email the same way, and tell me before changing any that don't.
5. **Build.** Run `pnpm install`, `pnpm build`, then `pnpm mobile:build`. Commit the updated `ios/App/Podfile.lock`; it should now include `CapacitorShare`.
6. **Test on the web.**
   - Log in with a capitalized email and with spaces around it. I'll type my own password.
   - While signed out, a movie and a TV link open, but `/feed` and `/lists` go to login.
   - Adding to a wishlist shows a success message.
   - Explore and Lists work.
7. **Test on iPhone.** Run `npx cap open ios` and help me run the app on my phone. Check that Share opens the share sheet, cancelling it does nothing odd, and messages appear below the notch.
8. **Open a pull request** into `main` listing the old and new fixes and what was and wasn't tested. Then stop and give me the link.

## When I approve the release

- Production was rolled back, so Vercel may not put new `main` deployments live automatically. After merging, check which deployment serves www.reel-friends.ai, and promote the new one only once I say so.
- Release the website before the iPhone app. Shared links depend on the website change.
- From then on, deploy from `main` rather than by hand from a branch, so this doesn't happen again.
