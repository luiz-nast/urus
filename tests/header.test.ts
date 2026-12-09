import { describe, expect, test } from 'vitest'
import { needLine } from '../src/renderer/sessions/parts'
import { TABS, TAB_LABEL } from '../src/renderer/sessions/store'
import { needVerb } from '../src/shared/sessions'

describe('Sessions header (pt-BR, as in the design)', () => {
  test('the tabs read Escritório, Vitrine, Chef, Memória, Pergunte', () => {
    expect(TABS.map((t) => TAB_LABEL[t])).toEqual(['Escritório', 'Vitrine', 'Chef', 'Memória', 'Pergunte'])
  })
  test('the drawer and the Andar panel read the same verb for a need', () => {
    const n = { kind: 'plan', taskId: 'T-1', cardId: '', title: 'x', at: 0 } as never
    expect(needLine(n)).toContain(`>${needVerb('plan')}</button>`)
  })
})
