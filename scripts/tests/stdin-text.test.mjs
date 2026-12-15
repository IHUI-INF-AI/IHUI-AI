import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

import { readUtf8Stdin } from '../lib/stdin-text.mjs'

test('分块 Buffer 会拼接并按 UTF-8 解码', async () => {
  const stream = Readable.from([Buffer.from('{"name":"'), Buffer.from('李总"}', 'utf8')])
  assert.equal(await readUtf8Stdin(stream), '{"name":"李总"}')
})

test('空流返回空字符串', async () => {
  assert.equal(await readUtf8Stdin(Readable.from([])), '')
})

test('保留首尾空白，裁剪由调用方按业务校验处理', async () => {
  const stream = Readable.from([Buffer.from('  payload\n')])
  assert.equal(await readUtf8Stdin(stream), '  payload\n')
})
