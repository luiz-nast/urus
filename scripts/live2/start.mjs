// Launch app and keep it alive until scripts/live2/STOP exists.
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { launch } from '../lib/urus-app.mjs'
rmSync('scripts/live2/STOP', { force: true })
const app = await launch({ port: 9334, label: 'live', build: true })
writeFileSync('scripts/live2/ready.txt', app.root)
while (!existsSync('scripts/live2/STOP')) await new Promise((r) => setTimeout(r, 500))
await app.close()
rmSync('scripts/live2/ready.txt', { force: true })
console.log('closed')
