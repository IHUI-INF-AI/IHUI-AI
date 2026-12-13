// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * RN 三根面(`apps/mobile-rn/src` + `packages/app/src` + `packages/ui-native/src`)里,
 * 「同一段定义体逐字出现在两个以上文件」= 同一件事的第二份实现。
 *
 * 判据:顶层 `const X = ...` / `function x(...)` 的定义体(含续行)逐字相同,且
 * 名字长度 ≥4、体不少于 2 行、不是 `styles`/`StyleSheet.create` 这类样式对象。
 * 生成物目录(`generated/`)、平台双实现(`*.web.ts`)、测试文件都不参与。
 *
 * 基线 = 0:本仓当前已把历史上扫出的 18 组全部收编(见 `lib/listener-set.ts` 等),
 * 新增第二份即失败 —— 要复用,不要复制。
 */

const REPO = fs.existsSync(path.join(process.cwd(), 'apps', 'mobile-rn'))
  ? process.cwd()
  : path.resolve(process.cwd(), '..', '..')

const ROOTS = [
  path.join(REPO, 'apps/mobile-rn/src'),
  path.join(REPO, 'packages/app/src'),
  path.join(REPO, 'packages/ui-native/src'),
]

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules' || entry.name === 'generated')
        continue
      walk(full, out)
    } else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

function collectDuplicates(): { name: string; files: string[] }[] {
  const defs = new Map<string, { files: string[]; bodies: Set<string> }>()
  for (const file of ROOTS.flatMap((root) => walk(root))) {
    if (/\.web\.tsx?$/.test(file)) continue
    const lines = fs.readFileSync(file, 'utf8').split('\n')
    for (let i = 0; i < lines.length; i++) {
      const head = lines[i] ?? ''
      if (!/^(export )?(const|function) /.test(head)) continue
      const matched = head.match(/^(?:export )?(?:const|function)\s+([A-Za-z0-9_]+)/)
      const name = matched?.[1] ?? ''
      if (name.length < 4 || name === 'styles' || name === 'StyleSheet') continue
      const body = [head]
      for (let j = i + 1; j < Math.min(lines.length, i + 60); j++) {
        const next = lines[j] ?? ''
        if (/^\S/.test(next)) break
        body.push(next)
      }
      const text = body.join('\n').trimEnd()
      if (text.split('\n').length < 2 || /StyleSheet\.create/.test(text)) continue
      const rec = defs.get(name) ?? { files: [], bodies: new Set<string>() }
      rec.files.push(path.relative(REPO, file).replace(/\\/g, '/'))
      rec.bodies.add(text)
      defs.set(name, rec)
    }
  }

  const dup: { name: string; files: string[] }[] = []
  for (const [name, rec] of defs) {
    const files = [...new Set(rec.files)]
    if (files.length >= 2 && rec.bodies.size === 1) dup.push({ name, files })
  }
  return dup
}

describe('RN 三根面:跨文件逐字相同的定义只允许一份', () => {
  it('扫描面非空(判据没跑空)', () => {
    const total = ROOTS.flatMap((root) => walk(root)).length
    expect(total).toBeGreaterThan(800)
  })

  it('重复定义基线为 0(新增第二份即失败)', () => {
    const dup = collectDuplicates()
    const detail = dup.map((d) => `${d.name}: ${d.files.join(' / ')}`).join('\n')
    expect(dup, detail).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
