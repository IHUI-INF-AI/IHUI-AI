// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve(__dirname, '../src')
const HOST_COMPAT = 'rn-compat/primitives.tsx'

function listSource(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue
      out.push(...listSource(full))
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full)
    }
  }
  return out
}

describe('小程序表单控件单一实现回归锁(2026-12-28)', () => {
  it('Input / Textarea / Switch 统一走 @ihui/ui-native，仅 rn-compat 宿主层可直取 Taro 原生输入', () => {
    const violations: string[] = []
    for (const file of listSource(SRC)) {
      const rel = relative(SRC, file).replace(/\\/g, '/')
      if (rel === HOST_COMPAT) continue
      const text = readFileSync(file, 'utf8')
      for (const name of ['Input', 'Textarea', 'Switch']) {
        const importRe = new RegExp(
          `import\\s+\\{[^}]*\\b${name}\\b[^}]*\\}\\s+from\\s+['"]@tarojs/components['"]`,
        )
        if (importRe.test(text)) violations.push(`${rel} -> ${name}`)
      }
    }
    expect(violations).toEqual([])
  })

  it('FocusField 作为小程序表单唯一适配壳，内部渲染共享 Input 而不是第二套 Taro 输入', () => {
    const focusField = readFileSync(resolve(SRC, 'components/FocusField.tsx'), 'utf8')
    expect(focusField).toContain('import { Input as SharedInput')
    expect(focusField).toContain("from '@ihui/ui-native'")
    expect(focusField).not.toMatch(
      /import\s+\{[^}]*\b(Input|Textarea)\b[^}]*\}\s+from\s+['"]@tarojs\/components['"]/,
    )
  })

  it('通知设置与开发者订阅开关使用共享 Switch 的 checked / onCheckedChange 契约', () => {
    const notification = readFileSync(resolve(SRC, 'components/NotificationSettings.tsx'), 'utf8')
    const subscribe = readFileSync(resolve(SRC, 'pkg-ai/developer/subscribe.tsx'), 'utf8')
    expect(notification).toContain("import { Switch } from '@ihui/ui-native'")
    expect(notification).toContain('onCheckedChange')
    expect(subscribe).toContain("import { Switch } from '@ihui/ui-native'")
    expect(subscribe).toContain('onCheckedChange={setNotifyNew}')
    expect(subscribe).toContain('onCheckedChange={setNotifyUpdate}')
  })
})
