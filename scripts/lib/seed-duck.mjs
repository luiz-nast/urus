// Run as a child process (releases the DuckDB file lock on exit): node seed-duck.mjs <file>
import { DuckDBInstance } from '@duckdb/node-api'
const inst = await DuckDBInstance.create(process.argv[2])
const c = await inst.connect()
await c.run(`create table customers as select i as id, 'Customer ' || i as name, ['US','US','US','BR','BR','DE','JP','FR'][1 + (i * 3) % 8] as country, date '2024-01-01' + (i * 7 % 600)::int as signed_up from range(1, 241) t(i)`)
await c.run(`create table orders as select i as id, 1 + (i * 13 % 240) as customer_id, round(5 + power((i * 37 % 900) / 900.0, 2) * 300, 2) as total, ['paid','paid','paid','refunded','pending'][1 + (i + i // 7) % 5] as status, timestamp '2025-03-01 08:00:00' + to_minutes((i * 53 % 90000)::int) as placed_at from range(1, 5001) t(i)`)
await c.run(`create view daily_revenue as select placed_at::date as day, count(*) as orders, sum(total) as revenue from orders where status = 'paid' group by 1`)
try { c.closeSync?.(); inst.closeSync?.() } catch {}
process.exit(0)
