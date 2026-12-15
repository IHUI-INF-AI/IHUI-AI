import test from 'node:test'
import assert from 'node:assert/strict'

import { loadTypeScript } from '../lib/typescript-module.mjs'

test('loadTypeScript 返回同一个 TypeScript 编译器模块', () => {
  const first = loadTypeScript()
  const second = loadTypeScript()

  assert.equal(first, second)
  assert.equal(typeof first.createSourceFile, 'function')
  assert.equal(typeof first.transpileModule, 'function')
})
