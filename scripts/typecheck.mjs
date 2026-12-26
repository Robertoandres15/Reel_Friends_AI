// Runs tsc and fails on any type error that wasn't there before the redesign.
// `node scripts/typecheck.mjs --update` rewrites the list after old files are replaced.
import { spawnSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const BASELINE = new URL("./typecheck-baseline.json", import.meta.url)
const { stdout, status, error } = spawnSync("node_modules/.bin/tsc", ["--noEmit", "--pretty", "false"], { encoding: "utf8" })
if (error) throw error

const errors = stdout.split("\n").filter((line) => /error TS\d+/.test(line))
if (status !== 0 && errors.length === 0) {
  console.error(stdout)
  process.exit(1)
}
const found = {}
for (const line of errors) {
  const file = line.split("(")[0]
  found[file] = (found[file] ?? 0) + 1
}

if (process.argv.includes("--update")) {
  writeFileSync(BASELINE, `${JSON.stringify(found, null, 2)}\n`)
  console.log(`Recorded ${errors.length} known errors.`)
  process.exit(0)
}

const known = JSON.parse(readFileSync(BASELINE, "utf8"))
const worse = Object.keys(found).filter((file) => found[file] > (known[file] ?? 0))
if (worse.length) {
  console.error(errors.filter((line) => worse.includes(line.split("(")[0])).join("\n"))
  process.exit(1)
}
console.log(`No new type errors (${errors.length} known, in old files).`)
