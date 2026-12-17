// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { describeMasterError } from '../master-error-text'

/**
 * 总管域名报错说人话的唯一出口（2026-12-15）。
 *
 * 这里钉住四类真实出现过的输入：后端中文原文、带内部码前缀、纯英文 JS 异常、空值。
 * 谁要改口径，先让这些用例说清楚为什么。
 */
describe('describeMasterError', () => {
  it('后端给了中文原文就照用，不再包一层', () => {
    expect(describeMasterError(new Error('请求过于频繁，请稍后再试'))).toBe('请求过于频繁，请稍后再试')
  })

  it('剥掉内部码前缀，只留中文原因', () => {
    expect(describeMasterError(new Error('AGENT_NOT_FOUND: 这只智能体已经不在了'))).toBe(
      '这只智能体已经不在了',
    )
  })

  it('纯英文的 JS 空壳异常翻成人话，不把 Cannot read 甩给用户', () => {
    expect(
      describeMasterError(new Error("Cannot read properties of null (reading 'items')")),
    ).toBe('服务返回的数据不太对，刷新后再试')
  })

  it('断网类英文翻成「连不上服务」', () => {
    expect(describeMasterError(new Error('Failed to fetch'))).toBe('连不上服务，检查一下网络再试')
  })

  it('超时类英文翻成「用时太久」', () => {
    expect(describeMasterError(new Error('request timeout'))).toBe('服务响应用时太久，稍后再试')
  })

  it('登记过的错误码走中文映射', () => {
    expect(describeMasterError(Object.assign(new Error('boom'), { errorCode: 'RATE_LIMITED' }))).toBe(
      '请求太频繁了，等几秒再试',
    )
  })

  it('message 里的码前缀同样能识别', () => {
    expect(describeMasterError(new Error('APPROVAL_EXPIRED: expired'))).toBe(
      '审批已过期，刷新待确认列表后再操作',
    )
  })

  it('认不出的才用调用方兜底', () => {
    expect(describeMasterError(new Error('E_UNKNOWN_THING'), '删除失败')).toBe('删除失败')
  })

  it('空值走默认兜底，不抛异常', () => {
    expect(describeMasterError(null)).toBe('操作没成功，稍后再试')
    expect(describeMasterError(undefined, '恢复失败')).toBe('恢复失败')
    expect(describeMasterError('')).toBe('操作没成功，稍后再试')
  })
})
