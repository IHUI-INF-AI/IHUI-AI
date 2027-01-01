#!/usr/bin/env node
// 中文截断文字顶部裁切守门(2026-12-31,门 364 / push 364p):与回归测试、入库旁路与推送中继共用 scripts/lib/text-glyph-clip-scan.mjs 判据。
//
// 为什么要有这道门:leading-none 把 line-height 压到 1,中文字形的自然行盒比它高;一旦同元素或
// 祖先同时有 truncate / overflow-hidden / line-clamp,隐藏溢出就会真实裁掉文字顶部。只修一个
// 组件必然回潮,所以把「leading-none 不得参与任何截断文字链路」做成提交链、guardian 全量、push 门、
// Web 构建与 land-file / object-space-land / 推送中继接收端全部无跳过变量的硬门。
//
// 用法:
//   node scripts/check-text-glyph-clip.mjs              # 判 HEAD 面(默认,guardian 全量 / push 364p / 手工)
//   node scripts/check-text-glyph-clip.mjs --staged     # 判索引面(pre-commit / land-file)
//   node scripts/check-text-glyph-clip.mjs --worktree   # 判工作区(web-prebuild 构建硬门 / 手工)
//   node scripts/check-text-glyph-clip.mjs --rev <tree|commit> --base <rev> [--only <paths;...>] [--root <dir>]
//                                                       # 判区间新增(推送中继接收端 / object-space-land)
//   node scripts/check-text-glyph-clip.mjs --self-test  # 固定正反样本
// 退出码:0 通过 / 1 发现违规 / 2 未判定或脚本异常
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { gitBinary, readFaceMap } from './lib/face-reader.mjs'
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
    stdio: ['ignore', 'pipe', 'pipe'],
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

const EMPTY_TREE_SHA = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

function normalizeRel(rel) {
  return String(rel ?? '')
    .trim()
    .replace(/\\/g, '/')
}

function isScopedSourcePath(rel) {
  const f = normalizeRel(rel)
  if (!f || !SOURCE_EXT_RE.test(f) || EXCLUDED_PATH_RE.test(f)) return false
  return SCAN_ROOTS.some((root) => f === root || f.startsWith(`${root}/`))
}

function gitCapture(root, args, env, options = {}) {
  const res = spawnSync(gitBinary(), args, {
    cwd: root,
    env: env ?? process.env,
    input: options.input,
    encoding: options.buffer ? null : 'utf8',
    windowsHide: true,
    timeout: options.timeout ?? 120000,
    maxBuffer: options.maxBuffer ?? 256 << 20,
    stdio: [options.input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
  })
  if (res.error) throw res.error
  return res
}

function grepTargetFiles(root, target, literals, env) {
  const args = ['grep', '-l', '-z', '-F']
  for (const literal of literals) args.push('-e', literal)
  args.push(target, '--', ...SCAN_ROOTS)
  const res = gitCapture(root, args, env, { maxBuffer: 128 << 20 })
  if (res.status === 1 && !res.stdout) return []
  if (res.status !== 0) {
    throw new Error(
      `git grep ${target} 失败(status=${res.status}): ${String(res.stderr ?? '')
        .trim()
        .slice(0, 400)}`,
    )
  }
  return [
    ...new Set(
      String(res.stdout ?? '')
        .split('\u0000')
        .map((entry) => {
          const s = entry.trim()
          const colon = s.indexOf(':')
          return colon >= 0 ? s.slice(colon + 1) : s
        })
        .filter((s) => isScopedSourcePath(s)),
    ),
  ]
}

function readTargetSources(root, target, files, env) {
  const out = new Map()
  if (files.length === 0) return out
  const input = Buffer.from(files.map((rel) => `${target}:${rel}`).join('\n') + '\n', 'utf8')
  const res = gitCapture(root, ['cat-file', '--batch'], env, {
    input,
    buffer: true,
    maxBuffer: 256 << 20,
  })
  if (res.status !== 0) {
    throw new Error(
      `git cat-file --batch 失败(status=${res.status}): ${String(res.stderr ?? '')
        .trim()
        .slice(0, 400)}`,
    )
  }
  const buf = Buffer.isBuffer(res.stdout) ? res.stdout : Buffer.from(res.stdout ?? '')
  let pos = 0
  for (const rel of files) {
    const nl = buf.indexOf(0x0a, pos)
    if (nl < 0) throw new Error(`git cat-file 输出不完整,取不到 ${target}:${rel}`)
    const header = buf.subarray(pos, nl).toString('utf8')
    const match = header.match(/^[0-9a-f]+ blob (\d+)$/)
    if (!match) throw new Error(`git cat-file 取不到 ${target}:${rel}(${header.slice(0, 120)})`)
    const size = Number(match[1])
    const start = nl + 1
    const end = start + size
    if (end > buf.length) throw new Error(`git cat-file 内容被截断 ${target}:${rel}`)
    out.set(rel, buf.subarray(start, end).toString('utf8'))
    pos = end + 1
  }
  return out
}

/**
 * 区间审计(供推送中继 pre-receive 与旁路入库器 object-space-land 直接 import):
 * 审 base..target 之间命中产品源码射程的改动,复用同一判据全量扫 target 面的
 * leading-none 文件及其跨文件常量消费方,因此「改公共类名常量把未改动消费方带红」也能拦住。
 * 返回 { ok, violations, scanned, error };git 取不到时 error 非空 ⇒ 调用方按未判定拦截。
 */
export function checkTextGlyphClipRange({
  root = ROOT,
  base,
  target,
  only = null,
  env = process.env,
} = {}) {
  const violations = []
  if (!base || !target) {
    return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  }
  try {
    const onlyList = Array.isArray(only)
      ? only.map(normalizeRel).filter(Boolean)
      : typeof only === 'string' && only.trim()
        ? only.split(/[;\n]/).map(normalizeRel).filter(Boolean)
        : null
    let candidates
    if (onlyList) {
      candidates = onlyList
    } else {
      const res = gitCapture(
        root,
        [
          'diff',
          '--name-only',
          '--diff-filter=ACMR',
          '--no-renames',
          base,
          target,
          '--',
          ...SCAN_ROOTS,
        ],
        env,
      )
      if (res.status !== 0) {
        throw new Error(
          `git diff ${base}..${target} 失败(status=${res.status}): ${String(res.stderr ?? '')
            .trim()
            .slice(0, 400)}`,
        )
      }
      candidates = String(res.stdout ?? '')
        .split(/\r?\n/)
        .map(normalizeRel)
        .filter(Boolean)
    }
    const scopedChanged = [...new Set(candidates.filter(isScopedSourcePath))]
    if (scopedChanged.length === 0) return { ok: true, violations, scanned: 0, error: null }
    const primaryFiles = grepTargetFiles(root, target, ['leading-none'], env)
    if (primaryFiles.length === 0) return { ok: true, violations, scanned: 0, error: null }
    const primarySources = readTargetSources(root, target, primaryFiles, env)
    const externalConstants = new Map()
    for (const [rel, source] of primarySources) {
      for (const [name, text] of collectExportedClassConstants(rel, source)) {
        externalConstants.set(name, text)
      }
    }
    const consumerFiles =
      externalConstants.size > 0
        ? grepTargetFiles(root, target, [...externalConstants.keys()], env).filter(
            (file) => !primarySources.has(file),
          )
        : []
    const consumerSources = consumerFiles.length
      ? readTargetSources(root, target, consumerFiles, env)
      : new Map()
    const allSources = new Map([...primarySources, ...consumerSources])
    for (const [rel, source] of allSources) {
      for (const v of scanTextGlyphClipSource(rel, source, { externalConstants })) {
        violations.push({ file: rel, ...v })
      }
    }
    return { ok: violations.length === 0, violations, scanned: allSources.size, error: null }
  } catch (error) {
    return {
      ok: false,
      violations,
      scanned: 0,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

function argValueOf(argv, name) {
  const eq = argv.find((arg) => arg.startsWith(`${name}=`))
  if (eq) return eq.slice(name.length + 1)
  const idx = argv.indexOf(name)
  return idx >= 0 ? (argv[idx + 1] ?? null) : null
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
    const rev = argValueOf(argv, '--rev')
    if (rev) {
      const rootArg = argValueOf(argv, '--root')
      const root = rootArg ? path.resolve(rootArg) : ROOT
      const base = argValueOf(argv, '--base') || EMPTY_TREE_SHA
      const only = argValueOf(argv, '--only')
      const result = checkTextGlyphClipRange({ root, base, target: rev, only, env: process.env })
      if (result.error) {
        console.error(`❌ 中文截断文字顶部裁切守门未判定:${result.error}`)
        return 2
      }
      return report('range', { files: result.scanned, violations: result.violations })
    }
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
