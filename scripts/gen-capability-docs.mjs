#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 能力文档派生器:把 Web 端静态能力矩阵(src 唯一真相源)抽成 RN 可读的纯数据模块。
//
// 为什么要派生:两份数据文件都 `import ... from 'lucide-react'` 并把图标组件塞进数据,
// RN 端无法加载 lucide-react(Web 专属)。派生只搬文字字段(图标/view 不搬),源文件仍是
// 唯一真相源;漂移由 `--check` 拦住(移动端测试里调用)。
//
// 用法:
//   node --import tsx scripts/gen-capability-docs.mjs          # 写文件
//   node --import tsx scripts/gen-capability-docs.mjs --check  # 只比对,漂移 exit 1

import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
import { injectText } from './watermark.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(ROOT, 'packages/shared/src/data/capability-docs.ts')
const CHECK = process.argv.includes('--check')

const ihui = await import(pathToFileURL(resolve(ROOT, 'apps/web/src/data/ihui-capabilities.ts')).href)
const rea = await import(pathToFileURL(resolve(ROOT, 'apps/web/src/data/rea-capabilities.ts')).href)

const pick = (c) => ({
  id: c.id,
  name: c.name,
  category: c.category,
  maturity: c.maturity,
  summary: c.summary,
  target: c.target,
  ...(c.source ? { source: c.source } : {}),
})

const json = (v) => JSON.stringify(v, null, 2)

const rawBody = `// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
//
// 本文件由 scripts/gen-capability-docs.mjs 自动派生,勿手改。
// 源:apps/web/src/data/ihui-capabilities.ts 与 apps/web/src/data/rea-capabilities.ts
// 只搬文字字段(不搬 lucide 图标与插件视图),供 RN 原生屏只读呈现。

export type CapabilityMaturity = 'A' | 'B' | 'C'

export interface CapabilityDocItem {
  id: string
  name: string
  category: string
  maturity: CapabilityMaturity
  summary: string
  target: string
  source?: string
}

export const IHUI_CAPABILITY_DOCS: CapabilityDocItem[] = ${json(ihui.IHUI_CAPABILITIES.map(pick))}

export const REA_CAPABILITY_DOCS: CapabilityDocItem[] = ${json(rea.REA_CAPABILITIES.map(pick))}
`

const body = injectText(rawBody, { rel: 'packages/shared/src/data/capability-docs.ts' }).text

if (CHECK) {
  const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
  if (current !== body) {
    console.error('[gen-capability-docs] 派生文件与源不一致,请运行 node --import tsx scripts/gen-capability-docs.mjs')
    process.exit(1)
  }
  console.log(`[gen-capability-docs] 一致:ihui ${ihui.IHUI_CAPABILITIES.length} 项 / rea ${rea.REA_CAPABILITIES.length} 项`)
} else {
  writeFileSync(OUT, body, 'utf8')
  console.log(`[gen-capability-docs] 已写入 ${OUT}:ihui ${ihui.IHUI_CAPABILITIES.length} 项 / rea ${rea.REA_CAPABILITIES.length} 项`)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
