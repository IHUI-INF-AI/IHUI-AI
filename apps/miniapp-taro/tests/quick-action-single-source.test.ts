// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']

describe('小程序快捷按钮单一实现与旧提示词清理回归锁(2026-12-27)', () => {
  it('小程序聊天页输入区统一走 @ihui/ui-native 的 QuickActionButton', () => {
    const shell = read('apps/miniapp-taro/src/pkg-ai/ai/chat-shell-extras.tsx')
    expect(shell).toContain("import { QuickActionButton } from '@ihui/ui-native'")
    expect(shell).toContain('icon={PenLine}')
    expect(shell).toContain("label={t('eduMarking.chatQuickPrompt')}")
    expect(shell).toContain('testID="ai-marking-quick-prompt"')
    expect(shell).toContain('busy={quickMarkingBusy === true}')
    expect(shell).toContain('<QuickActionButton')
    // 组件不开放 style / textStyle 覆写，小程序壳也不得旁路自拼外观
    expect(shell).not.toMatch(/<QuickActionButton[\s\S]{0,400}\bstyle=/)
    expect(shell).not.toContain('suggestions={suggestions}')
    expect(shell).not.toContain('onSuggestion={handleSuggestion}')
  })

  it('小程序批改快捷按钮复用共享提示词与既有上传/发送链，不再保留旧五连建议项', () => {
    const chat = read('apps/miniapp-taro/src/pkg-ai/ai/chat.tsx')
    expect(chat).toContain("from '@ihui/shared/constants/edu-marking-quick-prompt'")
    expect(chat).toContain('AI_MARKING_QUICK_PROMPT')
    expect(chat).toContain("from '@/utils/upload-image'")
    expect(chat).toContain('handleQuickMarkingPrompt')
    expect(chat).toContain('quickMarkingBusy')
    expect(chat).not.toContain("tList('ai.suggestions')")
    expect(chat).not.toContain('handleSuggestion')
    expect(chat).not.toContain('suggestions,')
    const list = read('apps/miniapp-taro/src/pkg-ai/ai/chat-list-extras.tsx')
    expect(list).not.toContain('suggestions')
    expect(list).not.toContain('suggest-list')
    expect(list).not.toContain('suggest-item')
    const css = read('apps/miniapp-taro/src/pkg-ai/ai/chat.css')
    expect(css).not.toContain('.suggest-list')
    expect(css).not.toContain('.suggest-item')
    expect(css).toContain('.quick-action-row')
  })

  it('小程序根容器把主题档注入共享 AppColorSchemeProvider，快捷按钮等共享组件跟随明暗切换', () => {
    const root = read('apps/miniapp-taro/src/components/ThemeRoot.tsx')
    expect(root).toContain("import { AppColorSchemeProvider } from '@ihui/ui-native/color-scheme'")
    expect(root).toMatch(
      /<AppColorSchemeProvider\s+scheme=\{resolved\}[\s\S]*<ThemeRootNestedContext\.Provider/,
    )
  })

  it('小程序主题根 hook 有本地状态设置器，偏好切换即时同步且不引用未定义变量', () => {
    const theme = read('apps/miniapp-taro/src/lib/theme.ts')
    expect(theme).toContain('function useResolvedThemeState()')
    expect(theme).toContain('const [resolved, setResolved] = useResolvedThemeState()')
    expect(theme).not.toContain(
      'const resolved = useResolvedTheme()\n\n  // 页面每次显示时重放 chrome',
    )
  })

  it('小程序 RN 主题兼容层切换主题不再引用未定义 setter，并订阅偏好与系统配色变化', () => {
    const shim = read('apps/miniapp-taro/src/rn-compat/theme.tsx')
    expect(shim).toContain('useThemePreference()')
    expect(shim).toContain('setThemePreference(toPreference(next))')
    expect(shim).not.toContain('setResolved(')
    const lib = read('apps/miniapp-taro/src/lib/theme.ts')
    expect(lib).toContain('export function useThemePreference()')
    const apis = read('apps/miniapp-taro/src/rn-compat/apis.ts')
    expect(apis).toContain('export function useColorScheme()')
    expect(apis).toContain('return useResolvedTheme()')
    const barrel = read('apps/miniapp-taro/src/rn-compat/index.ts')
    expect(barrel).toContain("export * from './apis'")
    expect(barrel).not.toContain('export const Appearance =')
  })

  it('五语言包删除旧五连提示词并补齐小程序批改快捷文案(与 RN 单一源逐字一致)', () => {
    for (const locale of LOCALES) {
      const shared = JSON.parse(read(`packages/i18n/messages/shared/${locale}.json`)) as {
        ai?: { suggestions?: unknown }
      }
      expect(shared.ai?.suggestions, `shared/${locale} 仍残留 ai.suggestions`).toBeUndefined()

      const miniapp = JSON.parse(read(`packages/i18n/messages/miniapp-taro/${locale}.json`)) as {
        ai?: { suggestions?: unknown }
        eduMarking?: {
          uploadFailed?: string
          chatQuickPrompt?: string
          chatQuickPromptHint?: string
        }
      }
      const mobile = JSON.parse(read(`packages/i18n/messages/mobile-rn/${locale}.json`)) as {
        eduMarking: {
          uploadFailed: string
          chatQuickPrompt: string
          chatQuickPromptHint: string
        }
      }
      expect(
        miniapp.ai?.suggestions,
        `miniapp-taro/${locale} 仍残留 ai.suggestions`,
      ).toBeUndefined()
      expect(miniapp.eduMarking?.uploadFailed).toBe(mobile.eduMarking.uploadFailed)
      expect(miniapp.eduMarking?.chatQuickPrompt).toBe(mobile.eduMarking.chatQuickPrompt)
      expect(miniapp.eduMarking?.chatQuickPromptHint).toBe(mobile.eduMarking.chatQuickPromptHint)
    }
  })
})
