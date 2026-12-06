// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 完整工作台入口回归（2026-12-06 立）。
 *
 * Web 的 Spec 全页签(现读十个) / 分屏 / 终端面板是桌面 IDE 扩展，移动端不复制本地树；
 * 移动端只保留一个真实入口：用已登录 WebView 打开同一张 `/chat/workbench`。
 * 本测试钉三件事：① URL 构造不出现双斜杠；② 入口从共享屏到 RN 宿主真接线；
 * ③ 两端五语都有文案，不裸 key 上屏。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { buildChatWorkbenchWebUrl } from '../webview-portal-config'

const ROOT = resolve(process.cwd())

describe('完整工作台 WebView 入口', () => {
  it('构造 /chat/workbench 绝对地址且不出现双斜杠', () => {
    const url = buildChatWorkbenchWebUrl()
    expect(url).toMatch(/^https?:\/\//)
    expect(url.endsWith('/chat/workbench')).toBe(true)
    expect(url).not.toContain('//chat/workbench')
  })

  it('共享屏暴露入口、RN 宿主接到 WebView 路由', () => {
    const shared = readFileSync(
      resolve(ROOT, '../../packages/app/src/features/chat-workbench/ChatWorkbenchScreen.tsx'),
      'utf8',
    )
    expect(shared).toContain('onOpenWebWorkbench')
    expect(shared).toContain("t('chatWorkbenchPage.openWebWorkbench')")

    const host = readFileSync(resolve(ROOT, 'src/screens/ChatWorkbenchScreen.tsx'), 'utf8')
    expect(host).toContain('buildChatWorkbenchWebUrl')
    expect(host).toContain('onOpenWebWorkbench')
    expect(host).toMatch(/navigation\.navigate\('WebView'/)
  })

  it('两端五语都带入口文案，不裸 key 上屏', () => {
    for (const app of ['mobile-rn', 'miniapp-taro']) {
      for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
        const messages = JSON.parse(
          readFileSync(resolve(ROOT, `../../packages/i18n/messages/${app}/${locale}.json`), 'utf8'),
        ) as { chatWorkbenchPage?: { openWebWorkbench?: string } }
        expect(messages.chatWorkbenchPage?.openWebWorkbench, `${app}/${locale}`).toBeTruthy()
      }
    }
  })

  it('小程序运行时词包确实带入口文案，不是只改了源 JSON', () => {
    const pack = readFileSync(
      resolve(ROOT, '../../apps/miniapp-taro/src/i18n/generated/zh-cn-pack.gen.ts'),
      'utf8',
    )
    const inline = pack.match(/ZH_CN_PACK_B64 = '([^']+)'/)
    expect(inline, 'zh-cn-pack 缺少 ZH_CN_PACK_B64').toBeTruthy()
    const zh = JSON.parse(gunzipSync(Buffer.from(inline?.[1] ?? '', 'base64')).toString()) as {
      chatWorkbenchPage?: { openWebWorkbench?: string }
      spec?: {
        nativeTitle?: string
        diffSummary?: string
        enhanceAction?: string
        advancedTitle?: string
        impactAction?: string
        requirementAction?: string
        opsTitle?: string
        pipelineRun?: string
        watchStart?: string
        copySpec?: string
        tasksCopy?: string
        branchBaseVersion?: string
        pipelineStatusPartial?: string
      }
    }
    expect(zh.chatWorkbenchPage?.openWebWorkbench).toBe('打开桌面工作台')
    expect(zh.spec?.nativeTitle).toBe('原生生成规范')
    expect(zh.spec?.diffSummary).toBe('新增 {added} 行 / 删除 {removed} 行')
    expect(zh.spec?.enhanceAction).toBe('智能增强')
    expect(zh.spec?.advancedTitle).toBe('高级工作流')
    expect(zh.spec?.impactAction).toBe('影响分析')
    expect(zh.spec?.requirementAction).toBe('需求生成')
    expect(zh.spec?.opsTitle).toBe('流水线与文件监听')
    expect(zh.spec?.pipelineRun).toBe('执行流水线')
    expect(zh.spec?.watchStart).toBe('启动监听')
    expect(zh.spec?.copySpec).toBe('复制全文')
    expect(zh.spec?.tasksCopy).toBe('复制清单')
    expect(zh.spec?.branchBaseVersion).toBe('基线版本')
    expect(zh.spec?.pipelineStatusPartial).toBe('部分完成')

    for (const locale of ['en', 'ja', 'ko', 'zh-TW']) {
      const b64 = readFileSync(
        resolve(ROOT, `../../apps/miniapp-taro/src/assets/remote-locales/${locale}.b64.txt`),
        'utf8',
      ).trim()
      const messages = JSON.parse(gunzipSync(Buffer.from(b64, 'base64')).toString()) as {
        chatWorkbenchPage?: { openWebWorkbench?: string }
        spec?: {
          nativeTitle?: string
          diffSummary?: string
          enhanceAction?: string
          advancedTitle?: string
          impactAction?: string
          requirementAction?: string
          opsTitle?: string
          pipelineRun?: string
          watchStart?: string
          copySpec?: string
          tasksCopy?: string
          branchBaseVersion?: string
          pipelineStatusPartial?: string
        }
      }
      expect(messages.chatWorkbenchPage?.openWebWorkbench, locale).toBeTruthy()
      expect(messages.spec?.nativeTitle, locale).toBeTruthy()
      expect(messages.spec?.diffSummary, locale).toBeTruthy()
      expect(messages.spec?.enhanceAction, locale).toBeTruthy()
      expect(messages.spec?.advancedTitle, locale).toBeTruthy()
      expect(messages.spec?.impactAction, locale).toBeTruthy()
      expect(messages.spec?.requirementAction, locale).toBeTruthy()
      expect(messages.spec?.opsTitle, locale).toBeTruthy()
      expect(messages.spec?.pipelineRun, locale).toBeTruthy()
      expect(messages.spec?.watchStart, locale).toBeTruthy()
      expect(messages.spec?.copySpec, locale).toBeTruthy()
      expect(messages.spec?.tasksCopy, locale).toBeTruthy()
      expect(messages.spec?.branchBaseVersion, locale).toBeTruthy()
      expect(messages.spec?.pipelineStatusPartial, locale).toBeTruthy()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
