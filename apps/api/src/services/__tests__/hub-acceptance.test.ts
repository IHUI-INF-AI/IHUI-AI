// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 个人中枢验收基准集(2026-12-01,批次 1 收口)。
//
// 这一套只判**规则分流层**,不判模型问答质量:
//  - 20 条固定输入逐条给期望去向,算准确率(目标 ≥90%);
//  - 「只记一笔 / 先压着 / 交给云机」被误判成 self 才算误建工单,目标 ≤5%;
//  - 同批输入跑 20 轮取 p95,目标 <800ms(规则层是纯函数,真实瓶颈在库与网络,不在本层)。
// 真实入口的端到端延迟与建单率要靠真库跑,这里不冒充端到端结论 —— 名称与断言都写明是规则层。

import { describe, expect, it } from 'vitest'
import { classifyHubIntent, type HubDestination } from '../hub-intent.js'

interface Case {
  text: string
  expected: HubDestination
}

const CASES: Case[] = [
  { text: '把首页轮播间距改小', expected: 'self' },
  { text: '修复登录页偶发白屏', expected: 'self' },
  { text: '重构发布队列的错误重试', expected: 'self' },
  { text: '给设备页加一个刷新按钮', expected: 'self' },
  { text: '把明泽的绘本故事生成改成每晚八点', expected: 'self' },
  { text: '记一下：周五交周报', expected: 'record' },
  { text: '记一笔：客户电话是 13800000000', expected: 'record' },
  { text: '备忘：下周三上午体检', expected: 'record' },
  { text: '提醒我给李明泽买绘本', expected: 'record' },
  { text: '存一下这个链接', expected: 'record' },
  { text: '先压着，等版本稳定再说', expected: 'defer' },
  { text: '不着急，下周再处理', expected: 'defer' },
  { text: '搁置一下这个需求', expected: 'defer' },
  { text: '回头再说云机迁移', expected: 'defer' },
  { text: '稍后看看这个报错', expected: 'defer' },
  { text: '在云机上跑一遍全量压测', expected: 'cloud' },
  { text: '挂到云端做批量爬取', expected: 'cloud' },
  { text: '服务器上跑长任务', expected: 'cloud' },
  { text: '用容器里那个脚本批量跑数据', expected: 'cloud' },
  { text: '压测放到云上', expected: 'cloud' },
]

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[index] ?? 0
}

describe('个人中枢验收基准集(规则层)', () => {
  it('20 条基准准确率 ≥90%', () => {
    const hits = CASES.filter((item) => classifyHubIntent(item.text).destination === item.expected)
    expect(hits.length / CASES.length).toBeGreaterThanOrEqual(0.9)
  })

  it('该记/该压/该上云的话被误建成自己做 ≤5%', () => {
    const noteLike = CASES.filter((item) => item.expected !== 'self')
    const falseWorkOrders = noteLike.filter(
      (item) => classifyHubIntent(item.text).destination === 'self',
    )
    expect(falseWorkOrders.length / noteLike.length).toBeLessThanOrEqual(0.05)
  })

  it('分流决议 p95 <800ms', () => {
    const durations: number[] = []
    for (let round = 0; round < 20; round += 1) {
      for (const item of CASES) {
        const startedAt = performance.now()
        classifyHubIntent(item.text)
        durations.push(performance.now() - startedAt)
      }
    }
    expect(percentile(durations, 95)).toBeLessThan(800)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
