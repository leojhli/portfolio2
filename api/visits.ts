/**
 * Visitor counter for the site, as a Vercel function at /api/visits.
 *
 * GET  -> { visitors }        reads the count
 * POST -> { visitors }        counts one new visitor, then reads
 *
 * The browser decides who is new (it remembers in localStorage), so a
 * visitor is counted once per browser, not once per page load.
 *
 * The count lives in an Upstash Redis store. Connect one to the Vercel
 * project (Storage -> Upstash for Redis) and Vercel adds the env vars below.
 * Without them this answers 503 and the badge stays hidden.
 */
const KEY = "pf:visitors"

function store() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url: url.replace(/\/$/, ""), token } : null
}

async function redis(command: string): Promise<number> {
  const s = store()
  if (!s) throw new Error("no store")
  const res = await fetch(`${s.url}/${command}/${KEY}`, { headers: { Authorization: `Bearer ${s.token}` } })
  if (!res.ok) throw new Error(`redis ${res.status}`)
  const body = (await res.json()) as { result: string | number | null }
  return Number(body.result ?? 0)
}

function reply(visitors: number | null, status = 200) {
  return new Response(JSON.stringify(visitors === null ? { error: "unavailable" } : { visitors }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  })
}

export async function GET() {
  try {
    return reply(await redis("get"))
  } catch {
    return reply(null, 503)
  }
}

export async function POST() {
  try {
    return reply(await redis("incr"))
  } catch {
    return reply(null, 503)
  }
}
