// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Drawer「更多入口」映射 + 会话跳转参数单一出口(2026-12-13,第 36 笔)。
 *
 * 立因:PlazaScreen 与 ProfileScreen 各写一份 26 行 switch,逐条对应同一批
 * 路由名;会话跳转两屏各拼一份 params,其中 Plaza 漏了 modelId ——
 * 对话页拿不到模型 id,回显落到默认模型。
 */

const SCREENS = {
  PlazaScreen: readFileSync(join(__dirname, '../src/screens/PlazaScreen.tsx'), 'utf8'),
  ProfileScreen: readFileSync(join(__dirname, '../src/screens/ProfileScreen.tsx'), 'utf8'),
}
const LIB = readFileSync(join(__dirname, '../src/navigation/drawer-extra-route.ts'), 'utf8')

describe('Drawer 更多入口 — 屏幕不得再写 switch', () => {
  for (const [name, text] of Object.entries(SCREENS)) {
    it(`${name} 不写 switch (menu) 映射表`, () => {
      expect(text).not.toMatch(/switch \(menu\)/)
    })

    it(`${name} 从 drawer-extra-route 取映射`, () => {
      expect(text).toContain("from '../navigation/drawer-extra-route'")
      expect(text).toContain('DRAWER_EXTRA_ROUTES[menu]')
    })

    it(`${name} 会话跳转走 drawerChatParams`, () => {
      // prettier 可能把调用拆成多行,只判函数名 + 首参是会话 id
      expect(text).toMatch(/drawerChatParams\(\s*id,/)
    })
  }
})

describe('DRAWER_EXTRA_ROUTES — 覆盖 6 个入口', () => {
  it('六个 key 全在', () => {
    for (const k of ['tools', 'aigc', 'learn', 'modelPlaza', 'company', 'assistant']) {
      expect(LIB, k).toMatch(new RegExp(`\\b${k}:\\s*'`))
    }
  })

  it('映射到既有根栈路由名', () => {
    expect(LIB).toMatch(/tools:\s*'Settings'/)
    expect(LIB).toMatch(/aigc:\s*'AigcList'/)
    expect(LIB).toMatch(/company:\s*'Distribution'/)
    expect(LIB).toMatch(/assistant:\s*'Assistant'/)
  })
})

describe('drawerChatParams — 必须带 modelId', () => {
  it('四个字段齐备(缺 modelId 会让对话页回落到默认模型)', () => {
    expect(LIB).toMatch(/conversationId,/)
    expect(LIB).toMatch(/title: conv\?\.title/)
    expect(LIB).toMatch(/modelName: conv\?\.modelConfig\?\.name/)
    expect(LIB).toMatch(/modelId: conv\?\.modelConfig\?\.id/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
