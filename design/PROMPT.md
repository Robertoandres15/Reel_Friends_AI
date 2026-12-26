Redesign Castd's UI in this repo to match the approved design in `design/`. Castd is a social app for deciding what to watch with friends: Next.js and Tailwind, shipped to iPhone through Capacitor, and also a responsive website.

## Design files
- `design/reference/*.png`: what each screen must look like (phones 393x852, website 1440 wide)
- `design/screens/*.html`: the same screens as plain HTML. Take exact sizes, spacing and colors from here, but rebuild them as our own components. Don't paste the inline styles.
- `design/screens/C14-Match-Motion.html`: the match animation. Open it in a browser. The timings are listed beside the phone.
- `design/sample-art/`: invented artwork and faces, for reference only. Never ship them. Use our real title and profile data.

## Step 1: look first, then stop
Before changing any code, read the repo and look at every reference image. Then give me:
1. A map from each current route and component to its new screen
2. What data each new screen needs that we don't have yet
3. Any database changes, with the reason for each
4. A build plan in small phases, and your questions

Wait for my approval before you write code.

## The idea: "One at a Time"
One title fills the screen. You decide, and the next one arrives. The artwork is the interface, with almost nothing on top of it.

## Look
- Colors: house black #090B0E, panel #12151A, lamp #FFE2A8 (main button and key status only), white, soft grey #D5D8DC, rule grey #767C86
- Type: Jost only (300 for giant times, 400 for titles, 500 for headings and buttons, 600 for small emphasis). Load it with next/font.
- Main buttons are filled with lamp, secondary ones are outlined, and both are fully rounded
- Put these in the Tailwind theme as tokens
- Remove the purple gradients, translucent cards, Inter and the old bottom bar

## Screens
- Navigation: three words at the top (Now, Matches, Lists), plus the profile photo
- C1 Now: one queue in order: matches, friends' recommendations, picks for you. Tapping the progress bar opens C10.
- C2 and C2b Match: yes or no, then showtimes once everyone is in
- C3 Title page. C4 Lists, one list per view, with public or private, likes and comments.
- C5 to C7 Day one: save eight titles, invite a friend, and a Matches screen that is useful before the first match
- C8 A night at home. C9 A series, tracked by season and episode.
- C10 Everything at a glance
- C11 The layout for titles that only have a normal poster
- CW1 Landing page. CW2 Signed-in website.

These have no approved design yet: search, friends, notifications, settings, sign-in. Keep them working and restyle them with the same tokens. Put search on C10, and friends, notifications and settings behind the profile photo.

## Rules
- A match appears when two or more friends have saved the same title. Everyone in it must say yes before showtimes open. Keep that threshold, and the number eight, in one config file because I may change them.
- In theaters: show showtimes and link out to buy tickets. Otherwise: plan a night at home. Series: track progress together.
- Never invent data. If we have no source for showtimes, prices or seats, hide that part and tell me.
- Artwork: use a tall image without text when our title data has one. Otherwise use C11, with the background color taken from the poster.
- The match beam is drawn in code over the artwork. The sample film has its own lighthouse. For every other title, bring the beam in from the right edge at the same height.

## Quality bar
- Every swipe also has a visible button. Ignore swipes that start within 24px of the left edge, so they don't fight the iOS back gesture.
- Touch targets at least 44x44pt. Text contrast at least 4.5:1, or 3:1 at 24px and larger, checked against bright artwork as well as dark.
- Respect iPhone safe areas. No layout breaks at 375x667, 393x852, 768 or 1440 wide, or with very long titles.
- Animate only transform and opacity. Support Reduce Motion. Use Capacitor Haptics where C14 notes a vibration.
- Build loading, empty, error and offline states for every screen.
- Real labels for VoiceOver, and full keyboard use on the website.

## Existing problems to check
- My profile shows 2 friends, but the Friends page shows 19
- The same list shows 7 items on one page and 9 on another
- Friends' profile photos show as blank circles

## How to work
- Work on a new branch, one phase at a time. Start with tokens and shared components, then C1, then C2 with its animation.
- Don't change sign-in, database security rules or production data. Show me any migration before you run it.
- After each phase, run the type check, lint and tests. Take screenshots at 393x852 and compare them with the reference images. Fix the differences, then show me both and stop for my review.
