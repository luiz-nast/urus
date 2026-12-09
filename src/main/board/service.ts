import { EventEmitter } from 'node:events'
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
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
  private mtime = 0 // board.json's mtime at the last read or write here

  constructor(readonly dir: string) {
    super()
    this.load(true)
  }

  private stamp(): number { try { return statSync(boardFile(this.dir)).mtimeMs } catch { return 0 } }

  private load(startup: boolean): void {
    this.mtime = this.stamp()
    let text: string
    try { text = readFileSync(boardFile(this.dir), 'utf8') } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.corrupt = `board.json não pôde ser lido (${(e as Error).message})`
      return
    }
    const r = parseBoard(text)
    if (!r.ok) { this.corrupt = r.message; return }
    this.board = r.board
    // the app is starting: nothing can still be running
    if (startup && recover(this.board)) { try { saveBoard(this.dir, this.board); this.mtime = this.stamp() } catch { /* the next change saves it */ } }
  }

  mutate<R>(fn: (b: Board) => R, o: { persist?: boolean } = {}): R {
    if (this.stamp() !== this.mtime) { this.corrupt = null; this.load(false); this.emit('change') } // git pull or an editor changed it
    if (this.corrupt) throw new BoardError(`O arquivo do quadro está danificado: ${this.corrupt}. Conserte ou apague .urus/board.json; o Urus não vai escrever por cima.`)
    const draft = structuredClone(this.board)
    const r = fn(draft)
    if (o.persist !== false) { saveBoard(this.dir, draft); this.mtime = this.stamp() }
    this.board = draft
    this.emit('change')
    return r
  }

  event(id: string, e: BoardEvent): void {
    this.mutate((b) => { applyEvent(b, id, e) }, { persist: e.t !== 'now' })
  }
}
