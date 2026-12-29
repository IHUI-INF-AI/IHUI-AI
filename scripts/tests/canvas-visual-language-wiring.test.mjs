// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

test('无限画布预览视觉语言守门已接入 pre-commit 且无跳过变量', () => {
  const pre = read('scripts/lib/pre-commit-hook.js')
  assert.match(pre, /check-canvas-visual-language\.mjs\s+--staged/)
  assert.doesNotMatch(pre, /HUSKY_SKIP_CANVAS_VISUAL|IHUI_[A-Z_]*CANVAS[A-Z_]*SKIP/i)
})

test('视觉规范文档已写入画布预览 token 红线与守门入口', () => {
  const doc = read('docs/UI_GUIDELINES.md')
  assert.match(doc, /## 14\.1 无限画布 \/ AI 面板总览预览视觉语言/)
  assert.match(doc, /check-canvas-visual-language\.mjs/)
  assert.match(doc, /foreground.*primary.*只允许用于正文、主图标、主按钮、选中\/聚焦态/)
  const agents = read('AGENTS.md')
  assert.match(agents, /6\.9 \*\*无限画布预览视觉语言红线/)
  assert.match(agents, /check-canvas-visual-language\.mjs/)
})

test('画布预览占位不再使用纯黑前景色填充或全浓度 muted-foreground', () => {
  const preview = read('apps/web/src/components/canvas/canvas-ai-panel-preview.tsx')
  assert.doesNotMatch(preview, /\b(?:bg|text|fill|stroke|border|ring)-(?:foreground|primary)\b/)
  assert.doesNotMatch(preview, /\b(?:bg|text)-muted-foreground(?![/\w-])/)
  assert.doesNotMatch(preview, /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\(/)
})

test('RN 画布预览 toneHex 只传中性 tertiary,不得传 primary/secondary', () => {
  const card = read('apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx')
  assert.match(card, /toneHex=\{tk\.text\.tertiary\}/)
  assert.doesNotMatch(card, /toneHex=\{\s*tk\.text\.(?:primary|secondary)\b/)
})
