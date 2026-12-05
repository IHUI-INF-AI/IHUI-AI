#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * check-event-closure-leak.mjs
 *
 * 守门:禁止在 setTimeout / setInterval / requestAnimationFrame /
 * queueMicrotask 等异步回调的第一个参数(箭头函数体)内访问
 * React SyntheticEvent 的属性 / 方法。
 *
 * 触发背景(2026-08-12 真实 bug):
 *   apps/web/src/components/chat/model-selector.tsx 原 onMouseLeave 写:
 *     setTimeout(() => {
 *       setPopoverAnchor((prev) => (prev?.el === e.currentTarget ? null : prev))
 *     }, 100)
 *   React 17+ SyntheticEvent 在 handler 返回后 currentTarget 置 null,
 *   setTimeout 触发时 prev?.el === null 永远 false,关闭分支永远不进 → popover 常驻显示。
 *
 * 正确做法:
 *   - 在 handler 同步阶段 const el = e.currentTarget 缓存到闭包变量
 *   - 或用 useRef 管理 DOM 元素(anchorRef.current 替代 e.currentTarget)
 *   - 异步闭包内禁止访问 event 任何属性(React 17+ 全部可能失效)
 *
 * 检测方法:
 *   用括号配对算法提取 setTimeout/setInterval/requestAnimationFrame/queueMicrotask
 *   的第一个参数(callback)文本,在该文本内搜 e.X 模式。
 *   这样可以避免误报"同一文件 40 行内"的所有 setTimeout 与所有 e.X 关联。
 *
 * 同步回调(onKeyDown / onMouseDown / onMouseEnter 等 handler 体内)访问 e.X 是合法的,
 * 因为 React SyntheticEvent 在 handler 同步执行期间 currentTarget / target 有效。
 *
 * 用法:
 *   node scripts/check-event-closure-leak.mjs --staged          # 扫 staged(默认,判索引 blob,不看工作树)
 *   node scripts/check-event-closure-leak.mjs --all             # 扫 apps/web/src
 *   node scripts/check-event-closure-leak.mjs <file1> <file2>   # 扫指定文件
 *
 * 退出码:
 *   0 = 无命中(含取材成功但确认为空的"不适用")
 *   1 = 发现反模式(阻塞)
 *   2 = 未判定(staged/all 面取不到 / 显式文件不存在或读不到 / 无源码可扫)
 */

import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gitRaw } from './lib/face-reader.mjs'

// §22d(G-239)双形态入口:此前顶层裸调 process.exit(main()),任何 import 都会当场终结宿主进程。
// 守卫只决定何时点火,不改判什么;须经 pathToFileURL():Windows 下 argv[1] 带反斜杠,手拼永不相等。
const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

// 异步回调触发器
const ASYNC_TRIGGERS = [
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'requestIdleCallback',
  'queueMicrotask',
]

// 异步闭包内禁用的 event 属性 / 方法
const FORBIDDEN_EVENT_ACCESS = [
  'e.currentTarget',
  'e.target',
  'e.preventDefault',
  'e.stopPropagation',
  'event.currentTarget',
  'event.target',
  'event.preventDefault',
  'event.stopPropagation',
]

function getStagedFiles() {
  try {
    // 2026-10-26：裸 git 派生收编进 face-reader.gitRaw(绝对 git + safe.directory + quotepath
    //   + stdio/EBUSY 兜底都在层内)。取不到面 ⇒ null(未判定),不得折成空集冒充"无文件需扫描"。
    const out = gitRaw(
      ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
      process.cwd(),
    )
    return out
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((f) => /\.(tsx?|jsx?)$/i.test(f))
  } catch {
    return null
  }
}

function getAllWebFiles() {
  try {
    const out = gitRaw(['ls-files', 'apps/web/src'], process.cwd())
    return out
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((f) => /\.(tsx?|jsx?)$/i.test(f))
  } catch {
    return null
  }
}

/**
 * 在 source 中找所有 `setTimeout( ... )` / `requestAnimationFrame( ... )` 等
 * 的调用点,并精确提取其第一个参数(回调函数)的源代码文本。
 *
 * 使用括号配对算法,处理嵌套括号 / 字符串 / 模板字符串 / 注释。
 *
 * @returns {Array<{ start: number, end: number, callback: string, line: number, trigger: string }>}
 */
function findAsyncCallbacks(source) {
  const results = []
  const triggerRegex = new RegExp(
    `\\b(${ASYNC_TRIGGERS.join('|')})\\s*\\(`,
    'g',
  )

  let m
  while ((m = triggerRegex.exec(source)) !== null) {
    const openParenIdx = triggerRegex.lastIndex - 1 // '(' 位置
    const trigger = m[1]

    // 从 ( 开始配对找匹配的 )
    let depth = 1
    let i = openParenIdx + 1
    let inString = null // '"' | "'" | '`'
    let inLineComment = false
    let inBlockComment = false
    while (i < source.length && depth > 0) {
      const c = source[i]
      const next = source[i + 1]

      if (inLineComment) {
        if (c === '\n') inLineComment = false
        i++
        continue
      }
      if (inBlockComment) {
        if (c === '*' && next === '/') {
          inBlockComment = false
          i += 2
          continue
        }
        i++
        continue
      }
      if (inString) {
        if (c === '\\') {
          i += 2
          continue
        }
        if (c === inString) {
          inString = null
        }
        i++
        continue
      }

      if (c === '/' && next === '/') {
        inLineComment = true
        i += 2
        continue
      }
      if (c === '/' && next === '*') {
        inBlockComment = true
        i += 2
        continue
      }
      if (c === '"' || c === "'" || c === '`') {
        inString = c
        i++
        continue
      }
      if (c === '(') depth++
      else if (c === ')') {
        depth--
        if (depth === 0) break
      }
      i++
    }

    if (depth !== 0) continue // 不平衡,跳过

    // 第一个参数是 openParenIdx+1 .. 第一个顶层逗号(深度=1 时)
    // 简化:从 ( 后到第一个顶层逗号或 ( 之前的位置
    let argEnd = openParenIdx + 1
    let argDepth = 0
    let argInString = null
    let argInLineComment = false
    let argInBlockComment = false
    while (argEnd < i) {
      const c = source[argEnd]
      const next = source[argEnd + 1]
      if (argInLineComment) {
        if (c === '\n') argInLineComment = false
        argEnd++
        continue
      }
      if (argInBlockComment) {
        if (c === '*' && next === '/') {
          argInBlockComment = false
          argEnd += 2
          continue
        }
        argEnd++
        continue
      }
      if (argInString) {
        if (c === '\\') {
          argEnd += 2
          continue
        }
        if (c === argInString) argInString = null
        argEnd++
        continue
      }
      if (c === '/' && next === '/') {
        argInLineComment = true
        argEnd += 2
        continue
      }
      if (c === '/' && next === '*') {
        argInBlockComment = true
        argEnd += 2
        continue
      }
      if (c === '"' || c === "'" || c === '`') {
        argInString = c
        argEnd++
        continue
      }
      if (c === '(' || c === '[' || c === '{') argDepth++
      else if (c === ')' || c === ']' || c === '}') argDepth--
      else if (c === ',' && argDepth === 0) break
      argEnd++
    }

    const callbackText = source.slice(openParenIdx + 1, argEnd).trim()
    if (!callbackText) continue

    // 计算 callback 起始行号
    const beforeCallback = source.slice(0, openParenIdx + 1)
    const callbackStartLine = beforeCallback.split('\n').length

    results.push({
      start: openParenIdx + 1,
      end: argEnd,
      callback: callbackText,
      line: callbackStartLine,
      trigger,
    })
  }
  return results
}

/**
 * 在 callback 文本中找 e.X / event.X 访问,排除注释
 */
function findForbiddenAccessInCallback(callbackText) {
  const hits = []
  const lines = callbackText.split('\n')
  for (let i = 0; i < lines.length; i++) {
    // 去掉行内注释
    const stripped = lines[i]
      .replace(/\/\/.*$/, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
    for (const forbidden of FORBIDDEN_EVENT_ACCESS) {
      // 单词边界,避免误中变量名
      const re = new RegExp(`\\b${forbidden.replace('.', '\\.')}\\b`)
      if (re.test(stripped)) {
        hits.push({
          access: forbidden,
          lineOffset: i,
          code: lines[i].trim(),
        })
        break // 一行只报一次
      }
    }
  }
  return hits
}

function findViolations(source, filePath) {
  const violations = []
  const callbacks = findAsyncCallbacks(source)
  for (const cb of callbacks) {
    const hits = findForbiddenAccessInCallback(cb.callback)
    for (const hit of hits) {
      violations.push({
        file: filePath,
        line: cb.line + hit.lineOffset,
        trigger: cb.trigger,
        access: hit.access,
        code: hit.code,
      })
    }
  }
  return violations
}

function main() {
  const args = process.argv.slice(2)
  const mode = args.length === 0 || args[0] === '--staged'
    ? 'staged'
    : args[0] === '--all'
      ? 'all'
      : 'files'
  let files = []
  if (mode === 'staged') {
    files = getStagedFiles()
  } else if (mode === 'all') {
    files = getAllWebFiles()
  } else {
    files = args.filter((f) => /\.(tsx?|jsx?)$/i.test(f))
  }

  if (files === null) {
    console.error(`❌ event-closure-leak: ${mode} 面取不到(git 命令失败)⇒ 未判定(exit 2)`)
    return 2
  }

  if (files.length === 0) {
    if (mode === 'files') {
      console.error('❌ event-closure-leak: 显式参数中没有可扫描的 .ts/.tsx/.js/.jsx 文件 ⇒ 未判定(exit 2)')
      return 2
    }
    console.log(`✅ event-closure-leak: 不适用(${mode} 面确认为空,无文件需扫描)`)
    return 0
  }

  const stagedFace = mode === 'staged'
  const missing = []
  if (!stagedFace) {
    for (const rel of files) {
      if (!existsSync(resolve(process.cwd(), rel))) missing.push(rel)
    }
    if (missing.length > 0) {
      console.error(`❌ event-closure-leak: ${missing.length} 个待扫文件不存在 ⇒ 未判定(exit 2)`)
      for (const rel of missing) console.error(`  ${rel}`)
      return 2
    }
  }

  console.log(
    stagedFace
      ? `🔍 event-closure-leak: 扫描 ${files.length} 个 staged 索引 blob(工作树有无不影响取材)...`
      : `🔍 event-closure-leak: 扫描 ${files.length} 个文件...`,
  )
  const allViolations = []
  for (const rel of files) {
    let src
    if (stagedFace) {
      // §0.4 取材面纪律:--staged 判索引 blob,不回落工作树。
      // 索引里有、工作树已删(AD 半状态)的文件仍按索引内容判,不得折成"未判定"。
      try {
        src = gitRaw(['show', `:${rel}`], process.cwd())
      } catch (e) {
        console.error(`❌ event-closure-leak: ${rel} 索引 blob 取不到(${e?.message ?? e})⇒ 未判定(exit 2)`)
        return 2
      }
    } else {
      const abs = resolve(process.cwd(), rel)
      try {
        src = readFileSync(abs, 'utf8')
      } catch (e) {
        console.error(`❌ event-closure-leak: ${rel} 读不到(${e?.message ?? e})⇒ 未判定(exit 2)`)
        return 2
      }
    }
    const violations = findViolations(src, rel)
    allViolations.push(...violations)
  }

  if (allViolations.length === 0) {
    console.log(`✅ event-closure-leak: ${files.length} 文件 0 命中`)
    return 0
  }

  console.error(`\n❌ event-closure-leak: 发现 ${allViolations.length} 处反模式\n`)
  for (const v of allViolations) {
    console.error(`  ${v.file}:${v.line}`)
    console.error(`    触发器: ${v.trigger}() 闭包内访问 ${v.access}`)
    console.error(`    代码: ${v.code}`)
    console.error('')
  }
  console.error('💡 修复方案:')
  console.error('   1. 在 handler 同步阶段 const el = e.currentTarget 缓存')
  console.error('   2. 或用 useRef 管理 DOM 元素(anchorRef.current 替代 e.currentTarget)')
  console.error('   3. 异步闭包内禁止访问 event 任何属性(React 17+ 全部可能失效)')
  console.error('   4. 参考 apps/web/src/components/chat/model-selector.tsx MemberDiscountSection')
  return 1
}

if (isDirectRun) {
  process.exit(main())
}

// §22c/§22d(G-239):导出判据单元,镜像测试可走「调生产入口」通道,不必再抄一份材料。
// 导入本模块(经 isDirectRun 守卫)不触发 CLI、不 process.exit。
export const __test__ = {
  ASYNC_TRIGGERS,
  FORBIDDEN_EVENT_ACCESS,
  findAsyncCallbacks,
  findForbiddenAccessInCallback,
  findViolations,
  main,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
