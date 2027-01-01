// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 回归锁:AI 对话框主操作按钮的尺寸必须来自 Button 的 icon-* 尺寸档,className 只准给颜色与定位。
// 2026-12-27 事故:收编批次在 className 里加了 h-auto/px-0/justify-start 去抵消 Button 默认档,
// tailwind-merge 让 h-auto 吃掉了图标常量的 h-8、justify-start 盖掉 justify-center,
// 发送按钮塌成 32×16 黑色扁条、箭头左偏。本测试用真实的 buttonVariants + cn 合并结果钉死几何。
// 同日按用户「按钮太大」反馈对标主流 IDE:发送/停止主操作收为 icon-xs(28×28 + 16px 图标),
// 引用当前页面等普通工具仍走 icon(32×32)。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ICON_BUTTON_ACTION_DISABLED_CLASS } from '@ihui/design-tokens'
import { buttonVariants, cn } from '@ihui/ui-react'

const HERE = path.dirname(fileURLToPath(import.meta.url))
// 发送/停止按钮在唯一共享组件 composer-frame.tsx；引用当前页面等工具钮仍在 message-input.tsx。
const SOURCE = [
  fs.readFileSync(path.resolve(HERE, '..', 'composer-frame.tsx'), 'utf8'),
  fs.readFileSync(path.resolve(HERE, '..', 'message-input.tsx'), 'utf8'),
].join('\n')
const GLOBALS_CSS = fs.readFileSync(path.resolve(HERE, '../../../../app/globals.css'), 'utf8')
const WEB_ROOT = path.resolve(HERE, '../../../..')

/** 桌面 Web 其余 AI 对话发送按钮:同一 28×28 档位,禁止退回手写尺寸或 32/40 大按钮 */
const AI_SEND_SOURCES = [
  'src/components/media/ai-document-panel.tsx',
  'app/(main)/admin/agents/examine/ExamineChatDialog.tsx',
  'app/(main)/admin/demand-audit/DemandAuditApprovalDialog.tsx',
] as const

/** 与 Button 组件内部一致的真实合并链路:cn(buttonVariants({ variant, size, className })) */
function merged(className: string): string[] {
  return cn(buttonVariants({ variant: 'bare', size: 'icon-xs', className }))
    .split(/\s+/)
    .filter(Boolean)
}

/** 从源码里取出包含指定 data-testid 的完整 <Button>…</Button> 块(花括号/字符串感知) */
function buttonTagByTestId(testId: string): string {
  // 主对话/总管发送停止钮共用 composer-frame.tsx，testid 由 sendTestId/stopTestId 属性传入
  const needle =
    testId === 'stop-button'
      ? 'data-testid={stopTestId}'
      : testId === 'send-button'
        ? 'data-testid={sendTestId}'
        : `data-testid="${testId}"`
  let from = 0
  while (from < SOURCE.length) {
    const start = SOURCE.indexOf('<Button', from)
    if (start < 0) break
    let i = start + '<Button'.length
    let depth = 0
    let quote: string | null = null
    let openEnd = -1
    while (i < SOURCE.length) {
      const ch = SOURCE[i]
      if (quote) {
        if (ch === '\\') i++
        else if (ch === quote) quote = null
      } else if (ch === '"' || ch === "'" || ch === '`') quote = ch
      else if (ch === '{') depth++
      else if (ch === '}') depth--
      else if (ch === '>' && depth === 0) {
        openEnd = i + 1
        break
      }
      i++
    }
    if (openEnd > start) {
      const openTag = SOURCE.slice(start, openEnd)
      if (openTag.includes(needle)) {
        const close = SOURCE.indexOf('</Button>', openEnd)
        if (close < 0) throw new Error(`<Button data-testid="${testId}"> 缺少闭合标签`)
        return SOURCE.slice(start, close + '</Button>'.length)
      }
    }
    from = start + 7
  }
  throw new Error(`输入框源码里找不到带 ${needle} 的 <Button>`)
}

const ACTION_TIERS = [
  { id: 'workspace-context-attach', size: 'icon', icon: 'h-4 w-4' },
  { id: 'stop-button', size: 'icon-xs', icon: null },
  { id: 'send-button', size: 'icon-xs', icon: null },
] as const

describe('AI 对话框主操作按钮几何回归锁', () => {
  it('主操作 size="icon-xs" 档位合并后是 28×28 方形 + 图标居中,不含任何抵消类', () => {
    const tokens = merged('bg-cta text-cta-foreground hover:bg-cta/90')
    expect(tokens).toContain('h-7')
    expect(tokens).toContain('w-7')
    expect(tokens).toContain('justify-center')
    expect(tokens).not.toContain('h-8')
    expect(tokens).not.toContain('w-8')
    expect(tokens).not.toContain('h-auto')
    expect(tokens).not.toContain('justify-start')
    expect(tokens).not.toContain('px-4')
    expect(tokens).not.toContain('py-2')
  })

  it('禁用态配色仍保住 28×28 方形与居中', () => {
    const tokens = merged(ICON_BUTTON_ACTION_DISABLED_CLASS)
    expect(tokens).toContain('h-7')
    expect(tokens).toContain('w-7')
    expect(tokens).toContain('justify-center')
    expect(tokens).toContain('bg-muted')
  })

  it('反例钉死:className 再混入 h-auto 就会把 h-6 吃掉(所以守门必须拦)', () => {
    const broken = merged('h-auto px-0 py-0 gap-0 justify-start bg-cta')
    expect(broken).not.toContain('h-7')
    expect(broken).not.toContain('justify-center')
    expect(broken).toContain('h-auto')
  })

  it.each(ACTION_TIERS)('$id:尺寸走 size="$size" 档位,禁止常量/抵消类进 className', ({ id, size, icon }) => {
    // 标签体内有说明注释,判据只看代码面
    const tag = buttonTagByTestId(id)
      .split('\n')
      .map((l) => l.replace(/\/\/.*$/, ''))
      .join('\n')
    expect(tag).toContain('variant="bare"')
    expect(tag).toContain(`size="${size}"`)
    if (icon) {
      expect(tag).toContain(icon)
    } else {
      // icon-xs 档位自带 [&_svg]:size-4,图标不再手写尺寸,避免与 token 漂移
      expect(tag).not.toContain('h-3.5 w-3.5')
      expect(merged('bg-cta text-cta-foreground')).toContain('[&_svg]:size-4')
    }
    expect(tag).not.toContain('ICON_BUTTON_ACTION_BASE_CLASS')
    expect(tag).not.toContain('h-auto')
    expect(tag).not.toContain('justify-start')
    expect(tag).not.toContain('px-0 py-0 gap-0')
    expect(tag).not.toMatch(/\bh-[789]\b|\bw-[789]\b/)
  })

  it('停止按钮保留 relative 供激光光带贴边', () => {
    const stop = buttonTagByTestId('stop-button')
    expect(stop).toContain('relative bg-cta text-cta-foreground hover:bg-cta/90')
  })

  it.each(AI_SEND_SOURCES)('%s 的 AI 发送按钮也走 size="icon-xs" 统一档位', (relative) => {
    const source = fs.readFileSync(path.resolve(WEB_ROOT, relative), 'utf8')
    expect(source).toContain('size="icon-xs"')
    expect(source).not.toMatch(/size="(?:icon|sm)"[^>]*>\s*<Send\b/)
  })

  it('总管输入卡不再自写发送按钮，必须委托共享 ComposerSendStopActions', () => {
    const master = fs.readFileSync(
      path.resolve(WEB_ROOT, 'src/components/master/web-master-composer.tsx'),
      'utf8',
    )
    expect(master).toContain('<ComposerSendStopActions')
    expect(master).not.toContain('data-testid="master-composer-send"')
    expect(master).not.toContain('data-testid="master-composer-stop"')
  })

  it('底栏 40px 最小点击区只作用于触屏设备,桌面窄面板发送/停止保持 28×28', () => {
    expect(GLOBALS_CSS).toMatch(
      /@media \(max-width: 639px\) and \(pointer: coarse\) \{[\s\S]*?\.ai-input-toolbar-send > button[\s\S]*?min-width: 40px;[\s\S]*?min-height: 40px;/,
    )
    expect(GLOBALS_CSS).not.toMatch(/@media \(max-width: 639px\) \{\s*\.ai-input-toolbar/)
  })

  it('底栏内部不换行:模型名过长时只有模型触发钮可压缩(2027-01-01 篡位修复)', () => {
    // 2027-01-01 李总报「模型选择栏那行都篡位」:AI 面板 --force-text 下模型名 160px 时
    // actions 自然宽 254 > max-width 234,旧 flex-wrap:wrap 把「实时对话」和模型钮挤成
    // 两行、左簇/发送各按自身中线居中 ⇒ 底栏三条垂直基线错位。
    // 判据:actions 组必须 nowrap;模型触发钮是唯一允许收缩(flex-shrink:1)的锚点,
    // 其余固定尺寸锚点仍 flex-shrink:0 不许被压(2026-11-03 重叠护栏不放宽)。
    const actionsBlock = GLOBALS_CSS.match(/\.ai-input-toolbar-actions\s*\{[^}]*\}/)?.[0] ?? ''
    expect(actionsBlock).toContain('flex-wrap: nowrap')
    expect(actionsBlock).not.toContain('flex-wrap: wrap')
    expect(GLOBALS_CSS).toMatch(
      /\.ai-input-toolbar-actions > \*:has\(\.model-selector-text\) \{\s*flex-shrink: 1;\s*\}/,
    )
    expect(GLOBALS_CSS).toMatch(
      /\.ai-input-toolbar-left > \*,\s*\.ai-input-toolbar-actions > \*,\s*\.ai-input-toolbar-send > \* \{\s*flex-shrink: 0;\s*\}/,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
