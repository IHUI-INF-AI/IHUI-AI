import { describe, expect, it } from 'vitest'

import { isDingtalkActionableError } from '../sdk-loader'

describe('钉钉扫码 onError 过滤', () => {
  it('扩展消息触发的空/对象错误不进入错误态', () => {
    expect(isDingtalkActionableError(undefined)).toBe(false)
    expect(isDingtalkActionableError('')).toBe(false)
    expect(isDingtalkActionableError('   ')).toBe(false)
    expect(isDingtalkActionableError({ namespace: 'right-panel-shortcut' })).toBe(false)
    expect(isDingtalkActionableError(null)).toBe(false)
  })

  it('钉钉返回的真实错误文案仍进入错误态', () => {
    expect(isDingtalkActionableError('redirect_uri 与配置的回调域名不一致')).toBe(true)
  })
})