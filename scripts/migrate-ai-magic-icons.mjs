#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 一次性迁移脚本:把 web 端 "AI 动作语义" 的 Wand2 硬编码改为语义注册表 aiMagic。
// 用法: node scripts/migrate-ai-magic-icons.mjs [--write]
// 默认 dry-run 只打印每个文件的变更摘要,不写盘。
import { readFileSync, writeFileSync } from 'node:fs'

const FILES = [
  'apps/web/src/components/ai/context-reference-panel.tsx',
  'apps/web/src/components/ai/spec-panel/constants.ts',
  'apps/web/src/components/ai/spec-panel/SpecGenerateTab.tsx',
  'apps/web/src/components/api-docs/CurlPlayground.tsx',
  'apps/web/src/components/chat/command-arg-templates.ts',
  'apps/web/src/components/chat/input-status-slot.tsx',
  'apps/web/src/components/chat/message-input.tsx',
  'apps/web/src/components/ide/terminal-panel/AiDiagnoseOverlay.tsx',
  'apps/web/src/components/media/ai-revision-panel.tsx',
  'apps/web/src/components/media/file-viewer-dialog.tsx',
  'apps/web/src/components/publish/AiWritingAssistant.tsx',
  'apps/web/src/components/settings/appearance/custom-theme-card.tsx',
  'apps/web/app/(main)/admin/edu/exam/papers-manual/page.tsx',
  'apps/web/app/(main)/admin/edu/exam/papers-random/page.tsx',
  'apps/web/app/(main)/admin/fin-accounting/docs-tab.tsx',
  'apps/web/app/(main)/admin/gen-ui/ai/page.tsx',
  'apps/web/app/(main)/admin/gen-ui/page.tsx',
  'apps/web/app/(main)/admin/tool/gen/page.tsx',
  'apps/web/app/(main)/edu/edu-management/scheduling/PageClient.tsx',
  'apps/web/app/(main)/self-media/koubo/page.tsx',
  'apps/web/app/(main)/self-media/wechat/page.tsx',
  'apps/web/app/(main)/settings/llm/byok-wizard.tsx',
  'apps/web/app/(main)/settings/llm/ModelFormDialog.tsx',
  'apps/web/app/(main)/settings/llm/PageClient.tsx',
]

const IMPORT_LINE = "import { semanticIconComponent } from '@/lib/generated/semantic-icons'"
const CONST = "const MagicIcon = semanticIconComponent('aiMagic')"

function migrate(src) {
  const count = (src.match(/\bWand2\b/g) || []).length
  if (!count) return { out: src, count: 0, skipped: 'no Wand2' }

  // 逐行状态机:精确处理 import 块(含多行),避免正则只匹配首行破坏代码。
  const lines = src.split('\n')
  const out = []
  let inImport = false
  let firstImportStart = -1
  let lastImportEnd = -1

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]
    if (/^import\b/.test(line)) {
      if (firstImportStart < 0) firstImportStart = out.length
      inImport = true
    }
    if (inImport) {
      if (/^\s*Wand2,\s*$/.test(line)) {
        // 独立成行的 Wand2, 整行丢弃
      } else {
        line = line
          .replace(/\bWand2\s*,\s*/g, '')
          .replace(/,\s*\bWand2\b/g, '')
          .replace(/\bWand2\b/g, '')
          .replace(/\{\s*,/g, '{')
          .replace(/,\s*\}/g, '}')
        out.push(line)
      }
      if (/from\s+['"][^'"]+['"]/.test(line) || /^import\s+['"]/.test(line)) {
        inImport = false
        lastImportEnd = out.length
      }
    } else {
      out.push(line)
    }
  }
  if (firstImportStart < 0 || lastImportEnd < 0) return { out: src, count, skipped: 'no import' }

  // body 中 Wand2 → MagicIcon(import 块已处理,此处只动正文)。
  const final = out.map((l) => l.replace(/\bWand2\b/g, 'MagicIcon'))
  // 先插常量(较大索引),再插 import(较小索引),避免索引偏移。
  if (!final.some((l) => l.includes('const MagicIcon ='))) {
    final.splice(lastImportEnd, 0, CONST, '')
  }
  if (!final.some((l) => l.includes('semantic-icon'))) {
    final.splice(firstImportStart, 0, IMPORT_LINE)
  }
  return { out: final.join('\n'), count }
}

let changed = 0
for (const f of FILES) {
  const src = readFileSync(f, 'utf8')
  const { out, count, skipped } = migrate(src)
  if (skipped) {
    console.log(`  - ${f} : ${skipped}`)
    continue
  }
  if (out === src) {
    console.log(`  = ${f} : no change`)
    continue
  }
  changed++
  if (process.argv.includes('--preview')) {
    console.log(`\n===== ${f} =====\n` + out.split('\n').slice(0, 16).map((l, i) => `${i + 1}: ${l}`).join('\n'))
  } else {
    console.log(`  ~ ${f} : ${count} 处 Wand2 → MagicIcon`)
  }
  if (process.argv.includes('--write')) writeFileSync(f, out, 'utf8')
}
console.log(process.argv.includes('--write') ? `✓ 已迁移 ${changed} 文件` : `dry-run: 将迁移 ${changed} 文件(加 --write 落盘)`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
