// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RN AI 输入卡结构对齐 web 生产实测(2026-12-18):
//   web 真实 DOM = 外层 rounded-xl 1px field 描边(聚焦叠紫辉光)
//     + 文本区包裹 px-3 pt-2 + 内层 textarea 自带 1px line-container 描边/圆角 6/py-2 px-3/默认 3 行高
//     + 底部工具栏 px-2 pt-1 pb-2 / 32 高 ghost 按钮(左 +，右语音+模型+发送);
//     聚焦时外层紫辉光 + 内层 TextField 墨档描边并存。
// 2026-12-18 早前一版误判 web 是单层外框，把内层描边设透明导致与 web 不一致；这里改为钉住真实形态。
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

test('RN 大输入框:外层 fieldShell + 内层带 line-container 描边的 TextField,结构与 web 一致', () => {
  const src = read('apps/mobile-rn/src/components/InputArea.tsx')
  assert.match(src, /fieldShell:\s*\{[\s\S]*?borderColor: tokens\.line\.container/)
  assert.match(src, /fieldShellFocused:\s*\{[\s\S]*?borderColor: tokens\.line\.container/)
  // 内层文字框保留共享 TextField 基座的 field/focus 描边，不得再压成透明（那会退化成 web 没有的单外框）。
  assert.doesNotMatch(src, /focusedStyle=\{styles\.inputFocusTransparent\}/)
  assert.doesNotMatch(src, /inputFocusTransparent:/)
  const inputBare = cssBlock(src, 'inputBare:')
  assert.doesNotMatch(inputBare, /borderColor:\s*['"]transparent['"]/)
  assert.match(inputBare, /paddingLeft: INPUT_AREA_INPUT_PADDING_X_PX/)
  assert.match(inputBare, /paddingTop: rnSpacing\.sm/)
  assert.match(inputBare, /paddingBottom: rnSpacing\.sm/)
  assert.match(inputBare, /backgroundColor:\s*['"]transparent['"]/)
  // 文本区包裹 px-3 pt-2（12/8）；工具条 px-2 pt-1 pb-2（8/4/8）+ 32 高按钮 = 44
  assert.match(src, /textRow:\s*\{[\s\S]*?paddingHorizontal: rnSpacing\.md/)
  assert.match(src, /textRow:\s*\{[\s\S]*?paddingTop: rnSpacing\.sm/)
  const toolbarRow = cssBlock(src, 'toolbarRow:')
  assert.match(toolbarRow, /gap: rnSpacing\.xs/)
  assert.match(toolbarRow, /paddingHorizontal: rnSpacing\.sm/)
  assert.match(toolbarRow, /paddingTop: rnSpacing\.xs/)
  assert.match(toolbarRow, /paddingBottom: rnSpacing\.sm/)
  assert.match(toolbarRow, /INPUT_AREA_IN_SHELL_BTN_PX \+ rnSpacing\.xs \+ rnSpacing\.sm/)
  // 默认 3 行高（web textarea height:3lh）
  assert.match(src, /AI_INPUT_DEFAULT_LINES = 3/)
  assert.match(src, /AI_INPUT_DEFAULT_HEIGHT = rnType\.body\.lineHeight \* AI_INPUT_DEFAULT_LINES/)
  // web 工具条顺序：+ 在左，语音/模型/发送在右
  const plusAt = src.indexOf('<PlusButton active={plusActive} onPress={onPlusToggle} />')
  const modelAt = src.indexOf('{voiceUiActive ? null : modelButtonNode}')
  const sendAt = src.indexOf('{voiceUiActive ? null : sendInShellNode}')
  assert.ok(
    plusAt > 0 && modelAt > plusAt && sendAt > modelAt,
    '工具条顺序应为 + → 语音/模型 → 发送',
  )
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

test('小程序 AI 输入壳:field 灰描边走 line-container 单源(2rpx = 1px)', () => {
  const css = read('apps/miniapp-taro/src/pkg-ai/ai/chat.css')
  const block = cssBlock(css, '.search-box-bor')
  assert.match(block, /border:\s*2rpx solid var\(--color-line-container\)/)
})

test('web AI 输入卡:常态 field 灰描边,聚焦只加紫辉光不改描边', () => {
  const css = read('apps/web/app/globals.css')
  const shell = cssBlock(css, '.ai-input-shell {')
  assert.match(shell, /border-color:\s*var\(--color-line-container\)/)

  const idleFocus = cssBlock(css, '.ai-input-shell--idle:focus-within')
  assert.match(idleFocus, /border-color:\s*var\(--color-line-container\)/)
  assert.match(idleFocus, /0 0 8px 0 var\(--color-ai-input-glow-soft\)/)
  assert.match(idleFocus, /0 0 22px -2px var\(--color-ai-input-glow-strong\)/)
  assert.doesNotMatch(idleFocus, /--chart-5|8b5cf6|violet/)

  const highRiskFocus = cssBlock(css, '.ai-input-shell--high-risk:focus-within')
  assert.match(highRiskFocus, /border-color:\s*var\(--color-line-focus\)/)
  assert.doesNotMatch(highRiskFocus, /--color-primary/)
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
