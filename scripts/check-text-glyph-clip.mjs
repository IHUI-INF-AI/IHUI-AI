#!/usr/bin/env node
// 中文截断文字顶部裁切守门(2026-12-31,门 364 / push 364p):与回归测试共用 scripts/lib/text-glyph-clip-scan.mjs 判据。
//
// 为什么要有这道门:leading-none 把 line-height 压到 1,中文字形的自然行盒比它高;一旦同元素或
// 祖先同时有 truncate / overflow-hidden / line-clamp,隐藏溢出就会真实裁掉文字顶部。只修一个
// 组件必然回潮,所以把「leading-none 不得参与任何截断文字链路」做成提交链、guardian 全量、push 门与 Web 构建硬门。
//
// 用法:
//   node scripts/check-text-glyph-clip.mjs              # 判 HEAD 面(默认,guardian 全量 / push 364p / 手工)
//   node scripts/check-text-glyph-clip.mjs --staged     # 判索引面(pre-commit)
//   node scripts/check-text-glyph-clip.mjs --worktree   # 判工作区(web-prebuild 构建硬门 / 人工复核)
//   node scripts/check-text-glyph-clip.mjs --self-test  # 固定正反样本
// 退出码:0 通过 / 1 发现违规 / 2 未判定或脚本异常
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { readFaceMap } from './lib/face-reader.mjs'
import {
  EXCLUDED_PATH_RE,
  SCAN_ROOTS,
  SOURCE_EXT_RE,
  collectExportedClassConstants,
  scanTextGlyphClipSource,
  scanTextGlyphClipWorktree,
} from './lib/text-glyph-clip-scan.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function git(args) {
  const result = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
  })
  if (result.status === 1 && !result.stdout) return ''
  if (result.status !== 0) {
    throw new Error(
      `git ${args.slice(0, 4).join(' ')} 失败(status=${result.status}):${
        result.stderr || result.error?.message || 'unknown'
      }`,
    )
  }
  return result.stdout
}

/** 按判定面用 git grep 找含指定字面量(默认 leading-none)的源码文件。 */
function grepSourceFiles(face, literals = ['leading-none']) {
  const args = ['grep', '-l', '-z', '-F']
  for (const literal of literals) args.push('-e', literal)
  if (face === 'staged') args.push('--cached')
  if (face === 'head') args.push('HEAD')
  if (face === 'worktree') args.push('--untracked')
  args.push('--', ...SCAN_ROOTS)
  const raw = git(args)
  return [
    ...new Set(
      raw
        .split('\u0000')
        .map((s) => s.trim().replace(/^HEAD:/, ''))
        .filter((s) => s && SOURCE_EXT_RE.test(s) && !EXCLUDED_PATH_RE.test(s)),
    ),
  ]
}

function readSources(face, files) {
  const map = readFaceMap(ROOT, face, files, { chunk: 200, maxBuffer: 128 * 1024 * 1024 })
  const out = new Map()
  for (const rel of files) {
    const text = map.get(rel)
    if (typeof text !== 'string') throw new Error(`${face} 面取不到 ${rel}`)
    out.set(rel, text)
  }
  return out
}

function scanFace(face) {
  if (face === 'worktree') {
    const result = scanTextGlyphClipWorktree(ROOT, { withMeta: true })
    if (result.files === 0) {
      throw new Error('worktree 面枚举到 0 个源码文件(疑似扫描根目录异常)')
    }
    return result
  }
  const primaryFiles = grepSourceFiles(face)
  if (primaryFiles.length === 0) {
    throw new Error(`${face} 面枚举到 0 个含 leading-none 的源码文件(疑似取材面异常)`)
  }
  const primarySources = readSources(face, primaryFiles)
  const externalConstants = new Map()
  for (const [rel, source] of primarySources) {
    for (const [name, text] of collectExportedClassConstants(rel, source)) {
      externalConstants.set(name, text)
    }
  }
  // 跨文件常量:className={IMPORTED_BASE_CLASS} + 子级 truncate 也要被抓到
  const consumerFiles =
    externalConstants.size > 0
      ? grepSourceFiles(face, [...externalConstants.keys()]).filter((f) => !primarySources.has(f))
      : []
  const consumerSources = consumerFiles.length ? readSources(face, consumerFiles) : new Map()
  const allSources = new Map([...primarySources, ...consumerSources])
  const violations = []
  for (const [rel, source] of allSources) {
    for (const v of scanTextGlyphClipSource(rel, source, { externalConstants })) {
      violations.push({ file: rel, ...v })
    }
  }
  return { files: allSources.size, violations }
}

function report(face, result) {
  if (result.violations.length === 0) {
    console.log(`OK: 中文截断文字顶部裁切守门(${face} 面,扫描 ${result.files} 个源码文件,违规 0)`)
    return 0
  }
  const ruleLabel = {
    R1: '同元素 leading-none + 截断类',
    R2: '祖先 leading-none 被截断后代继承',
    R3: '类名字符串同时含两类',
  }
  console.error(`❌ 中文截断文字顶部裁切守门失败:${result.violations.length} 处(face=${face})`)
  for (const v of result.violations) {
    console.error(`  ${v.file}:${v.line} [${v.rule} ${ruleLabel[v.rule]}] ${v.detail}`)
  }
  console.error('')
  console.error('根因:leading-none 把 line-height 压成 1,中文字形自然行盒比它高;')
  console.error(
    '      同元素或祖先再叠加 truncate / overflow-hidden / line-clamp,溢出隐藏会直接裁掉字顶。',
  )
  console.error('修复:移除截断链路上的 leading-none,让 text-* 自带行高生效;')
  console.error('      固定高度且不含截断文本的徽章/图标可继续用 leading-none(不要传给截断后代)。')
  console.error('自检:node scripts/check-text-glyph-clip.mjs --self-test')
  return 1
}

function selfTest() {
  const cases = [
    [
      'R1 同元素 truncate+leading-none',
      'A.tsx',
      '<span className="truncate text-sm leading-none">全部功能</span>',
      ['R1'],
    ],
    [
      'R2 父 leading-none + 子 truncate',
      'A.tsx',
      '<div className="flex leading-none"><span className="min-w-0 truncate">{label}</span></div>',
      ['R2'],
    ],
    [
      'R2 多级后代 truncate',
      'A.tsx',
      '<div className="leading-none"><i /><span><span className="truncate">社区</span></span></div>',
      ['R2'],
    ],
    [
      'R3 类名常量同时含两类',
      'A.ts',
      "export const BASE = 'flex items-center leading-none truncate'",
      ['R3'],
    ],
    [
      'R2 本文件常量引用',
      'A.tsx',
      'const BASE = \'flex leading-none\'\nconst View = () => <div className={BASE}><span className="truncate">社区</span></div>',
      ['R2'],
    ],
    [
      'R2 跨文件常量引用',
      'A.tsx',
      'const View = () => <div className={MENU_BASE}><span className="truncate">全部功能</span></div>',
      ['R2'],
      new Map([['MENU_BASE', 'flex h-9 items-center leading-none']]),
    ],
    [
      '非截断 leading-none 徽章放行',
      'A.tsx',
      '<span className="inline-flex h-5 items-center rounded px-1.5 pt-px text-size-badge leading-none">VIP</span>',
      [],
    ],
    [
      '父 leading-none + 子 truncate 仍判',
      'A.tsx',
      '<div className="leading-none"><span className="truncate">标题</span></div>',
      ['R2'],
    ],
    [
      '带变体前缀的 leading-none 也判',
      'A.tsx',
      '<span className="truncate hover:leading-none">标题</span>',
      ['R1'],
    ],
    [
      '无文本截断子元素放行',
      'A.tsx',
      '<div className="leading-none"><Icon className="overflow-hidden" /></div>',
      [],
    ],
    ['注释中的类名不判', 'A.tsx', "// 'leading-none truncate' 旧注释\nconst x = 1", []],
  ]
  let failed = 0
  for (const [name, rel, source, expected, externalConstants] of cases) {
    const actual = scanTextGlyphClipSource(rel, source, { externalConstants }).map((v) => v.rule)
    const uniq = [...new Set(actual)]
    if (JSON.stringify(uniq) !== JSON.stringify(expected)) {
      failed += 1
      console.error(
        `  ❌ ${name}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(uniq)}`,
      )
    }
  }
  const exported = collectExportedClassConstants(
    'A.ts',
    "export const BASE_CLASS = 'flex leading-none truncate'\nconst PRIVATE = 'leading-none'",
  )
  if (!exported.has('BASE_CLASS') || exported.has('PRIVATE')) {
    failed += 1
    console.error('  ❌ 导出常量收集: 应只收导出且含 leading-none 的常量')
  }
  if (failed > 0) {
    console.error(`self-test FAILED: ${failed}/${cases.length + 1}`)
    return 1
  }
  console.log(`OK: self-test ${cases.length + 1} 个正反样本`)
  return 0
}

function main() {
  const argv = process.argv.slice(2)
  try {
    if (argv.includes('--self-test')) return selfTest()
    const { face, error } = faceFromArgvOf(argv, { def: 'head' })
    if (error) throw new Error(error)
    return report(face, scanFace(face))
  } catch (error) {
    console.error(
      `❌ 中文截断文字顶部裁切守门未判定:${error instanceof Error ? error.message : String(error)}`,
    )
    return 2
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main()
}
