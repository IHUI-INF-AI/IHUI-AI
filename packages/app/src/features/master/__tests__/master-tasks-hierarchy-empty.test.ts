// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​​​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { emptyChildrenText } from '../master-tasks-hierarchy'

/** 用一份最小词表模拟宿主传下来的 t：只回中文，未登记的键回落成键名。 */
const T: Record<string, string> = {
  'masterTasks.hierarchyWaiting': '总管任务已建立，等待拆出任务…',
  'masterTasks.hierarchyNoChildren': '这次没拆出子任务',
  'masterTasks.hierarchySelfDone': '这次没拆出子任务，总管自己干完了',
}
const t = (key: string) => T[key] ?? key

describe('总管派发卡：一条子任务都没拆出来时说什么', () => {
  it('父牌还在跑 → 说在等拆任务，不假装失败', () => {
    for (const status of ['queued', 'running', 'paused', 'blocked']) {
      expect(emptyChildrenText(status, t)).toBe('总管任务已建立，等待拆出任务…')
    }
  })

  it('父牌已成功 → 明确说这次没拆，总管自己干完了', () => {
    expect(emptyChildrenText('succeeded', t)).toBe('这次没拆出子任务，总管自己干完了')
  })

  it('父牌跑砸/取消/超时 → 只说没拆，不补成功话术', () => {
    for (const status of ['failed', 'canceled', 'cancelled', 'timeout']) {
      expect(emptyChildrenText(status, t)).toBe('这次没拆出子任务')
    }
  })
})
