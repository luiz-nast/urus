import { test, expect } from 'vitest'
import { pathKey } from '../src/shared/paths'

test('barras e caixa', () => expect(pathKey('C:/Users/A/x.txt')).toBe(pathKey('c:\\users\\a\\X.TXT')))
test('barra final', () => expect(pathKey('C:\\a\\b\\')).toBe(pathKey('C:\\a\\b')))
test('raiz do drive', () => expect(pathKey('C:\\')).toBe('c:\\'))
