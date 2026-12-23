// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抽屉会话项映射单一出口(第 24 笔收编)。
 *
 * 守的是什么:五个屏(Agent / Plaza / Chat / News / Profile)曾各写一份
 * `mapConversationToDrawer`,其中 Agent↔Plaza 逐字同体,News 是第三份变体,
 * Chat / Profile 另两个变体。五份都在做同一件事 —— 把列表 API 的一条会话,变成
 * 抽屉里那一行(ShareScreen 2026-12-19 已移除抽屉入口,仅保留返回键)。
 *
 * 三处实测差异在本笔被逐条收口:
 *   1. 兜底文案:三屏传字符串、三屏传 `t` 函数 ⇒ 出口只接已解析字符串,
 *      "模块顶层不调 t()" 由签名保证,不再靠注释;
 *   2. 标题截断:Profile 独有 40 字档 ⇒ 走 `options.titleMaxChars`,缺省不截断;
 *   3. `source` 字段:Chat / Profile 的副本漏传 ⇒ 出口一律透传。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { toDrawerConversationItem } from '../src/lib/conversation-drawer-item'

const SCREENS = [
  'src/screens/AgentScreen.tsx',
  'src/screens/PlazaScreen.tsx',
  'src/screens/ChatScreen.tsx',
  'src/screens/NewsScreen.tsx',
  'src/screens/ProfileScreen.tsx',
]

/** 只带本函数读到的字段;别的字段与映射无关,不构造 */
function conv(over: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    title: '会话标题',
    model: 'gpt-4o-mini',
    lastMessageAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
    createdAt: '2026-12-01T10:00:00.000Z',
    favorite: true,
    source: 'community',
    ...over,
    // 类型层放开:本测试只关心映射口径,不关心后端类型的其余字段
  } as never
}

describe('抽屉会话项映射单一出口', () => {
  it('五屏都不再自造 mapConversationToDrawer,统一从 lib 取', () => {
    for (const rel of SCREENS) {
      const src = readFileSync(resolve(__dirname, '..', rel), 'utf8')
      expect(src, `${rel} 应 import 出口`).toContain("from '../lib/conversation-drawer-item'")
      expect(src, `${rel} 不应再定义映射函数`).not.toMatch(/^function mapConversationToDrawer\(/m)
      expect(src, `${rel} 不应再有旧调用`).not.toMatch(/\bmapConversationToDrawer\b/)
    }
  })

  it('空标题与纯噪音标题都落到调用方给的兜底文案', () => {
    expect(toDrawerConversationItem(conv({ title: '' }), '未命名对话').title).toBe('未命名对话')
    expect(toDrawerConversationItem(conv({ title: '   ' }), '未命名对话').title).toBe('未命名对话')
    expect(toDrawerConversationItem(conv({ title: null }), '未命名对话').title).toBe('未命名对话')
    // Profile 的 40 字档:去噪后整条为空同样回落,不会出现空标题行
    expect(
      toDrawerConversationItem(conv({ title: '   ' }), '未命名对话', { titleMaxChars: 40 }).title,
    ).toBe('未命名对话')
  })

  it('标题截断档只在显式要求时生效(缺省保持五屏现有观感)', () => {
    const long = '甲'.repeat(60)
    expect(toDrawerConversationItem(conv({ title: long }), 'x').title).toBe(long)
    expect(
      toDrawerConversationItem(conv({ title: long }), 'x', { titleMaxChars: 40 }).title,
    ).toHaveLength(40)
  })

  it('时间戳优先「最近活跃」,回退更新时间 → 创建时间', () => {
    const base = Date.UTC(2026, 11, 13, 10, 0, 0)
    expect(toDrawerConversationItem(conv(), 'x').createdAt).toBe(base)
    expect(
      toDrawerConversationItem(
        conv({ lastMessageAt: null, updatedAt: '2026-12-12T10:00:00.000Z' }),
        'x',
      ).createdAt,
    ).toBe(Date.UTC(2026, 11, 12, 10, 0, 0))
    expect(
      toDrawerConversationItem(conv({ lastMessageAt: null, updatedAt: null }), 'x').createdAt,
    ).toBe(Date.UTC(2026, 11, 1, 10, 0, 0))
  })

  it('时间戳三者全缺时落到当前时刻,不落到 1970', () => {
    const before = Date.now()
    const { createdAt } = toDrawerConversationItem(
      conv({ lastMessageAt: null, updatedAt: null, createdAt: null }),
      'x',
    )
    expect(createdAt).toBeGreaterThanOrEqual(before)
    expect(createdAt).toBeLessThanOrEqual(Date.now())
  })

  it('模型、收藏、来源三个字段的映射口径', () => {
    const full = toDrawerConversationItem(conv(), 'x')
    expect(full.modelConfig).toEqual({ id: 'gpt-4o-mini', name: 'gpt-4o-mini', icon: undefined })
    expect(full.favorited).toBe(true)
    expect(full.source).toBe('community')

    const bare = toDrawerConversationItem(
      conv({ model: '', favorite: undefined, source: null }),
      'x',
    )
    expect(bare.modelConfig).toBeUndefined()
    expect(bare.favorited).toBe(false)
    expect(bare.source).toBeNull()
  })

  it('Chat / Profile 漏传的 source 现在一并透出(本笔修掉的字段丢失)', () => {
    for (const source of ['community', 'customer_service', 'normal']) {
      expect(toDrawerConversationItem(conv({ source }), 'x').source).toBe(source)
    }
  })

  it('会话备注从 metadata.remark 透出并去除首尾空白;空备注不下发', () => {
    expect(
      toDrawerConversationItem(conv({ metadata: { remark: '  重要客户方案  ' } }), 'x').remark,
    ).toBe('重要客户方案')
    expect(
      toDrawerConversationItem(conv({ metadata: { remark: '   ' } }), 'x').remark,
    ).toBeUndefined()
    expect(toDrawerConversationItem(conv({ metadata: null }), 'x').remark).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
