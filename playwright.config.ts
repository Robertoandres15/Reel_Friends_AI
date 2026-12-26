import { defineConfig } from "@playwright/test"

// Tests a production build kept in .next-screens, apart from normal builds.
// Uses the Chrome already on this computer. The database address is overridden so
// these tests can never reach the live project named in .env.local.
// Pages get made-up answers from the tests; a small stand-in server handles sign-in.
export default defineConfig({
  testDir: "tests/screens",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 4,
  use: { actionTimeout: 8000, baseURL: "http://localhost:3100", channel: "chrome", viewport: { width: 393, height: 852 }, hasTouch: true, serviceWorkers: "block" },
  webServer: [
    { command: "node tests/screens/auth-server.mjs", url: "http://127.0.0.1:54329/health" },
    {
    command: "node_modules/.bin/next build && node_modules/.bin/next start -p 3100",
    url: "http://localhost:3100/dev.preview",
    timeout: 120_000,
    env: {
      CASTD_SCREEN_TEST: "1",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54329",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-only",
      NEXT_PUBLIC_API_BASE_URL: "",
    },
  }],
})
