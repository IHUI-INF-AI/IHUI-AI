// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归锁：AI 发送键统一使用纸飞机 Send 图标（Web / RN / 小程序 / 浏览器扩展）。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(HERE, '../../../..')
const REPO_ROOT = path.resolve(WEB_ROOT, '../..')

function readWeb(rel: string): string {
  return fs.readFileSync(path.resolve(WEB_ROOT, rel), 'utf8')
}
function readRepo(rel: string): string {
  return fs.readFileSync(path.resolve(REPO_ROOT, rel), 'utf8')
}

const WEB_SEND_SOURCES = [
  'src/components/chat/composer-frame.tsx',
  'src/components/master/master-dispatch-composer.tsx',
  'src/components/master/MasterQuickAsk.tsx',
  'src/components/chat/realtime-voice-dialog.tsx',
  'src/components/media/ai-document-panel.tsx',
  'app/(main)/admin/agents/examine/ExamineChatDialog.tsx',
  'app/(main)/admin/demand-audit/DemandAuditApprovalDialog.tsx',
] as const

const CROSS_END_SEND_SOURCES = [
  { file: 'apps/mobile-rn/src/components/InputArea.tsx', icon: '<Send', forbid: '<ArrowUp' },
  { file: 'packages/app/src/components/MasterComposer.tsx', icon: '<Send', forbid: '<ArrowUp' },
  { file: 'apps/extension/entrypoints/sidepanel/pages/ChatPage.tsx', icon: '<Send', forbid: '' },
  { file: 'apps/miniapp-taro/src/components/InputArea.tsx', icon: 'name="send"', forbid: '' },
] as const

describe('AI 发送键纸飞机图标跨端统一锁', () => {
  it.each(WEB_SEND_SOURCES)('Web %s 发送键使用纸飞机 Send 图标', (rel) => {
    const source = readWeb(rel)
    expect(source).toContain('<Send')
    expect(source).not.toContain('<ArrowUp')
    expect(source).not.toContain('<CornerDownLeft')
  })

  it.each(CROSS_END_SEND_SOURCES)('$file 发送键统一使用纸飞机图标', ({ file, icon, forbid }) => {
    const source = readRepo(file)
    expect(source).toContain(icon)
    if (forbid) expect(source).not.toContain(forbid)
  })

  it('Web 发送键接入纸飞机动效交互并尊重减弱动态效果', () => {
    const css = fs.readFileSync(path.resolve(WEB_ROOT, 'app/globals.css'), 'utf8')
    expect(css).toContain('.ihui-send-action')
    expect(css).toContain('@keyframes ihui-send-plane-ready')
    expect(css).toContain('@keyframes ihui-send-plane-launch')
    expect(css).toContain('@keyframes ihui-send-ring')
    expect(css).toContain('prefers-reduced-motion: reduce')
    for (const rel of [
      'src/components/chat/composer-frame.tsx',
      'src/components/master/MasterQuickAsk.tsx',
      'src/components/master/master-dispatch-composer.tsx',
    ]) {
      expect(readWeb(rel)).toContain('ihui-send-action')
    }
    for (const rel of [
      'src/components/chat/message-input.tsx',
      'src/components/master/web-master-composer.tsx',
    ]) {
      expect(readWeb(rel)).toContain("from '@/components/chat/composer-frame'")
    }
  })

  it('发送键悬停为反色亮起 + 原地预备，所有状态只绕中心缩放/旋转、绝不偏移(Web + RN)', () => {
    const css = readWeb('app/globals.css')
    const start = css.indexOf('@keyframes ihui-send-plane-hover')
    const end = css.indexOf('@keyframes ihui-send-ring')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const planeKeyframes = css.slice(start, end)
    expect(planeKeyframes).not.toMatch(/translate(?:X|Y|3d)?\(/)
    expect(planeKeyframes).toContain('@keyframes ihui-send-plane-hover')
    expect(planeKeyframes).toContain('@keyframes ihui-send-plane-ready')
    expect(planeKeyframes).toContain('@keyframes ihui-send-plane-launch')

    const actionStart = css.indexOf('.ihui-send-action {')
    const actionEnd = css.indexOf('/* 纸飞机飞向刚发出的用户气泡')
    expect(actionStart).toBeGreaterThan(-1)
    expect(actionEnd).toBeGreaterThan(actionStart)
    const actionCss = css.slice(actionStart, actionEnd)
    expect(actionCss).not.toMatch(/translate(?:X|Y|3d)?\(/)
    expect(actionCss).toContain('scale(1.12)')
    expect(actionCss).toContain('rotate(-10deg)')
    expect(actionCss).toContain('background-color: var(--color-cta-foreground)')
    expect(actionCss).toContain('color: var(--color-cta)')
    expect(actionCss).toContain('inset 0 0 0 1px var(--color-cta)')
    expect(actionCss).toContain('ihui-send-plane-hover')
    expect(actionCss).toContain('scale(0.88)')
    expect(actionCss).toContain(':not(:disabled):hover')

    const reduceCss = css.slice(
      css.lastIndexOf(
        '@media (prefers-reduced-motion: reduce)',
        css.indexOf('/* 平板/小笔记本档自动收起 AI 侧面板'),
      ),
    )
    expect(reduceCss).toContain('.ihui-send-action:not(:disabled):hover .lucide-send')
    expect(reduceCss).toContain('animation: none !important')

    const hook = readRepo('packages/ui-native/src/use-send-plane-motion.ts')
    expect(hook).not.toMatch(/translate[XY]/)
    expect(hook).toContain('Animated.spring(scale')
    expect(hook).toContain('Animated.spring(rotate')
  })

  it('发送键点击后纸飞机飞向刚发出的用户气泡，并在落点给气泡回弹反馈', () => {
    const css = fs.readFileSync(path.resolve(WEB_ROOT, 'app/globals.css'), 'utf8')
    expect(css).toContain('.ihui-send-flight-layer')
    expect(css).toContain('.ihui-send-flight-trail')
    expect(css).toContain('.ihui-send-flight-plane')
    expect(css).toContain('.ihui-send-flight-impact')
    expect(css).toContain('@keyframes ihui-send-bubble-arrive')
    expect(css).toContain('.ihui-send-bubble-arrived')

    const flight = readWeb('src/components/chat/send-plane-flight.ts')
    expect(flight).toContain('buildSendPlaneCurve')
    expect(flight).toContain('sampleSendPlaneCurve')
    expect(flight).toContain('data-message-role="user"')
    expect(flight).toContain('data-user-message-bubble="true"')
    expect(flight).toContain('data-flow-node-kind="user"')
    expect(flight).toContain('prefers-reduced-motion: reduce')

    const controller = readWeb('src/components/chat/use-message-input-controller.tsx')
    expect(controller).toContain("from '@/components/chat/send-plane-flight'")
    expect(controller).toContain('playSendPlaneFlight()')

    const messageItem = readWeb('src/components/chat/message-list/MessageItem.tsx')
    expect(messageItem).toContain('data-message-role={m.role}')
    expect(messageItem).toContain("data-user-message-bubble={isUser ? 'true' : undefined}")

    const masterComposer = readWeb('src/components/master/web-master-composer.tsx')
    expect(masterComposer).toContain("from '@/components/chat/send-plane-flight'")
    expect(masterComposer).toContain('playSendPlaneFlight()')
  })

  it('RN 发送键共用按压、发射与就绪动效并尊重减弱动态效果', () => {
    const hook = readRepo('packages/ui-native/src/use-send-plane-motion.ts')
    expect(hook).toContain('rnMotionSpring')
    expect(hook).toContain('useReduceMotionEnabled')
    for (const file of [
      'apps/mobile-rn/src/components/InputArea.tsx',
      'packages/app/src/components/MasterComposer.tsx',
    ]) {
      const source = readRepo(file)
      expect(source).toContain('useSendPlaneMotion')
      expect(source).toContain('sendPlaneMotion.launch')
      expect(source).toContain('Animated.View')
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
