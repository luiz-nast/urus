// Shared by main and renderer: no Node imports.
export interface Shelf { id: string; name: string; collapsed?: boolean }
// shelves + where each project sits. `order` is one global list; a shelf shows its projects in that order.
export interface Layout { shelves: Shelf[]; default: string; assign: Record<string, string>; order: string[] }
export interface ProjectInfo { slug: string; name: string; shelf: string; created: number; lastOpened: number | null }
export interface ProjectsState { root: string; layout: Layout; projects: ProjectInfo[] }

export type CreateKind = 'blank' | 'git' | 'folder'
export interface CreateInput { name: string; kind: CreateKind; source: string; shelf: string | null }
export type CreateResult =
  | { kind: 'ok'; slug: string; notes: string[] }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string }

export type LayoutOp =
  | { op: 'addShelf'; name: string }
  | { op: 'renameShelf'; id: string; name: string }
  | { op: 'deleteShelf'; id: string }
  | { op: 'setDefault'; id: string }
  | { op: 'collapse'; id: string; collapsed: boolean }
  | { op: 'move'; slug: string; shelf: string; index?: number }
  | { op: 'reorder'; slug: string; delta: number }
export type LayoutResult = { kind: 'ok'; state: ProjectsState; shelfId?: string } | { kind: 'error'; message: string }

export interface SearchHit { file: string; line: number; text: string } // file: relative, "/" separated
export type SearchResult =
  | { kind: 'ok'; hits: SearchHit[]; truncated: boolean }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string }

export interface StripRow { slug: string; name: string; card: string; title: string }
export interface Strip { needs: StripRow[]; working: StripRow[] }
export interface ProjectWindowInfo { slug: string; name: string; root: string }

const RESERVED = /^(home|con|prn|aux|nul|com[1-9]|lpt[1-9])$/
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/

// "My Cool App" -> "my-cool-app"
export function slugify(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '')
}

export const validSlug = (s: unknown): s is string => typeof s === 'string' && SLUG_RE.test(s) && !RESERVED.test(s)
export const isReserved = (s: string): boolean => RESERVED.test(s)
