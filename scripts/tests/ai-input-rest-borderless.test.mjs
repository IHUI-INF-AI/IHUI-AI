// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 输入框文字容器描边不变量(2026-11-23 用户定档):
//   纯打字文字容器静息不画描边,只留填充底;聚焦时只出现一层墨环(亮纯黑/暗纯白)。
// 这里锁住 RN/小程序两端实现形态,防止把常驻灰框或第二层内框加回来。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8')

const cssBlock = (text, selector) => {
  const at = text.indexOf(selector)
  if (at < 0) return ''
  const open = text.indexOf('{', at)
  const close = text.indexOf('}', open)
  return open >= 0 && close > open ? text.slice(open + 1, close) : ''
}

test('RN 大输入框:外层 fieldShell 独担 1px stroke.field 描边,内层文字框不再画第二层', () => {
  const src = read('apps/mobile-rn/src/components/InputArea.tsx')
  assert.match(src, /fieldShell:\s*\{[\s\S]*?borderColor: tokens\.stroke\.field/)
  assert.match(src, /fieldShellFocused:\s*\{[\s\S]*?borderColor: tokens\.stroke\.field/)
  // 2026-12-18 回归:TextField 基座静息描边改补 tk.stroke.field 后,inputBare 漏写透明
  // 会把单层外框变成「外框+内框」双层边框;静息态也必须由内层样式显式压成透明。
  assert.match(src, /inputBare:\s*\{[\s\S]*?borderColor: 'transparent'/)
  assert.match(src, /focusedStyle={styles\.inputFocusTransparent}/)
  assert.match(src, /inputFocusTransparent:\s*\{[\s\S]*?borderColor: 'transparent'/)
})

test('RN 聊天输入栏单一入口:BottomActionBar 委托 ChatInputBar,不另起第二套描边', () => {
  const bar = read('apps/mobile-rn/src/components/BottomActionBar.tsx')
  assert.match(bar, /import \{ ChatInputBar \} from '\.\/chat\/ChatInputBar'/)
  assert.doesNotMatch(bar, /borderColor:/)
  const inputBar = read('apps/mobile-rn/src/components/chat/ChatInputBar.tsx')
  assert.match(inputBar, /<InputArea[\s\S]*?transparentBackground/)
})

test('RN 共享聊天输入壳:内层文字容器静息透明,外层壳统一取 stroke 角色', () => {
  for (const rel of [
    'packages/app/src/features/chat/MessageInput.tsx',
    'packages/app/src/features/chat/ChatComposer.tsx',
  ]) {
    const src = read(rel)
    assert.match(src, /borderRadius: rnRadius\['2xl'\],[\s\S]*?borderColor: 'transparent'/, rel)
  }
})

test('小程序 AI 输入壳:field 灰描边走 stroke-field 单源(2rpx = 1px)', () => {
  const css = read('apps/miniapp-taro/src/pkg-ai/ai/chat.css')
  const block = cssBlock(css, '.search-box-bor')
  assert.match(block, /border:\s*2rpx solid var\(--color-stroke-field\)/)
})

test('web AI 输入卡:常态 field 灰描边,聚焦只加紫辉光不改描边', () => {
  const css = read('apps/web/app/globals.css')
  const shell = cssBlock(css, '.ai-input-shell {')
  assert.match(shell, /border-color:\s*var\(--color-stroke-field\)/)

  const idleFocus = cssBlock(css, '.ai-input-shell--idle:focus-within')
  assert.match(idleFocus, /border-color:\s*var\(--color-stroke-field\)/)
  assert.match(idleFocus, /0 0 8px 0 var\(--color-ai-input-glow-soft\)/)
  assert.match(idleFocus, /0 0 22px -2px var\(--color-ai-input-glow-strong\)/)
  assert.doesNotMatch(idleFocus, /--chart-5|8b5cf6|violet/)

  const highRiskFocus = cssBlock(css, '.ai-input-shell--high-risk:focus-within')
  assert.match(highRiskFocus, /border-color:\s*var\(--color-stroke-focus\)/)
  assert.doesNotMatch(highRiskFocus, /--color-primary/)
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
