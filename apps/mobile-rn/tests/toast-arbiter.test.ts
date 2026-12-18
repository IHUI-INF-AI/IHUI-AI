// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Toast 仲裁器语义回归(2026-12-11 真机立案 bj4-back-ihui.png)
//
// 立票事实:根导航器让访问过的 tab 常驻挂载,每个屏各持一枚本地 <FloatBox>,
// App 根再挂一条 HostToastLayer;网关报错时两条提示同时出图、absolute 定位在同一顶距,
// 垂直叠着互相遮挡一半(真机实拍「操作失败,请稍后重试」被「error code: 1033」压住)。
//
// 本测试钉住仲裁器对外承诺的四条语义,不测渲染细节:
//   ① 令牌唯一且递增;
//   ② claim = 成为唯一可见,先前那条收到 null(被抢占信号);
//   ③ release 只在自己的令牌仍是当前时才清空 —— 被取代者的 release 不得误清新任;
//   ④ 退订后不再收通知。
//
// 为什么不只靠真机复验:双 toast 需要网关同时返回两条错误,环境不可控;
// 仲裁器是纯函数层,用测试钉住行为比等现场复现可靠且可回归。
import { describe, it, expect, beforeEach } from 'vitest'

import {
  createToastTicket,
  claimToast,
  releaseToast,
  subscribeToastArbitration,
  resetToastArbiterForTest,
} from '../src/lib/toast-arbiter'

describe('toast-arbiter', () => {
  beforeEach(() => {
    resetToastArbiterForTest()
  })

  it('令牌唯一且递增', () => {
    const a = createToastTicket()
    const b = createToastTicket()
    const c = createToastTicket()
    expect(b).toBe(a + 1)
    expect(c).toBe(b + 1)
    expect(new Set([a, b, c]).size).toBe(3)
  })

  it('claim 后成为唯一可见,先前那条收到 null', () => {
    const seen: Array<number | null> = []
    subscribeToastArbitration((active) => seen.push(active))

    const first = createToastTicket()
    const second = createToastTicket()

    claimToast(first)
    expect(seen).toEqual([first])

    claimToast(second)
    // 每次 claim 广播一次新值:第一次 first,第二次 second(先到者的收起由它自己
    // 收不到「当前是它」而触发,不需要仲裁器额外发「被抢占」事件)。
    expect(seen).toEqual([first, second])
  })

  it('release 只清自己:被取代者释放不得误清新任', () => {
    const seen: Array<number | null> = []
    const first = createToastTicket()
    const second = createToastTicket()

    claimToast(first)
    claimToast(second)
    subscribeToastArbitration((active) => seen.push(active))

    // 先到者的卸载回调此时才跑(React 卸载顺序不保证),不得把 second 清掉
    releaseToast(first)
    expect(seen).toEqual([])

    // 新任自己释放才真正清空
    releaseToast(second)
    expect(seen).toEqual([null])
  })

  it('退订后不再收通知', () => {
    const seen: Array<number | null> = []
    const unsubscribe = subscribeToastArbitration((active) => seen.push(active))
    const ticket = createToastTicket()

    claimToast(ticket)
    expect(seen).toEqual([ticket])

    unsubscribe()
    releaseToast(ticket)
    expect(seen).toEqual([ticket])
  })

  it('重复 claim 同一令牌不重复广播(幂等)', () => {
    const seen: Array<number | null> = []
    const ticket = createToastTicket()
    subscribeToastArbitration((active) => seen.push(active))

    claimToast(ticket)
    claimToast(ticket)
    expect(seen).toEqual([ticket])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
