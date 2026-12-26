// Stands in for Supabase sign-in during screen tests, so pages behind it open. Knows one made-up person.
import { createServer } from "node:http"

const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "you@castd.test" }

createServer((request, response) => {
  response.setHeader("Access-Control-Allow-Origin", request.headers.origin ?? "*")
  response.setHeader("Access-Control-Allow-Headers", request.headers["access-control-request-headers"] ?? "*")
  response.setHeader("Content-Type", "application/json")
  const signedIn = request.headers.authorization?.startsWith("Bearer test.")
  if (request.url === "/auth/v1/user" && request.method === "GET" && !signedIn) response.statusCode = 401
  response.end(JSON.stringify(request.url === "/auth/v1/user" ? user : {}))
}).listen(54329, "127.0.0.1")
