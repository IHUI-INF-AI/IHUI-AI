import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pushNoFileFaceVerdict } from '../lib/push-no-file-face.mjs'

test('pushNoFileFaceVerdict: 未显式置位时不启用', () => {
  assert.equal(pushNoFileFaceVerdict({}), null)
  assert.equal(pushNoFileFaceVerdict({ PUSH_NO_FILE_FACE: '0' }), null)
})

test('pushNoFileFaceVerdict: 置位但缺依据时判失败而不是静默跳过', () => {
  assert.deepEqual(pushNoFileFaceVerdict({ PUSH_NO_FILE_FACE: '1' }), {
    ok: false,
    basis: '',
    reason: 'PUSH_NO_FILE_FACE=1 但缺判定依据',
  })
})

test('pushNoFileFaceVerdict: 有依据时通过并返回 trim 后的依据', () => {
  assert.deepEqual(
    pushNoFileFaceVerdict({
      PUSH_NO_FILE_FACE: '1',
      PUSH_NO_FILE_FACE_BASIS: '  refs=1 删除分支  ',
    }),
    { ok: true, basis: 'refs=1 删除分支' },
  )
})
