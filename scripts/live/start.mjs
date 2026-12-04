// Launch app and keep it alive until scripts/live/STOP exists.
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { launch } from '../lib/urus-app.mjs'
rmSync('scripts/live/STOP', { force: true })
const app = await launch({ port: 9334, label: 'live', build: false })
writeFileSync('scripts/live/ready.txt', app.root)
while (!existsSync('scripts/live/STOP')) await new Promise((r) => setTimeout(r, 500))
await app.close()
rmSync('scripts/live/ready.txt', { force: true })
console.log('closed')
