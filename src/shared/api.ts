import type { Eol } from './codec'

export type ReadResult =
  | { kind: 'ok'; path: string; text: string; eol: Eol; bom: boolean; mixedEol: boolean; mtimeMs: number }
  | { kind: 'missing'; path: string }
  | { kind: 'directory'; path: string }
  | { kind: 'not-utf8'; path: string }

export interface WriteRequest {
  path: string
  text: string
  eol: Eol
  bom: boolean
  expectedMtimeMs: number | null
  force: boolean
  mustNotExist: boolean
}

export type WriteResult =
  | { kind: 'ok'; mtimeMs: number }
  | { kind: 'changed-on-disk' }
  | { kind: 'exists' }
  | { kind: 'error'; message: string }

export interface UrusApi {
  readFile(path: string): Promise<ReadResult>
  writeFile(req: WriteRequest): Promise<WriteResult>
  resolvePath(input: string, baseDir: string | null): Promise<string>
  showOpenDialog(): Promise<string | null>
  onOpenPaths(cb: (paths: string[]) => void): void
  onCloseRequest(cb: () => void): void
  confirmClose(dirtyNames: string[]): void // main pergunta se a lista não for vazia; fecha se confirmado
  quit(): void // fecha sem perguntar
}
