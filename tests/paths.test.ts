import { test, expect } from 'vitest'
import { joinPath, parentDir, pathKey } from '../src/shared/paths'

test('barras e caixa', () => expect(pathKey('C:/Users/A/x.txt')).toBe(pathKey('c:\\users\\a\\X.TXT')))
test('barra final', () => expect(pathKey('C:\\a\\b\\')).toBe(pathKey('C:\\a\\b')))
test('raiz do drive', () => expect(pathKey('C:\\')).toBe('c:\\'))

test('parentDir: sobe um nível; raiz do drive é o próprio pai', () => {
  expect(parentDir('C:\\a\\b')).toBe('C:\\a')
  expect(parentDir('C:\\a\\b\\')).toBe('C:\\a')
  expect(parentDir('C:\\a')).toBe('C:\\')
  expect(parentDir('C:\\')).toBe('C:\\')
})
test('joinPath não duplica a barra', () => {
  expect(joinPath('C:\\', 'x')).toBe('C:\\x')
  expect(joinPath('C:\\a', 'x')).toBe('C:\\a\\x')
})
