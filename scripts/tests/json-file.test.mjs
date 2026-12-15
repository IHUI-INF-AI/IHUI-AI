import test from 'node:test'
import assert from 'node:assert/strict'

import { parseJsonText, stripUtf8Bom } from '../lib/json-file.mjs'

const BOM = String.fromCharCode(0xfeff)

test('stripUtf8Bom 只移除开头的 U+FEFF', () => {
  assert.equal(stripUtf8Bom('{"a":1}'), '{"a":1}')
  assert.equal(stripUtf8Bom(`${BOM}{"a":1}`), '{"a":1}')
  assert.equal(stripUtf8Bom(`a${BOM}b`), `a${BOM}b`)
})

test('parseJsonText 可直接解析带 BOM 的 JSON', () => {
  assert.deepEqual(parseJsonText(`${BOM}{"中文":"值","n":2}`), { 中文: '值', n: 2 })
})

test('非法 JSON 仍抛出原生 SyntaxError', () => {
  assert.throws(() => parseJsonText(`${BOM}{bad`), SyntaxError)
})
