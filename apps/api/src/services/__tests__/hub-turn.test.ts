// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 中枢入口组装器单测(2026-11-30,个人智能体批次 1a)。
//
// 只测纯函数:不连库、不连引擎。验的是组装出的触发形状与三条硬规矩 ——
// 来源恒为 hub:<端>、归属只认令牌主体、clientTurnId 是幂等锚点。

import { describe, expect, it } from 'vitest'
import {
  HUB_TURN_TEXT_MAX,
  InvalidHubTurn,
  buildHubTrigger,
  hubTurnThread,
} from '../hub-turn.js'

const ctx = { ownerUserId: 'user-1' }

describe('buildHubTrigger', () => {
  it('缺省按 web 端进来,来源串是 hub:web', () => {
    const trigger = buildHubTrigger({ text: '把首页轮播间距改小' }, { ...ctx, nonce: () => 'n1' })
    expect(trigger.sourceId).toBe('hub:web')
    expect(trigger.id).toBe('hub:user-1:n1')
  })

  it('端原样带到来源串的第三段,投影器才认得出是哪个端', () => {
    expect(buildHubTrigger({ text: '跑一下回归', channel: 'mobile' }, { ...ctx, nonce: () => 'n2' }).sourceId).toBe(
      'hub:mobile',
    )
    expect(
      buildHubTrigger({ text: '跑一下回归', channel: 'desktop' }, { ...ctx, nonce: () => 'n3' }).sourceId,
    ).toBe('hub:desktop')
  })

  it('clientTurnId 是幂等锚点:同一轮重发必须组装出同一个 trigger id', () => {
    const first = buildHubTrigger({ text: '修一下登录', clientTurnId: 'turn-9' }, ctx)
    const second = buildHubTrigger({ text: '修一下登录', clientTurnId: 'turn-9' }, ctx)
    expect(first.id).toBe('hub:user-1:turn-9')
    expect(second.id).toBe(first.id)
  })

  it('没有 clientTurnId 时每次都算新的一轮,服务端不替端上编锚点', () => {
    const ids = new Set<string>()
    let n = 0
    const nonce = () => `r${++n}`
    for (let i = 0; i < 3; i++) ids.add(buildHubTrigger({ text: '整理周报' }, { ...ctx, nonce }).id)
    expect(ids.size).toBe(3)
  })

  it('线程缺省按轮次独立,不同的话各建一张票;指定线程则复用', () => {
    const a = buildHubTrigger({ text: '改轮播间距' }, { ...ctx, nonce: () => 'n4a' })
    const b = buildHubTrigger({ text: '修登录白屏' }, { ...ctx, nonce: () => 'n4b' })
    expect(a.threadId).toBe(hubTurnThread('user-1', 'n4a'))
    expect(b.threadId).toBe(hubTurnThread('user-1', 'n4b'))
    expect(a.threadId).not.toBe(b.threadId)
    expect(
      buildHubTrigger({ text: '记一下', threadId: 'thread-x' }, { ...ctx, nonce: () => 'n5' }).threadId,
    ).toBe('thread-x')
  })

  it('归属与说话人恒为令牌主体,且按 explicit 档点名交给中枢', () => {
    const trigger = buildHubTrigger({ text: '改文案', channel: 'desktop' }, { ...ctx, nonce: () => 'n6' })
    expect(trigger.actorId).toBe('user-1')
    expect(trigger.addressed).toBe(true)
    expect(trigger.fromBot).toBe(false)
  })

  it('首尾空白去掉、中间原文不动:范围唯一来源,不替人改写', () => {
    const trigger = buildHubTrigger({ text: '  把 A 页和 B 页 的间距统一  ' }, { ...ctx, nonce: () => 'n7' })
    expect(trigger.text).toBe('把 A 页和 B 页 的间距统一')
  })

  it('空话与超长话在入口就被拦住,不落到引擎再退回', () => {
    expect(() => buildHubTrigger({ text: '   ' }, { ...ctx, nonce: () => 'n8' })).toThrow(InvalidHubTurn)
    expect(() =>
      buildHubTrigger({ text: 'x'.repeat(HUB_TURN_TEXT_MAX + 1) }, { ...ctx, nonce: () => 'n9' }),
    ).toThrow(InvalidHubTurn)
  })

  it('clientTurnId 过长判非法,避免把 trigger_id 与工单输入表撑爆', () => {
    expect(() =>
      buildHubTrigger({ text: '干活', clientTurnId: 'y'.repeat(200) }, { ...ctx, nonce: () => 'n10' }),
    ).toThrow(InvalidHubTurn)
  })
})
