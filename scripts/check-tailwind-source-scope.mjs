#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 2026-12-03 根治 Tailwind/postcss 构建死锁的守门脚本。
 *
 * 背景：Tailwind v4 默认自动扫描整棵 apps/web，把 .next-blue/.next-green/
 * .next-staging、public 产物、历史 Turbopack 缓存一起当源码；缓存里的裸 0x1A
 * 字节会让 postcss worker 解析爆炸，实测构建 10 分钟无输出、CPU 冻结。
 *
 * 永久约束：globals.css 必须使用 `@import 'tailwindcss' source(none);` 关闭自动扫描，
 * 只允许显式 @source 白名单。任何人把它改回自动扫描，这里立刻失败，绝不进入构建。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const cssPath = resolve(root, 'apps/web/app/globals.css')
const css = readFileSync(cssPath, 'utf8')
const errors = []

if (!/@import\s+'tailwindcss'\s+source\(none\)\s*;/.test(css)) {
  errors.push('globals.css 必须写 @import \'tailwindcss\' source(none); 禁止恢复自动扫描')
}

const whitelist = [
  /@source\s+'\.\/\*\*\/\*\.\{ts,tsx,mdx\}'/,
  /@source\s+'\.\.\/src\/\*\*\/\*\.\{ts,tsx,mdx\}'/,
  /@source\s+'\.\.\/\.\.\/\.\.\/packages\/ui-react\/src\/\*\*\/\*\.\{ts,tsx\}'/,
  /@source\s+'\.\.\/\.\.\/\.\.\/packages\/app\/src\/\*\*\/\*\.\{ts,tsx\}'/,
]
for (const [i, re] of whitelist.entries()) {
  if (!re.test(css)) errors.push(`globals.css 缺少第 ${i + 1} 条 @source 白名单（共 4 条）`)
}

if (/@source\s+not\s+'\.\.\/\.next/.test(css)) {
  errors.push('禁止再用 @source not 处理 .next* 目录；source(none) 已从根上关闭自动扫描')
}

if (/@source\s+[^\n]*\.next/.test(css)) {
  errors.push('@source 白名单不得包含任何 .next* 构建目录')
}

if (errors.length) {
  console.error('\n[tailwind-source-scope] 构建被守门脚本阻止：\n')
  for (const e of errors) console.error(`  - ${e}`)
  console.error('\n修复：apps/web/app/globals.css 保持 source(none) + 4 条显式 @source 白名单。\n')
  process.exit(1)
}

console.log('[tailwind-source-scope] OK：source(none) + 4 条源码白名单，构建扫描面固定。')
