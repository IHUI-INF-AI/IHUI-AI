import test from 'node:test'
import assert from 'node:assert/strict'
import { localDayKey, todayStr, utcDayKey } from '../lib/today.mjs'

test('本地日期按本机年月日格式化，不走 UTC 零点', () => {
  const d = new Date(2026, 11, 15, 1, 2, 3)
  assert.equal(localDayKey(d), '2026-12-15')
  assert.equal(todayStr(d), '2026-12-15')
})

test('时间戳和日期字符串都先转成本地日期', () => {
  const d = new Date(2026, 0, 2, 23, 59, 59)
  assert.equal(localDayKey(d.getTime()), '2026-01-02')
  assert.equal(localDayKey('2026-01-02T15:59:59.000Z'), '2026-01-02')
})

test('缺省输入取当前日期且形态固定为 YYYY-MM-DD', () => {
  assert.match(todayStr(), /^\d{4}-\d{2}-\d{2}$/)
  assert.match(localDayKey(), /^\d{4}-\d{2}-\d{2}$/)
})

test('UTC 日期键保留 toISOString 的机器日界', () => {
  assert.equal(utcDayKey('2026-01-02T23:59:59.000Z'), '2026-01-02')
  assert.match(utcDayKey(), /^\d{4}-\d{2}-\d{2}$/)
})
