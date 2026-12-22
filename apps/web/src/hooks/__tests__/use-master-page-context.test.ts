// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { isMasterWorkspacePath, masterPageContextOf } from '../use-master-page-context'

describe('isMasterWorkspacePath', () => {
  it('/master 工作台及其子路由不显示页面上下文，独立悬浮窗与普通页面不受影响', () => {
    expect(isMasterWorkspacePath('/master')).toBe(true)
    expect(isMasterWorkspacePath('/master/approvals')).toBe(true)
    expect(isMasterWorkspacePath('/master-float')).toBe(false)
    expect(isMasterWorkspacePath('/orders/12345')).toBe(false)
    expect(isMasterWorkspacePath(null)).toBe(false)
    expect(isMasterWorkspacePath(undefined)).toBe(false)
  })
})

describe('masterPageContextOf', () => {
  it('没有广播时返回 null，不编造当前页', () => {
    expect(masterPageContextOf(null)).toBeNull()
  })

  it('总管自己的工作区不当作页面上下文', () => {
    expect(masterPageContextOf({ pathname: '/master', at: 1 })).toBeNull()
    expect(masterPageContextOf({ pathname: '/master/approvals', at: 1 })).toBeNull()
    expect(masterPageContextOf({ pathname: '/master-float', at: 1 })).toBeNull()
  })

  it('快照优先，并把记录号摆在页名后面', () => {
    const context = masterPageContextOf({
      pathname: '/orders/12345',
      at: 1,
      snapshot: {
        pageName: '订单',
        heading: '订单详情',
        alert: '库存不足',
        entityId: '12345',
        query: {},
      },
    })
    expect(context).toEqual({
      pageName: '订单 #12345',
      pathname: '/orders/12345',
      heading: '订单详情',
      alert: '库存不足',
    })
  })

  it('快照缺失时退回路径词典，不把 undefined 当标题或提示', () => {
    const context = masterPageContextOf({
      pathname: '/orders/12345',
      at: 1,
      snapshot: null,
    })
    expect(context?.pageName).toContain('订单')
    expect(context?.pageName).toContain('#12345')
    expect(context?.heading).toBeNull()
    expect(context?.alert).toBeNull()
  })
})
