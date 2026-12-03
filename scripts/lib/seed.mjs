// Demo data for the screenshot harness. All files are written in the formats Urus itself reads (see src/shared/*, src/main/projects/store.ts).
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000
const put = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text) }
const json = (v) => JSON.stringify(v, null, 2)

const SHELVES = [
  { id: 'now', name: 'Now' }, { id: 'side-quests', name: 'Side quests' }, { id: 'someday', name: 'Someday' },
]
// slug, name, shelf, last opened (ms ago, null = never)
const PROJECTS = [
  ['atlas-api', 'Atlas API', 'now', 25 * MIN],
  ['billing-portal', 'Billing portal', 'now', 3 * HOUR],
  ['data-warehouse', 'Data warehouse', 'now', 1 * DAY],
  ['dotfiles', 'Dotfiles', 'side-quests', 6 * DAY],
  ['recipe-box', 'Recipe box', 'side-quests', 12 * DAY],
  ['pixel-garden', 'Pixel garden', 'someday', null],
  ['hn-digest', 'HN digest', 'someday', 40 * DAY],
]

const card = (n, title, status, o = {}) => ({
  id: `C-${n}`, title, goal: o.goal ?? '', acceptance: o.acceptance ?? [], status, agent: o.agent ?? '', model: o.model ?? '',
  dependsOn: o.dependsOn ?? [], files: o.files ?? [], evidence: o.evidence ?? [], costUsd: o.cost ?? 0, createdBy: o.by ?? 'orchestrator', proposed: o.proposed ?? false,
  now: o.now ?? '', reason: o.reason ?? '', summary: o.summary ?? '', notes: o.notes ?? [], sendBack: '', diff: o.diff ?? '', started: o.started ?? 0,
  history: o.history ?? [{ at: Date.now() - 3 * HOUR, status: 'inbox', note: 'Created by you' }, { at: Date.now() - 2 * HOUR, status, note: '' }],
  created: Date.now() - 3 * HOUR, updated: Date.now() - 10 * MIN,
})

function atlasBoard() {
  const t = Date.now()
  return {
    v: 1, next: 13, molds: [],
    cards: [
      card(1, 'Sketch the webhook retry policy', 'inbox', { by: 'human', goal: 'Decide backoff, max attempts and the dead-letter table before anyone writes code.' }),
      card(2, 'Add cursor pagination to /v1/orders', 'inbox', { goal: 'Offset paging gets slow past page 500. Switch the list endpoints to keyset cursors.' }),
      card(3, 'Rate limit per API key', 'ready', { agent: 'builder', goal: 'Token bucket in Redis, 120 req/min by default, 429 with Retry-After.', acceptance: ['429 carries Retry-After', 'Limits are configurable per key', 'Unit tests for the bucket'] }),
      card(4, 'Backfill orders.currency', 'ready', { agent: 'builder', goal: 'Existing rows have no currency. Backfill from the customer country in one idempotent migration.', dependsOn: ['C-3'], now: 'Waits for C-3' }),
      card(5, 'Move auth middleware to the new session store', 'doing', { agent: 'builder', model: 'sonnet', now: 'Editing src/middleware/auth.ts', started: t - 7 * MIN, cost: 0.84, files: ['src/middleware/auth.ts'] }),
      card(6, 'Drop the legacy /v0 routes', 'needs', { agent: 'builder', now: 'Wants to run: git rm -r src/routes/v0', cost: 0.31 }),
      card(7, 'Add request ids to every log line', 'review', {
        agent: 'builder', model: 'sonnet', cost: 1.12, files: ['src/logger.ts', 'src/middleware/requestId.ts', 'src/server.ts', 'tests/logger.test.ts'],
        goal: 'Every log line carries the request id so a support ticket can be traced end to end.',
        acceptance: ['Id is read from X-Request-Id or generated', 'Id appears on every log line of the request', 'Tests cover both paths'],
        summary: 'Added a requestId middleware (AsyncLocalStorage) and made the logger read it. Header is honoured when present, otherwise a ULID is generated. Three tests added.',
        evidence: [
          { command: 'npm test -- logger', output: ' PASS  tests/logger.test.ts\n  logger\n    ok reads X-Request-Id when present (4 ms)\n    ok generates a ULID otherwise (1 ms)\n    ok keeps the id across awaits (6 ms)\n\nTests: 3 passed, 3 total', ok: true, at: t - 20 * MIN },
          { command: 'npm run typecheck', output: 'tsc --noEmit\n(no output)', ok: true, at: t - 18 * MIN },
        ],
        notes: ['Reviewer: logger.ts now imports node:async_hooks. Fine on Node 20.'],
        diff: ' src/logger.ts                    | 18 +++++++++-----\n src/middleware/requestId.ts      | 24 ++++++++++++++++++\n src/server.ts                    |  3 ++\n tests/logger.test.ts             | 41 +++++++++++++++++++++++++++++\n 4 files changed, 80 insertions(+), 6 deletions(-)',
        history: [{ at: t - 3 * HOUR, status: 'inbox', note: 'Proposed by the brain' }, { at: t - 2 * HOUR, status: 'ready', note: 'Plan approved' }, { at: t - 50 * MIN, status: 'doing', note: '' }, { at: t - 18 * MIN, status: 'review', note: 'Finished with proof' }],
      }),
      card(8, 'Fix flaky invoice export test', 'review', { agent: 'reviewer', cost: 0.42, files: ['tests/export.test.ts'], summary: 'The test raced the clock. Froze time with vi.useFakeTimers.', evidence: [{ command: 'npm test -- export', output: 'Tests: 6 passed (x20 repeats)', ok: true, at: t - 40 * MIN }] }),
      card(9, 'Upgrade to Node 22', 'done', { agent: 'builder', cost: 0.67, files: ['package.json', '.nvmrc'], summary: 'Bumped engines and CI image. All tests pass.', evidence: [{ command: 'npm test', output: 'Tests: 112 passed', ok: true, at: t - 2 * DAY }] }),
      card(10, 'Document the error envelope', 'done', { by: 'human', cost: 0.18, files: ['README.md'], summary: 'Added an Errors section with the JSON shape and code table.' }),
      card(11, 'Call the payments sandbox from CI', 'blocked', { reason: 'Needs a sandbox API key. Add PAYMENTS_SANDBOX_KEY to the CI secrets, then press Ready.', agent: 'builder' }),
      card(12, 'Generate OpenAPI types from the zod schemas', 'failed', { reason: 'The worker ran out of its $2.00 budget before the generator finished. Raise the card budget or split the card.', cost: 2.0, agent: 'builder', summary: '' }),
    ],
  }
}

function smallBoard(cards) { return { v: 1, next: cards.length + 1, molds: [], cards } }

const ATLAS = {
  'CLAUDE.md': `# Atlas API

## What this is
The public REST API behind the Atlas dashboard: orders, customers and invoices. Node 22, Fastify, Postgres.

## How to run
- \`npm i\` then \`npm run dev\` (port 4000)
- \`npm test\` runs vitest; \`npm run typecheck\` runs tsc

## Conventions
- Handlers stay thin: parse with zod, call a service, return the DTO.
- Money is integer cents. Never floats.
- Every new endpoint gets a test next to its route.
`,
  'README.md': `# Atlas API

REST API for orders, customers and invoices.

## Errors
Every error has the same shape:

\`\`\`json
{ "error": { "code": "order_not_found", "message": "No order 42", "requestId": "01J9Z..." } }
\`\`\`

## Rate limits
120 requests a minute per API key. Over the limit you get \`429\` and a \`Retry-After\` header.
`,
  'package.json': json({ name: 'atlas-api', version: '2.4.0', type: 'module', scripts: { dev: 'tsx watch src/server.ts', test: 'vitest run', typecheck: 'tsc --noEmit' }, dependencies: { fastify: '^5.1.0', pg: '^8.13.0', zod: '^4.0.0' } }),
  'src/server.ts': `import Fastify from 'fastify'
import { requestId } from './middleware/requestId'
import { auth } from './middleware/auth'
import { ordersRoutes } from './routes/orders'
import { customersRoutes } from './routes/customers'
import { logger } from './logger'

export function build() {
  const app = Fastify({ loggerInstance: logger })
  app.addHook('onRequest', requestId)
  app.addHook('preHandler', auth)
  app.register(ordersRoutes, { prefix: '/v1/orders' })
  app.register(customersRoutes, { prefix: '/v1/customers' })
  app.get('/health', async () => ({ ok: true }))
  return app
}

if (process.env.NODE_ENV !== 'test') {
  build().listen({ port: Number(process.env.PORT ?? 4000) })
}
`,
  'src/logger.ts': `import pino from 'pino'
import { currentRequestId } from './middleware/requestId'

// every line carries the request id so a support ticket can be traced end to end
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  mixin: () => ({ requestId: currentRequestId() }),
})
`,
  'src/middleware/requestId.ts': `import { AsyncLocalStorage } from 'node:async_hooks'
import { ulid } from 'ulid'
import type { FastifyRequest } from 'fastify'

const store = new AsyncLocalStorage<string>()
export const currentRequestId = () => store.getStore() ?? '-'

export async function requestId(req: FastifyRequest) {
  const id = (req.headers['x-request-id'] as string | undefined) ?? ulid()
  store.enterWith(id)
}
`,
  'src/middleware/auth.ts': `import type { FastifyReply, FastifyRequest } from 'fastify'
import { findKey } from '../services/keys'

export async function auth(req: FastifyRequest, reply: FastifyReply) {
  if (req.url === '/health') return
  const header = req.headers.authorization ?? ''
  const key = await findKey(header.replace(/^Bearer /, ''))
  if (!key) return reply.code(401).send({ error: { code: 'unauthorized', message: 'Missing or unknown API key' } })
  req.apiKey = key
}
`,
  'src/routes/orders.ts': `import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { listOrders, getOrder, refundOrder } from '../services/orders'

const Query = z.object({ status: z.enum(['paid', 'pending', 'refunded']).optional(), limit: z.coerce.number().int().min(1).max(200).default(50), offset: z.coerce.number().int().min(0).default(0) })

export async function ordersRoutes(app: FastifyInstance) {
  app.get('/', async (req) => listOrders(Query.parse(req.query)))
  app.get('/:id', async (req, reply) => {
    const order = await getOrder(Number((req.params as { id: string }).id))
    if (!order) return reply.code(404).send({ error: { code: 'order_not_found', message: 'No such order' } })
    return order
  })
  // TODO: replace offset paging with a keyset cursor (see C-2)
  app.post('/:id/refund', async (req) => refundOrder(Number((req.params as { id: string }).id)))
}
`,
  'src/routes/customers.ts': `import type { FastifyInstance } from 'fastify'
import { listCustomers } from '../services/customers'

export async function customersRoutes(app: FastifyInstance) {
  app.get('/', async () => listCustomers())
}
`,
  'src/services/orders.ts': `import { db } from '../db'

export interface Order { id: number; customerId: number; totalCents: number; status: 'paid' | 'pending' | 'refunded'; placedAt: string }

export async function listOrders(q: { status?: string; limit: number; offset: number }): Promise<Order[]> {
  const { rows } = await db.query(
    'select id, customer_id as "customerId", total_cents as "totalCents", status, placed_at as "placedAt" from orders where ($1::text is null or status = $1) order by id desc limit $2 offset $3',
    [q.status ?? null, q.limit, q.offset],
  )
  return rows
}

export async function getOrder(id: number): Promise<Order | null> {
  const { rows } = await db.query('select * from orders where id = $1', [id])
  return rows[0] ?? null
}

export async function refundOrder(id: number) {
  await db.query("update orders set status = 'refunded' where id = $1 and status = 'paid'", [id])
  return getOrder(id)
}
`,
  'src/services/customers.ts': `import { db } from '../db'
export const listCustomers = async () => (await db.query('select id, name, country from customers order by name limit 200')).rows
`,
  'src/services/keys.ts': `import { db } from '../db'
export async function findKey(token: string) {
  if (!token) return null
  const { rows } = await db.query('select id, label from api_keys where token_hash = encode(sha256($1::bytea), \\'hex\\') and revoked_at is null', [token])
  return rows[0] ?? null
}
`,
  'src/db.ts': `import pg from 'pg'
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL })
`,
  'tests/logger.test.ts': `import { describe, expect, it } from 'vitest'
import { build } from '../src/server'

describe('logger', () => {
  it('reads X-Request-Id when present', async () => {
    const app = build()
    const res = await app.inject({ url: '/health', headers: { 'x-request-id': 'abc' } })
    expect(res.statusCode).toBe(200)
  })
})
`,
  'migrations/001_init.sql': `create table customers (
  id bigserial primary key,
  name text not null,
  country char(2) not null,
  created_at timestamptz not null default now()
);

create table orders (
  id bigserial primary key,
  customer_id bigint not null references customers(id),
  total_cents integer not null check (total_cents >= 0),
  status text not null default 'pending',
  placed_at timestamptz not null default now()
);

create index orders_customer_idx on orders (customer_id, placed_at desc);
`,
  'migrations/002_api_keys.sql': `create table api_keys (
  id bigserial primary key,
  label text not null,
  token_hash text not null unique,
  revoked_at timestamptz
);
`,
  'docs/webhooks.md': `# Webhooks

Atlas calls your endpoint when an order changes status. Retries use exponential backoff.

| Attempt | Wait |
| --- | --- |
| 1 | immediately |
| 2 | 30 s |
| 3 | 5 min |

After the third failure the event goes to the dead-letter table. See the retry policy card.
`,
}

const MOLDS = [
  { name: 'builder', description: 'Writes and edits code for one card, runs the tests, attaches the output as proof.', model: 'sonnet', tools: ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash'], prompt: 'You implement exactly one card. Read the goal and the acceptance list first. Keep the change small, follow CLAUDE.md, run the tests and the typecheck, and finish with the commands you ran as proof.' },
  { name: 'reviewer', description: 'Reads a finished diff for bugs, missing tests and style, and writes short notes.', model: 'opus', tools: ['Read', 'Grep', 'Glob'], prompt: 'You review a diff. Never edit files. List real problems first (bugs, missing tests), then nits, each with a file and line. If it is fine, say so in one sentence.' },
  { name: 'scout', description: 'Finds where something lives in the codebase and reports paths and line numbers.', model: 'haiku', tools: ['Read', 'Grep', 'Glob'], prompt: 'You answer "where is X and how does it work" questions. Search first, read second, answer with paths and line numbers. Do not change anything.' },
]
const moldFile = (m) => `---\nname: ${m.name}\ndescription: ${m.description}\nmodel: ${m.model}\ntools: ${m.tools.join(', ')}\n---\n${m.prompt}\n`

export function seedProjects(projectsRoot) {
  const now = Date.now()
  put(join(projectsRoot, '.urus', 'shelves.json'), json({
    shelves: SHELVES, default: 'now',
    assign: Object.fromEntries(PROJECTS.map(([slug, , shelf]) => [slug, shelf])),
    order: PROJECTS.map(([slug]) => slug),
  }))
  PROJECTS.forEach(([slug, name, , opened], i) => {
    const dir = join(projectsRoot, slug)
    put(join(dir, '.urus', 'project.json'), json({ name, created: now - (60 - i * 5) * DAY, lastOpened: opened === null ? null : now - opened }))
    if (slug !== 'atlas-api') put(join(dir, 'CLAUDE.md'), `# ${name}\n\n## What this is\n${name}: notes for Claude.\n`)
  })
  const atlas = join(projectsRoot, 'atlas-api')
  for (const [rel, text] of Object.entries(ATLAS)) put(join(atlas, rel), text)
  for (const m of MOLDS) put(join(atlas, '.claude', 'agents', `${m.name}.md`), moldFile(m))
  put(join(atlas, '.urus', 'board.json'), json(atlasBoard()))
  // closed projects feed the home strip straight from disk (no crash recovery runs on them), so doing/needs stay visible there
  put(join(projectsRoot, 'billing-portal', '.urus', 'board.json'), json(smallBoard([
    card(1, 'Proration for mid-cycle upgrades', 'doing', { agent: 'builder', now: 'Running the invoice tests', started: now - 12 * MIN, cost: 1.4 }),
    card(2, 'Send dunning emails on day 3 and 7', 'needs', { agent: 'builder', now: 'Wants to run: npm install nodemailer', cost: 0.52 }),
  ])))
  put(join(projectsRoot, 'data-warehouse', '.urus', 'board.json'), json(smallBoard([
    card(1, 'Model the subscriptions mart', 'inbox', { proposed: true }),
    card(2, 'Add freshness tests to staging models', 'inbox', { proposed: true }),
    card(3, 'Document the revenue definitions', 'inbox', { proposed: true }),
  ])))
}

export function seedHome(dir, duckFile) {
  put(join(dir, 'orders_report.ts'), `import { readFileSync } from 'node:fs'

interface Order { id: number; total: number; status: 'paid' | 'pending' | 'refunded'; placedAt: string }

// Sum paid orders per day and print a small table.
export function dailyRevenue(orders: Order[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const o of orders) {
    if (o.status !== 'paid') continue
    const day = o.placedAt.slice(0, 10)
    out.set(day, (out.get(day) ?? 0) + o.total)
  }
  return out
}

const orders: Order[] = JSON.parse(readFileSync('orders.json', 'utf8'))
for (const [day, total] of [...dailyRevenue(orders)].sort()) {
  console.log(day.padEnd(12), total.toFixed(2).padStart(10))
}
`)
  put(join(dir, 'clean_events.py'), `import csv
from collections import Counter
from pathlib import Path


def load(path: Path):
    with path.open(newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def top_pages(rows, n=5):
    return Counter(r["page"] for r in rows if r["status"] == "200").most_common(n)


if __name__ == "__main__":
    for page, hits in top_pages(load(Path("events.csv"))):
        print(f"{hits:>6}  {page}")
`)
  put(join(dir, 'queries.sql'), `-- revenue by country, last 90 days
select c.country, count(*) as orders, sum(o.total) as revenue
from orders o
join customers c on c.id = o.customer_id
where o.status = 'paid'
  and o.placed_at >= now() - interval 90 day
group by 1
order by revenue desc;
`)
  put(join(dir, 'notes.md'), `# Scratch\n\n- check the refund rate by month\n- ask Ana about the currency backfill\n`)
  execFileSync(process.execPath, [join(here, 'seed-duck.mjs'), duckFile], { stdio: 'inherit', cwd: join(here, '..', '..') })
}
