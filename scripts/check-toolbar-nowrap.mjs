#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// AI 面板输入框底栏(模型选择栏那行)不换行不变量守门(2027-01-01 立,李总「彻底根治 杜绝再发生」)。
//
// 判据单一真相源:scripts/lib/toolbar-nowrap-guard.mjs(evaluateToolbarNowrapCss)。
// 用法:
//   node scripts/check-toolbar-nowrap.mjs            (缺省 HEAD 面,与 gate-face-declarations 的 auto 对齐;guardian 全量审计)
//   node scripts/check-toolbar-nowrap.mjs --staged   (索引面:globals.css + 离线兜底页样式快照,pre-commit / land-file / guardian --staged 用)
//   node scripts/check-toolbar-nowrap.mjs --head     (HEAD 提交面,与缺省同义,保留显式写法)
//   node scripts/check-toolbar-nowrap.mjs --worktree (磁盘工作区,仅人工复核)
//   node scripts/check-toolbar-nowrap.mjs --self-test (夹具正反成对自检)
//   node scripts/check-toolbar-nowrap.mjs --rev <tree> --root <dir> (旁路入库 object-space-land / 统一硬门造树复核;
//     --base/--only 为统一硬门实参;复核 globals.css 与已存在的离线快照,globals.css 被删时判未判定)
// 退出码:0 通过 / 1 判红(终态缺 nowrap 或模型钮不可压缩等) / 2 未判定。
// 取材面:仓库内容统一走 scripts/lib/face-reader.mjs 的 readFace(面随参数,不散写 git show)。
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readFace } from './lib/face-reader.mjs'
import {
  TOOLBAR_GUARD_FILE,
  TOOLBAR_GUARD_OFFLINE_FILES,
  checkToolbarNowrapTarget,
  evaluateToolbarNowrapFile,
  runToolbarNowrapSelfTest,
} from './lib/toolbar-nowrap-guard.mjs'

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function printViolations(violations) {
  console.error(`❌ 底栏不换行不变量守门判红(${violations.length} 项):`)
  for (const v of violations) console.error(`  ${v.file}:${v.line} [${v.rule}] ${v.detail}`)
  console.error('  修复:以最新 HEAD 的 apps/web/app/globals.css 为底,保留 .ai-input-toolbar-right /')
  console.error('        .ai-input-toolbar-actions 的 flex-wrap:nowrap 与')
  console.error('        .ai-input-toolbar-actions > *:has(.model-selector-text){flex-shrink:1};')
  console.error('        整文件写回 globals.css 前先取最新 HEAD 快照,不要把旧底稿盖回去(2027-01-01 篡位复发根因)。')
  console.error('        离线兜底页同步刷新时用线上真实样式重抓并重新生成 offline/index.html,不许留下旧换行样式。')
}

export function main(argv = process.argv.slice(2)) {
  if (argv.includes('--self-test')) {
    const st = runToolbarNowrapSelfTest()
    if (!st.ok) {
      console.error(`❌ check-toolbar-nowrap self-test FAILED ${st.failed.length}/${st.total}`)
      for (const f of st.failed) {
        console.error(`  - ${f.name}: expect=${JSON.stringify(f.expect)} got=${JSON.stringify(f.got)}`)
      }
      return 1
    }
    console.log(`✅ check-toolbar-nowrap self-test 全部通过(${st.total} 例,正反成对)`)
    return 0
  }
  const readFlag = (name) => {
    const i = argv.indexOf(name)
    if (i >= 0) return argv[i + 1] ?? null
    const eq = argv.find((a) => a.startsWith(`${name}=`))
    return eq ? eq.slice(name.length + 1) : null
  }
  const rev = readFlag('--rev')
  const rootArg = readFlag('--root')
  const root = rootArg ? resolve(rootArg) : SCRIPT_ROOT
  if (rev) {
    const got = checkToolbarNowrapTarget({
      root,
      target: rev,
      requireFile: true,
    })
    if (got.error) {
      console.error(`❌ 底栏不换行不变量守门未判定:取材失败(${rev}:${TOOLBAR_GUARD_FILE}) ${got.error}`)
      return 2
    }
    const violations = got.violations ?? []
    if (violations.length) {
      printViolations(violations)
      return 1
    }
    console.log(
      `✅ 底栏不换行不变量守门通过(flex-wrap:nowrap + 模型触发钮 flex-shrink:1 + 固定锚点 flex-shrink:0;复核 ${got.scanned} 个样式面)`,
    )
    return 0
  }
  const face = argv.includes('--worktree')
    ? 'worktree'
    : argv.includes('--staged')
      ? 'staged'
      : 'head'
  const facePaths = [TOOLBAR_GUARD_FILE, ...TOOLBAR_GUARD_OFFLINE_FILES]
  let faceMap = null
  try {
    faceMap = readFace(root, facePaths, face)
  } catch (e) {
    console.error(`❌ 底栏不换行不变量守门未判定:取材失败(${face}) ${e?.message ?? e}`)
    return 2
  }
  const text = faceMap.get(TOOLBAR_GUARD_FILE) ?? null
  if (text == null) {
    console.error(`❌ 底栏不换行不变量守门未判定:${face} 面读不到 ${TOOLBAR_GUARD_FILE}`)
    return 2
  }
  let scanned = 1
  const violations = evaluateToolbarNowrapFile(text, TOOLBAR_GUARD_FILE)
  for (const rel of TOOLBAR_GUARD_OFFLINE_FILES) {
    const body = faceMap.get(rel) ?? null
    if (body == null) continue
    scanned += 1
    violations.push(...evaluateToolbarNowrapFile(body, rel))
  }
  if (violations.length) {
    printViolations(violations)
    return 1
  }
  console.log(
    `✅ 底栏不换行不变量守门通过(flex-wrap:nowrap + 模型触发钮 flex-shrink:1 + 固定锚点 flex-shrink:0;复核 ${scanned} 个样式面)`,
  )
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) process.exit(main())
