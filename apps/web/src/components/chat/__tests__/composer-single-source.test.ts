// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归锁：AI 对话输入框的外壳、工具栏、发送/停止按钮只能有唯一实现。
// 2026-12-28 事故：总管输入框在 Web 原生迁移时另写了一套 WebMasterComposer，
// 没接主对话的 .ai-input-shell、LaserHaloRing 与发送/停止按钮，样式与主对话漂移。
// 本锁钉死三件事：
//  1. 外壳基础类、工具栏基础类、发送/停止按钮只在 composer-frame.tsx 出现；
//  2. 主对话与总管两个宿主只能消费 ComposerShell / ComposerToolbar / ComposerSendStopActions；
//  3. 任何其他非测试组件不得再造第二套 ai-input-shell 或额外挂 LaserHaloRing（除下翻按钮）。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(HERE, '../../../..')
const SRC_ROOT = path.join(WEB_ROOT, 'src')

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, acc)
    else if (/\.(tsx|ts)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) acc.push(full)
  }
  return acc
}

const files = walk(SRC_ROOT).map((full) => ({
  rel: path.relative(WEB_ROOT, full).replace(/\\/g, '/'),
  src: fs.readFileSync(full, 'utf8'),
}))

const FRAME = 'src/components/chat/composer-frame.tsx'
const COMPOSER_HOSTS = [
  'src/components/chat/message-input.tsx',
  'src/components/master/web-master-composer.tsx',
] as const
const ALLOWED_LASER_HALO = new Set([
  FRAME,
  'src/components/chat/message-list/scroll-jump-buttons.tsx',
])

describe('AI 对话输入框组件样式唯一真相源', () => {
  it('外壳基础类只允许在 composer-frame.tsx 出现，不得手写第二套 ai-input-shell', () => {
    const owners = files
      .filter((f) => f.src.includes('ai-input-shell flex flex-col'))
      .map((f) => f.rel)
    expect(owners).toEqual([FRAME])
  })

  it('工具栏基础类只允许在 composer-frame.tsx 出现，宿主只能引用 ComposerToolbar', () => {
    const owners = files
      .filter((f) => f.src.includes('ai-input-toolbar flex min-w-0'))
      .map((f) => f.rel)
    expect(owners).toEqual([FRAME])
  })

  it('主对话与总管输入卡都只消费共享三件套，且宿主自己不再写真外壳/按钮/光带', () => {
    for (const rel of COMPOSER_HOSTS) {
      const src = files.find((f) => f.rel === rel)?.src ?? ''
      expect(src, `${rel} 必须 import 共享输入框组件`).toContain(
        "from '@/components/chat/composer-frame'",
      )
      expect(src).toContain('<ComposerShell')
      expect(src).toContain('<ComposerToolbar')
      expect(src).toContain('<ComposerSendStopActions')
      expect(src).not.toContain('ai-input-shell flex flex-col')
      expect(src).not.toContain('ai-input-toolbar flex min-w-0')
      expect(src).not.toMatch(/<LaserHaloRing/)
      expect(src).not.toMatch(
        /data-testid="(?:send-button|stop-button|master-composer-send|master-composer-stop)"/,
      )
      expect(src).not.toMatch(/<Button[^>]*size="icon-3xs"[^>]*>\s*<(?:Send|Square)\b/)
      expect(src).not.toContain('<Textarea')
    }
  })

  it('驾驶舱「问总管」输入条复用共享外壳与发送键，不得再自写第二套发送按钮', () => {
    const rel = 'src/components/master/MasterQuickAsk.tsx'
    const src = files.find((f) => f.rel === rel)?.src ?? ''
    expect(src).toContain("from '@/components/chat/composer-frame'")
    expect(src).toContain('<ComposerShell')
    expect(src).toContain('<ComposerSendStopActions')
    expect(src).not.toContain('ihui-send-action')
    expect(src).not.toContain('<MasterButton')
  })

  it('LaserHaloRing 除输入框共享组件外只允许下翻按钮挂载，禁止第三处自接光带', () => {
    const owners = files
      .filter((f) => /<LaserHaloRing\b/.test(f.src))
      .map((f) => f.rel)
      .sort()
    expect(
      owners.every((rel) => ALLOWED_LASER_HALO.has(rel) || rel === 'src/components/chat/__tests__'),
    ).toBe(true)
    expect(owners).toEqual([...ALLOWED_LASER_HALO].sort())
  })

  it('composer-frame.tsx 是唯一实现：外壳与停止键都挂 LaserHaloRing，发送/停止同用 24×24 档', () => {
    const frame = files.find((f) => f.rel === FRAME)?.src ?? ''
    expect((frame.match(/<LaserHaloRing/g) ?? []).length).toBe(2)
    expect(frame).toContain('<LaserHaloRing active={isStreaming} />')
    expect(frame).toMatch(/size="icon-3xs"[\s\S]{0,600}<LaserHaloRing active \/>/)
    expect(frame).toContain('size="icon-3xs"')
    expect(frame).toContain('ihui-send-action')
    expect(frame).toContain("sendTestId = 'send-button'")
    expect(frame).toContain("stopTestId = 'stop-button'")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
