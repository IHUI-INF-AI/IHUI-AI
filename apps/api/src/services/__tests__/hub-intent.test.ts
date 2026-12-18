// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 中枢去向分流器单测(2026-11-30,个人智能体批次 1b)。
//
// 分流器是纯规则、零 IO,所以这里只钉两件事:每档都能被认出来,以及优先级不倒挂。
// 基准集(20 条真实输入、准确率 ≥90%)是另一套东西,要真库真入口跑,不在这里假装。

import { describe, expect, it } from 'vitest'
import { classifyHubIntent } from '../hub-intent.js'

describe('classifyHubIntent', () => {
  it('没有标记的实话默认"自己做",并说明是默认档', () => {
    const intent = classifyHubIntent('把首页轮播间距改小')
    expect(intent.destination).toBe('self')
    expect(intent.reason).toBe('default_self')
    expect(intent.matched).toEqual([])
  })

  it('"记一下"落"只记一笔",并把命中的词带回来', () => {
    const intent = classifyHubIntent('记一下:下周要交材料')
    expect(intent.destination).toBe('record')
    expect(intent.reason).toBe('record_marker')
    expect(intent.matched).toContain('记一下')
  })

  it('"先压着"落"先压着"', () => {
    expect(classifyHubIntent('先压着,回头再说').destination).toBe('defer')
  })

  it('同时出现"记一下"和"回头再说"时,压着优先于记一笔', () => {
    const intent = classifyHubIntent('记一下,回头再说')
    expect(intent.destination).toBe('defer')
    expect(intent.reason).toBe('defer_marker')
  })

  it('点了名要上云才落"交给云机"', () => {
    const intent = classifyHubIntent('在云机上跑一下这个压测')
    expect(intent.destination).toBe('cloud')
    expect(intent.matched.length).toBeGreaterThan(0)
  })

  it('"帮我记一下云机的事"是记一笔,不是交给云机 —— 记的优先级更高', () => {
    const intent = classifyHubIntent('帮我记一下云机那边的事')
    expect(intent.destination).toBe('record')
  })

  it('"云上那个先放着"是压着,不是交给云机', () => {
    expect(classifyHubIntent('云上那个先放着').destination).toBe('defer')
  })

  it('英文标记同样认,且大小写不敏感', () => {
    expect(classifyHubIntent('note this down for me').destination).toBe('record')
    expect(classifyHubIntent('LATER, 先不做').destination).toBe('defer')
    expect(classifyHubIntent('CLOUD 上跑一下').destination).toBe('cloud')
  })

  it('空话不会崩,按默认档处理(入口层的空文本拦截另有人管)', () => {
    expect(classifyHubIntent('').destination).toBe('self')
  })

  it('命中词最多回三个,不把整张表倒给人', () => {
    const intent = classifyHubIntent('先压着,不急,稍后,晚点,过几天')
    expect(intent.matched.length).toBeLessThanOrEqual(3)
  })
})
