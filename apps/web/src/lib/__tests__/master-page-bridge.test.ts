// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  MASTER_PAGE_STORAGE_KEY,
  publishMasterPage,
  readMasterPage,
  subscribeMasterPage,
} from '@/lib/master-page-bridge'

/**
 * jsdom 不会跨窗口派发 storage 事件(真实浏览器才会),所以这里手动派 ——
 * 测的是"收到这条事件之后我们怎么处理",不是"浏览器会不会发"。
 */
function emitStorage(value: string | null): void {
  window.dispatchEvent(
    new StorageEvent('storage', {
      key: MASTER_PAGE_STORAGE_KEY,
      newValue: value,
    }),
  )
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('master-page-bridge', () => {
  it('广播出去的页面能原样读回来(后开窗口的冷启动路径)', () => {
    publishMasterPage('/orders/12345')
    const view = readMasterPage()
    expect(view?.pathname).toBe('/orders/12345')
    expect(typeof view?.at).toBe('number')
  })

  it('存储里是垃圾时不冒充有值', () => {
    window.localStorage.setItem(MASTER_PAGE_STORAGE_KEY, '{不是 json')
    expect(readMasterPage()).toBeNull()
    window.localStorage.setItem(MASTER_PAGE_STORAGE_KEY, '{"pathname":123}')
    expect(readMasterPage()).toBeNull()
  })

  it('订阅后收到别的窗口写进来的页面', () => {
    const seen: string[] = []
    const stop = subscribeMasterPage((view) => seen.push(view.pathname))
    emitStorage(JSON.stringify({ pathname: '/study', at: 1 }))
    expect(seen).toEqual(['/study'])
    stop()
  })

  it('取消订阅之后不再收到,且非本通道的键不误触发', () => {
    const seen: string[] = []
    const stop = subscribeMasterPage((view) => seen.push(view.pathname))
    emitStorage(JSON.stringify({ pathname: '/orders', at: 1 }))
    stop()
    emitStorage(JSON.stringify({ pathname: '/study', at: 2 }))
    expect(seen).toEqual(['/orders'])

    const other: string[] = []
    const stop2 = subscribeMasterPage((view) => other.push(view.pathname))
    window.dispatchEvent(new StorageEvent('storage', { key: 'sidebar-width', newValue: '260' }))
    expect(other).toEqual([])
    stop2()
  })

  it('带页面快照的广播能整块带回(页名/标题/提示/记录号)', () => {
    publishMasterPage('/orders/12345', {
      pageName: '订单',
      heading: '订单详情',
      alert: '库存不足，无法提交',
      entityId: '12345',
      query: { tab: 'detail' },
    })
    const view = readMasterPage()
    expect(view?.snapshot?.pageName).toBe('订单')
    expect(view?.snapshot?.heading).toBe('订单详情')
    expect(view?.snapshot?.alert).toBe('库存不足，无法提交')
    expect(view?.snapshot?.entityId).toBe('12345')
    expect(view?.snapshot?.query).toEqual({ tab: 'detail' })
  })

  it('快照形状缺字段时不半信半疑地读,整条当没有', () => {
    // 缺 query:不是完整快照
    window.localStorage.setItem(
      MASTER_PAGE_STORAGE_KEY,
      JSON.stringify({
        pathname: '/orders',
        at: 1,
        snapshot: { pageName: '订单', heading: null, alert: null, entityId: null },
      }),
    )
    expect(readMasterPage()).toBeNull()

    // query 里混进非字符串:同样不认
    window.localStorage.setItem(
      MASTER_PAGE_STORAGE_KEY,
      JSON.stringify({
        pathname: '/orders',
        at: 1,
        snapshot: { pageName: '订单', heading: null, alert: null, entityId: null, query: { n: 1 } },
      }),
    )
    expect(readMasterPage()).toBeNull()

    // 完全没有 snapshot 的老载荷仍然算合法(向后兼容)
    window.localStorage.setItem(
      MASTER_PAGE_STORAGE_KEY,
      JSON.stringify({ pathname: '/orders', at: 1 }),
    )
    expect(readMasterPage()?.pathname).toBe('/orders')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
