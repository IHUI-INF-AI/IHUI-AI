#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 统一 UI 红线区间守门命令行(2026-12-31 立):
//   node scripts/check-ui-redlines-range.mjs --root <repo> --base <rev> --target <rev> [--only a;b]
// 退出码:0 通过 / 1 判红 / 2 未判定或参数错误。
import { existsSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runUiRedlineRange } from './lib/ui-redline-range.mjs'

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function flagValue(argv, flag) {
  const i = argv.indexOf(flag)
  if (i < 0) return null
  const v = argv[i + 1]
  return v && !v.startsWith('--') ? v : ''
}

export function main(argv = process.argv.slice(2)) {
  const allowed = new Set(['--root', '--base', '--target', '--only'])
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--root=') || a.startsWith('--base=') || a.startsWith('--target=')) continue
    if (!allowed.has(a)) {
      console.error(`❌ 未知参数:${a}(用法:--root <repo> --base <rev> --target <rev> [--only a;b])`)
      return 2
    }
    i++
  }
  const eq = (flag) => {
    const hit = argv.find((a) => a.startsWith(`${flag}=`))
    return hit ? hit.slice(flag.length + 1) : null
  }
  const rootRaw = flagValue(argv, '--root') ?? eq('--root') ?? SCRIPT_ROOT
  const base = flagValue(argv, '--base') ?? eq('--base')
  const target = flagValue(argv, '--target') ?? eq('--target')
  const only = flagValue(argv, '--only') ?? eq('--only')
  if (!base || !target) {
    console.error('❌ 必须同时给出 --base <rev> 与 --target <rev>')
    return 2
  }
  const root = resolve(rootRaw)
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`❌ 仓库根不存在或不是目录:${root}`)
    return 2
  }
  const r = runUiRedlineRange({ root, base, target, only, env: process.env })
  if (!r.ok) {
    console.error(`❌ UI 红线区间守门未通过(${r.errors.length} 项):`)
    for (const line of r.errors) console.error(`  ${line}`)
    return r.undetermined ? 2 : 1
  }
  console.log(
    `✅ UI 红线区间守门通过(分割线扫描 ${r.stats.noDivider ?? 0} 个文件，Button 高度档扫描 ${r.stats.buttonHeight ?? 0} 个文件，控件长宽比扫描 ${r.stats.controlAspect ?? 0} 个文件)`,
  )
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) process.exit(main())
