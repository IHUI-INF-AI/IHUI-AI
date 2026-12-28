// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

function walkSource(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(resolve(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'build') continue
      walkSource(rel, acc)
    } else if (/\.(?:ts|tsx)$/.test(entry.name)) {
      acc.push(rel)
    }
  }
  return acc
}

describe('RN / 小程序快捷按钮单一实现与旧模板清理回归锁(2026-12-27)', () => {
  it('「帮我批改这份作业」等快捷按钮统一走 @ihui/ui-native 的 QuickActionButton', () => {
    for (const rel of [
      'apps/mobile-rn/src/components/chat/ChatInputBar.tsx',
      'apps/mobile-rn/src/screens/HomeScreen.tsx',
    ]) {
      const src = read(rel)
      expect(src, `${rel} 未使用共享 QuickActionButton`).toContain('<QuickActionButton')
      expect(src, `${rel} 仍保留本地 quickPromptChip 样式`).not.toContain('quickPromptChip')
      expect(src, `${rel} 仍手拼图标尺寸/颜色`).not.toContain('leading={<PenLine')
      expect(src).toContain('testID="ai-marking-quick-prompt"')
    }
  })

  it('总管空态开口示例在 RN / 小程序也统一走 QuickActionButton', () => {
    const body = read('packages/app/src/features/master/master-screen-body.tsx')
    expect(body).toContain('<QuickActionButton')
    expect(body).toContain('fullWidth')
    expect(body).not.toContain('styles.starterItem')
    expect(body).not.toContain('styles.starterText')
    const styles = read('packages/app/src/features/master/master-styles.ts')
    expect(styles).not.toContain('starterItem')
    expect(styles).not.toContain('starterText')
    const quick = read('packages/ui-native/src/quick-action-button.tsx')
    expect(quick).toContain('QUICK_ACTION_FULL_WIDTH_STYLE')
    expect(quick).not.toMatch(/\bstyle\?:/)
    expect(quick).not.toMatch(/\btextStyle\?:/)
  })

  it('QuickActionButton 固定外观，不开放 style / textStyle 覆写', () => {
    const src = read('packages/ui-native/src/quick-action-button.tsx')
    expect(src).toContain('QUICK_ACTION_CHIP_STYLE')
    expect(src).toContain('QUICK_ACTION_TEXT_STYLE')
    expect(src).toContain('variant="outline"')
    expect(src).not.toMatch(/\bstyle\?:/)
    expect(src).not.toMatch(/\btextStyle\?:/)
    expect(read('packages/ui-native/src/index.ts')).toContain("from './quick-action-button'")
  })

  it('小程序首页经 @rn-shells/HomeScreen 复用 RN 首页，不另建第二套快捷按钮', () => {
    const mirror = read('apps/miniapp-taro/src/pkg-mirror2/home/index.tsx')
    expect(mirror).toContain('@rn-shells/HomeScreen')
    expect(mirror).not.toContain('QuickActionButton')
  })

  it('浏览器扩展 popup 动作行使用独立 PopupActionButton 名称，不占用唯一 QuickActionButton', () => {
    expect(
      existsSync(resolve(ROOT, 'apps/extension/entrypoints/components/QuickActionButton.tsx')),
    ).toBe(false)
    expect(
      existsSync(resolve(ROOT, 'apps/extension/entrypoints/components/PopupActionButton.tsx')),
    ).toBe(true)
    const popup = read('apps/extension/entrypoints/popup/App.tsx')
    expect(popup).toContain('PopupActionButton')
    expect(popup).not.toContain('QuickActionButton')
  })

  it('其他端不再存在通用五连提示词模板组件 / 数据源', () => {
    const legacy =
      /PromptTemplates|prompt-template-data|tplSummary|tplTranslate|tplExplain|tplCode|tplPolish/
    const files = [
      ...walkSource('apps/mobile-rn/src'),
      ...walkSource('apps/miniapp-taro/src'),
      ...walkSource('apps/extension'),
      ...walkSource('apps/desktop'),
      ...walkSource('packages/app/src'),
      ...walkSource('packages/ui-native/src'),
    ]
    const hits = files.filter((rel) => legacy.test(readFileSync(join(ROOT, rel), 'utf8')))
    expect(hits).toEqual([])
  })
})
