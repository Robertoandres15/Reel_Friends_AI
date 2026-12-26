// Fills the LOCAL test database with made-up people. Refuses any other host.
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-local.mjs
import { createClient } from "@supabase/supabase-js"

const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321"
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  console.error(`Refusing to seed ${new URL(url).hostname}. This script is for the local database only.`)
  process.exit(1)
}
if (!key) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY to the local key from `npx supabase status`.")
  process.exit(1)
}

const TEST_PASSWORD = "local-test-only" // Local database only.
const people = ["You", "Maya", "Dev", "Tomás", "Jo", "Priya", "Theo", "Stranger"]
const titles = {
  fight: { tmdb_id: 550, media_type: "movie", title: "Fight Club", poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg" },
  gump: { tmdb_id: 13, media_type: "movie", title: "Forrest Gump", poster_path: "/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg" },
  knight: { tmdb_id: 155, media_type: "movie", title: "The Dark Knight", poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg" },
  pulp: { tmdb_id: 680, media_type: "movie", title: "Pulp Fiction", poster_path: "/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg" },
  bad: { tmdb_id: 1396, media_type: "tv", title: "Breaking Bad" },
}

const db = createClient(url, key, { auth: { persistSession: false } })
const must = ({ data, error }) => {
  if (error) throw error
  return data
}

const ids = {}
for (const name of people) {
  const username = name.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase()
  const { user } = must(
    await db.auth.admin.createUser({
      email: `${username}@castd.test`,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { username, display_name: name },
    }),
  )
  ids[name] = user.id
}

const listOf = async (name, type) =>
  must(await db.from("lists").select("id").eq("user_id", ids[name]).eq("type", type).single()).id
const save = async (name, type, items) => {
  const list_id = await listOf(name, type)
  must(await db.from("list_items").insert(items.map((item) => ({ ...item, list_id }))))
}

// One friendship sent, the rest received, so counts must look in both directions.
must(
  await db.from("friends").insert([
    { user_id: ids.You, friend_id: ids.Maya, status: "accepted" },
    ...["Dev", "Tomás", "Jo", "Theo"].map((n) => ({ user_id: ids[n], friend_id: ids.You, status: "accepted" })),
    { user_id: ids.Priya, friend_id: ids.You, status: "pending" },
  ]),
)

await save("You", "wishlist", [titles.fight, titles.bad])
for (const name of ["Maya", "Dev", "Tomás", "Jo"]) await save(name, "wishlist", [titles.fight])
await save("Theo", "wishlist", [titles.bad])
// Neither of these may ever appear as a match: one is pending, one is a stranger.
await save("Priya", "wishlist", [titles.fight])
await save("Stranger", "wishlist", [titles.fight])
await save("Maya", "recommendations", [{ ...titles.knight, note: "Cried twice. Go in blind." }])
await save("Dev", "recommendations", [titles.pulp, titles.gump])

console.log(`Seeded ${people.length} made-up people. Sign in as you@castd.test.`)
