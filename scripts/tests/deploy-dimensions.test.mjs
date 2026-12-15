import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeDimensionList } from '../lib/deploy-dimensions.mjs'
import { scalarText } from '../lib/scalar-text.mjs'

test('scalarText: 保留部署台账历史标量归一语义', () => {
  assert.equal(scalarText('  web '), 'web')
  assert.equal(scalarText(null), '')
  assert.equal(scalarText(12), '12')
})

test('normalizeDimensionList: 兼容数组、逗号和加号并去重', () => {
  assert.deepEqual(normalizeDimensionList(' web,api+web ,,'), ['web', 'api'])
  assert.deepEqual(normalizeDimensionList(['a', ' a', '', 'b']), ['a', 'b'])
})

test('normalizeDimensionList: 按上限截断', () => {
  assert.deepEqual(normalizeDimensionList('a,b,c,d', 2), ['a', 'b'])
})
