import { readFileSync } from "node:fs"
import path from "node:path"
import { PGlite } from "@electric-sql/pglite"
import type { SupabaseClient } from "@supabase/supabase-js"

const migration = (name: string) => readFileSync(path.join(__dirname, "../../supabase/migrations", name), "utf8")

/** A real Postgres in memory with our own tables, checks and functions. Nothing leaves this process. */
export async function testDb() {
  const pg = new PGlite()
  await pg.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    grant usage on schema auth to anon, authenticated;
    create table auth.users(id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;`)
  await pg.exec(migration("20261225000000_baseline.sql"))
  await pg.exec(migration("20261225000200_match_times.sql"))
  await pg.exec(migration("20261225000300_invites.sql"))
  await pg.exec(migration("20261225000400_night_details.sql"))
  await pg.exec(migration("20261226000500_report_and_block.sql"))
  return { pg, db: client(pg) }
}

type Row = Record<string, unknown>
const quote = (name: string) => `"${name}"`

/** The part of the Supabase client our match code uses, turned into SQL. */
function client(pg: PGlite): SupabaseClient {
  const run = async (sql: string, values: unknown[]) => {
    try {
      const { rows } = await pg.query<Row>(sql, values)
      const clean = rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])))
      return { data: clean, error: null }
    } catch (error) {
      return { data: null, error: error as { message: string; code: string } }
    }
  }
  const from = (table: string) => {
    const values: unknown[] = []
    const bind = (value: unknown) => `$${values.push(value)}`
    const where: string[] = []
    const order: string[] = []
    let verb = "select"
    let body = ""
    let columns = ""
    let one = false
    let slice = ""
    const insert = (added: Row | Row[], conflict = "") => {
      const rows = [added].flat()
      const keys = Object.keys(rows[0])
      verb = "insert"
      body = `(${keys.map(quote)}) values ${rows.map((row) => `(${keys.map((key) => bind(row[key] && typeof row[key] === "object" ? JSON.stringify(row[key]) : row[key]))})`)} ${conflict}`
      return query
    }
    const query = {
      select: (list: string) => ((columns = list), query),
      insert: (rows: Row | Row[]) => insert(rows),
      upsert: (row: Row | Row[], { onConflict }: { onConflict: string }) => insert(row, `on conflict (${onConflict}) do nothing`),
      update: (row: Row) => ((verb = "update"), (body = Object.entries(row).map(([k, v]) => `${quote(k)} = ${bind(v)}`).join()), query),
      delete: () => ((verb = "delete"), query),
      eq: (key: string, value: unknown) => (where.push(`${quote(key)} = ${bind(value)}`), query),
      neq: (key: string, value: unknown) => (where.push(`${quote(key)} <> ${bind(value)}`), query),
      in: (key: string, list: unknown[]) => (where.push(list.length ? `${quote(key)} in (${list.map(bind)})` : "false"), query),
      // Only the "a.eq.x,b.eq.x" form.
      or: (text: string) => {
        const either = text.split(",").map((part) => part.split(".eq.")).map(([key, value]) => `${quote(key)} = ${bind(value)}`)
        where.push(`(${either.join(" or ")})`)
        return query
      },
      gt: (key: string, value: unknown) => (where.push(`${quote(key)} > ${bind(value)}`), query),
      gte: (key: string, value: unknown) => (where.push(`${quote(key)} >= ${bind(value)}`), query),
      ilike: (key: string, value: unknown) => (where.push(`${quote(key)} ilike ${bind(value)}`), query),
      order: (key: string, { ascending = true } = {}) => (order.push(`${quote(key)}${ascending ? "" : " desc"}`), query),
      limit: (count: number) => ((slice = ` limit ${count}`), query),
      range: (from: number, to: number) => ((slice = ` limit ${to - from + 1} offset ${from}`), query),
      single: () => ((one = true), query),
      then: async (done: (answer: unknown) => unknown, failed?: (error: unknown) => unknown) => {
        const filter = where.length ? ` where ${where.join(" and ")}` : ""
        const back = columns ? ` returning ${columns}` : ""
        const sql =
          verb === "insert" ? `insert into ${table} ${body}${back}`
          : verb === "update" ? `update ${table} set ${body}${filter}${back}`
          : verb === "delete" ? `delete from ${table}${filter}${back}`
          : `select ${columns} from ${table}${filter}${order.length ? ` order by ${order}` : ""}${slice}`
        const answer = await run(sql, values)
        return Promise.resolve(one && answer.data ? { ...answer, data: answer.data[0] } : answer).then(done, failed)
      },
    }
    return query
  }
  const rpc = (name: string, args: Row) => {
    const keys = Object.keys(args)
    return run(`select * from ${name}(${keys.map((key, i) => `${key} => $${i + 1}`)})`, Object.values(args))
  }
  return { from, rpc } as unknown as SupabaseClient
}
