// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Drawer 扩展菜单整族回收 + 会话跳转参数单一出口(2026-12-13,第 36/38 笔)。
 *
 * 背景:`Drawer` 的 `onNavigateExtra` prop 自 2026-09 起就没被组件消费
 * (web 同构版无扩展菜单入口,Drawer.tsx 里除类型定义外 aigc/learn/modelPlaza/
 * assistant 一次都没出现)—— 9 个屏各养一份 `handleNavigateExtra` switch,
 * 全是永远不执行的死代码,其中 RankingDetail / ChatScreen 还把 company 分支
 * 误接到 Assistant。第 38 笔整族删除:prop、类型、8 处函数、9 处传参、
 * packages/types 里的必填字段。
 *
 * 会话跳转仍要同源:Plaza 原先漏 modelId,对话页拿不到模型 id。
 */

const SCREENS_DIR = join(__dirname, '../src/screens')
const LIB = readFileSync(join(__dirname, '../src/navigation/drawer-chat-params.ts'), 'utf8')
const DRAWER_ACTIONS = readFileSync(
  join(__dirname, '../src/navigation/drawer-actions.ts'),
  'utf8',
)

const screens = readdirSync(SCREENS_DIR)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ name: f, text: readFileSync(join(SCREENS_DIR, f), 'utf8') }))

describe('扩展菜单整族 — 不得回潮', () => {
  it('屏幕里没有 onNavigateExtra / DrawerExtraMenu', () => {
    const offenders = screens
      .filter((s) => /onNavigateExtra|DrawerExtraMenu/.test(s.text))
      .map((s) => s.name)
    expect(offenders).toEqual([])
  })

  it('Drawer 组件不再声明 onNavigateExtra / DrawerExtraMenu', () => {
    const drawer = readFileSync(join(__dirname, '../src/components/Drawer.tsx'), 'utf8')
    expect(drawer).not.toMatch(/onNavigateExtra\??:/)
    expect(drawer).not.toMatch(/export type DrawerExtraMenu/)
  })

  it('没有 handleNavigateExtra 之类的死映射函数', () => {
    const offenders = screens
      .filter((s) => /const (handleNavigateExtra|onNavigateExtra)\s*=/.test(s.text))
      .map((s) => s.name)
    expect(offenders).toEqual([])
  })
})

describe('会话跳转 — 走 drawerChatParams', () => {
  it('drawer-actions 是会话跳转的唯一出口,内部才拼 drawerChatParams', () => {
    expect(DRAWER_ACTIONS).toContain("from './drawer-chat-params'")
    expect(DRAWER_ACTIONS).toMatch(/drawerChatParams\(\s*conversationId,/)
  })

  for (const name of ['PlazaScreen.tsx', 'ProfileScreen.tsx']) {
    it(`${name} 经共享 openDrawerConversation 跳会话`, () => {
      const s = screens.find((x) => x.name === name)
      expect(s, name).toBeTruthy()
      expect(s!.text).toContain("from '../navigation/drawer-actions'")
      expect(s!.text).toContain('openDrawerConversation(')
    })
  }

  it('drawerChatParams 四字段齐备(缺 modelId 会让对话页回落到默认模型)', () => {
    expect(LIB).toMatch(/conversationId,/)
    expect(LIB).toMatch(/title: conv\?\.title/)
    expect(LIB).toMatch(/modelName: conv\?\.modelConfig\?\.name/)
    expect(LIB).toMatch(/modelId: conv\?\.modelConfig\?\.id/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
