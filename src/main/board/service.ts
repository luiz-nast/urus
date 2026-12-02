import { EventEmitter } from 'node:events'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyEvent, BoardError, emptyBoard, parseBoard, recover, type Board, type BoardEvent } from '../../shared/board'

export const boardFile = (dir: string) => join(dir, '.urus', 'board.json')

export function saveBoard(dir: string, b: Board): void {
  const file = boardFile(dir)
  mkdirSync(join(dir, '.urus'), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(b, null, 2) + '\n')
  renameSync(tmp, file) // atomic: a crash leaves the old file or the new one, never half of one
}

// One project's board in memory, persisted to .urus/board.json. Emits 'change'.
// A file that cannot be read or fails the schema check is reported in `corrupt` and never written over.
export class BoardService extends EventEmitter {
  board: Board = emptyBoard()
  corrupt: string | null = null

  constructor(readonly dir: string) {
    super()
    this.load()
  }

  private load(): void {
    let text: string
    try { text = readFileSync(boardFile(this.dir), 'utf8') } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.corrupt = `board.json cannot be read (${(e as Error).message})`
      return
    }
    const r = parseBoard(text)
    if (!r.ok) { this.corrupt = r.message; return }
    this.board = r.board
    // the app is starting: nothing can still be running
    if (recover(this.board)) { try { saveBoard(this.dir, this.board) } catch { /* the next change saves it */ } }
  }

  mutate<R>(fn: (b: Board) => R, o: { persist?: boolean } = {}): R {
    if (this.corrupt) throw new BoardError(`The board file is damaged: ${this.corrupt}. Fix or remove .urus/board.json; Urus will not write over it.`)
    const draft = structuredClone(this.board)
    const r = fn(draft)
    if (o.persist !== false) saveBoard(this.dir, draft)
    this.board = draft
    this.emit('change')
    return r
  }

  event(id: string, e: BoardEvent): void {
    this.mutate((b) => { applyEvent(b, id, e) }, { persist: e.t !== 'now' })
  }
}
