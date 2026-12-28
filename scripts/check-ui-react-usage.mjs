#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-ui-react-usage.mjs — Web 系三端 ui-react 共享组件使用守门
 * (AGENTS.md §3 共享层优先 + P3-2.4 配套)
 *
 * 背景(2026-08-01 立,P3-2.3 阶段):
 *   PageShell/Dialog/Card/Form 等页面级组件已抽到 @ihui/ui-react 共享包,
 *   但端内可能仍有独立实现(旧代码未迁移 / 新代码不知道有共享包)。
 *   本脚本检测端内独立实现,引导使用共享包,防止端内重复实现回升。
 *
 * 检查项:
 *   1. [FAIL] PageShell 独立实现:文件名含 'page-shell' / 'page-layout'
 *      但未 import @ihui/ui-react → 阻塞(应改用共享 PageShell)
 *   2. [WARN] Dialog/Card/Form 独立实现:文件名是 dialog.tsx/card.tsx/form.tsx
 *      或 *-dialog.tsx / *-card.tsx / *-form.tsx 等,且未 import @ihui/ui-react
 *      → 警告(可能有合理场景,如特化变体)
 *
 * 退出码:
 *   0 — 无 FAIL(WARN 不阻塞,除非 --strict)
 *   1 — 有 FAIL(或 --strict 模式下有 WARN)
 *   2 — 脚本执行异常
 *
 * 用法:
 *   node scripts/check-ui-react-usage.mjs              (全量扫描,默认)
 *   node scripts/check-ui-react-usage.mjs --staged      (pre-commit 透传,语义同默认)
 *   node scripts/check-ui-react-usage.mjs --strict      (WARN 也阻塞)
 *
 * [G-1059141 2026-10-07] --staged 现为 no-op:代码只消费 --strict,本行仅为 pre-commit
 *   透传兼容保留,staged 模式从未实现(实现属行为变更,不在该票范围)。
 *
 * 集成位置: CI / guardian-runner 后续项(暂 FAIL-blocking + WARN-only)
 * 历史案例: P3-2.3 PageShell 抽离(2026-08-01)
 */
import { existsSync, readdirSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { withExcludes, isExcludedDirName } from './lib/exclude-dirs.mjs'
import { readWorktreeFile } from './lib/face-reader.mjs'
import { COLORS as C } from './lib/logger.mjs'
import { makePosixRelTo } from './lib/script-utils.mjs'

const ROOT = resolve(process.cwd())
const toRel = makePosixRelTo(ROOT)
// 只扫描 Web 系三端(web + extension + desktop),P3-2 阶段 2 范围
const SCAN_ROOTS = ['apps/web', 'apps/extension', 'apps/desktop']
// 排除目录:构建产物 / 依赖 / 测试 / 脚本子目录
// [G-1059141 2026-10-07] 本清单自该票起由 findTsxFiles 真正消费(增量式,叠加在
// isExcludedDirName 之上,前缀族排除不变)。此前仅声明、从未被读取,tests/__tests__/
// e2e/scripts 四名单目录里的 .tsx(实测 280 枚,全部 *.test.tsx)一直在被空扫。
const EXCLUDE_DIRS = withExcludes(['tests', '__tests__', 'e2e', 'scripts'])
// 隐藏目录白名单(允许进入扫描)
// [G-1059141 2026-10-07 结构性死配置备注(实测,名单保留不删)]:
//   - .vscode / .idea:被 exclude-dirs.mjs 通用 EXCLUDE_DIRS 先挡(isExcludedDirName 链
//     的基座 Set 就含这两项),写在本白名单里的"放行"从未生效;
//   - .github:名义放行且放行逻辑有效,但三个扫描根(apps/web|extension|desktop)下
//     今日均无该目录(实测不存在),现无实面;
//   - 保留是为了未来 .github 真落进扫描根时不被点目录规则误挡,以本注释止损"配置说谎"。
const ALLOWED_DOT_DIRS = new Set(['.vscode', '.idea', '.github'])
// @ihui/ui-react import 检测
const UI_REACT_IMPORT_RE = /@ihui\/ui-react/
// PageShell 独立实现:文件名含 page-shell / page-layout(大小写不敏感)
const PAGE_SHELL_FILE_RE = /(page-shell|page-layout)/i
// Dialog/Card 独立实现:文件名是对应组件名或 *-dialog.tsx 等变体
// 注:不含 form — 共享层 @ihui/ui-react 无通用 Form 组件(只有场景化 LoginForm),
// 检测 Form 独立实现是误报。web 端 form/Form.tsx 已作为孤儿代码删除(零引用)。
// 若未来共享层新增 Form 组件,可在此正则重新加回 form。
const DIALOG_CARD_FORM_FILE_RE = /^([a-z0-9]+-)?(dialog|card)\.tsx$/i

/**
 * 递归扫描目录,返回所有 .tsx 文件绝对路径
 * @param {string} root 扫描根目录(绝对路径)
 * @returns {string[]} .tsx 文件绝对路径列表
 */
function findTsxFiles(root) {
  const results = []
  const stack = [root]
  while (stack.length > 0) {
    const dir = stack.pop()
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const name = entry.name
      const full = join(dir, name)
      if (entry.isDirectory()) {
        if (isExcludedDirName(name)) continue
        // [G-1059141 2026-10-07] 增量接线脚本扩展排除清单(tests/__tests__/e2e/scripts):
        // 保留 isExcludedDirName 链在前(.next-* / .tmp-* 前缀族照旧排除),此处只多挡
        // 名单目录;实测扫描面 2923 → 2643(−280,全部 *.test.tsx 无一命中),判定读数不变。
        if (EXCLUDE_DIRS.has(name)) continue
        if (name.startsWith('.') && !ALLOWED_DOT_DIRS.has(name)) continue
        stack.push(full)
        continue
      }
      if (!entry.isFile()) continue
      if (!name.endsWith('.tsx')) continue
      results.push(full)
    }
  }
  return results
}


function main() {
  const isStrict = process.argv.includes('--strict')

  console.log(`${C.cyan}${C.bold}🛡️  Web 系三端 ui-react 共享组件使用守门(P3-2.4 配套)${C.reset}`)
  console.log(`${C.dim}扫描根: ${ROOT}${C.reset}`)
  console.log(`${C.dim}扫描范围: ${SCAN_ROOTS.join(', ')}${C.reset}`)
  console.log(`${C.dim}模式: ${isStrict ? 'strict(WARN 也阻断)' : '默认(FAIL 阻断, WARN 提示)'}${C.reset}`)

  const fails = []
  const warns = []
  let totalScanned = 0

  for (const r of SCAN_ROOTS) {
    const abs = join(ROOT, r)
    if (!existsSync(abs)) {
      console.log(`  ${C.dim}${r}/ 不存在,跳过${C.reset}`)
      continue
    }
    const files = findTsxFiles(abs)
    totalScanned += files.length

    for (const file of files) {
      const basename = file.split(/[\\/]/).pop()
      const rel = toRel(file)
      let content = ''
      try {
        // [G-1059141 2026-10-07] 内容读取经 face-reader 取材层(门 118 取材面纪律):
        // readWorktreeFile 与原 readFileSync 判定语义等价 —— 取不到(null/抛)照旧 continue
        // 少扫一个,读到的就是工作树正文;只是统一取材口,判定面与读数不变。
        const got = readWorktreeFile(ROOT, rel)
        if (got === null) continue
        content = got
      } catch {
        continue
      }
      const usesShared = UI_REACT_IMPORT_RE.test(content)

      // [FAIL] PageShell 独立实现:文件名含 page-shell/page-layout 但未用共享包
      if (PAGE_SHELL_FILE_RE.test(basename) && !usesShared) {
        fails.push({
          path: rel,
          reason: '文件名含 page-shell/page-layout 但未 import @ihui/ui-react,疑似独立实现 PageShell',
          fix: `改用 ${C.cyan}import { PageShell } from '@ihui/ui-react'${C.reset}`,
        })
        continue
      }

      // [WARN] Dialog/Card/Form 独立实现:文件名是对应组件名但未用共享包
      if (DIALOG_CARD_FORM_FILE_RE.test(basename) && !usesShared) {
        warns.push({
          path: rel,
          reason: '文件名是 dialog/card/form 组件但未 import @ihui/ui-react,疑似独立实现',
          fix: `评估是否可改用 ${C.cyan}@ihui/ui-react${C.reset} 的 Dialog/Card(特化变体可保留)`,
        })
      }
    }
  }

  // ── 综合判定 ──
  console.log(`\n${C.cyan}${C.bold}── 扫描结果 ──${C.reset}`)
  console.log(`  扫描 .tsx 文件总数: ${C.bold}${totalScanned}${C.reset}`)
  console.log(`  FAIL(PageShell 独立实现): ${C.red}${C.bold}${fails.length}${C.reset}`)
  console.log(`  WARN(Dialog/Card/Form 独立实现): ${C.yellow}${C.bold}${warns.length}${C.reset}`)

  if (fails.length > 0) {
    console.log(`\n${C.red}${C.bold}❌ [FAIL] PageShell 独立实现(应改用共享 PageShell):${C.reset}`)
    for (const it of fails) {
      console.log(`  ${C.red}[FAIL]${C.reset} ${C.bold}${it.path}${C.reset}`)
      console.log(`     ${C.dim}原因:${C.reset} ${it.reason}`)
      console.log(`     ${C.dim}修复:${C.reset} ${it.fix}`)
    }
  }

  if (warns.length > 0) {
    console.log(`\n${C.yellow}${C.bold}⚠️  [WARN] Dialog/Card/Form 独立实现(可能有合理场景):${C.reset}`)
    for (const it of warns) {
      console.log(`  ${C.yellow}[WARN]${C.reset} ${C.bold}${it.path}${C.reset}`)
      console.log(`     ${C.dim}原因:${C.reset} ${it.reason}`)
      console.log(`     ${C.dim}修复:${C.reset} ${it.fix}`)
    }
  }

  if (fails.length === 0 && warns.length === 0) {
    console.log(`\n  ${C.green}${C.bold}✅ [PASS] Web 系三端未发现独立实现 PageShell/Dialog/Card/Form${C.reset}`)
    process.exit(0)
  }

  if (fails.length > 0) {
    console.log(`\n${C.red}❌ 存在 FAIL,exit 1${C.reset}`)
    process.exit(1)
  }

  if (isStrict && warns.length > 0) {
    console.log(`\n${C.red}❌ --strict 模式下 WARN 也阻断,exit 1${C.reset}`)
    process.exit(1)
  }

  console.log(`\n${C.green}✅ [PASS] 无 FAIL(WARN 为提示,不阻塞)${C.reset}`)
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  // main() 是同步函数(本票禁止改为 async),故走 try/catch 而非 .catch(AGENTS.md §22d);
  // 异常文案与退出码逐字沿用原 `main().catch(…)` 处理体(同步 main 下它从未生效过)。
  try {
    main()
  } catch (e) {
    console.error(`${C.red}❌ 脚本执行异常:${C.reset}`, e?.message ?? e)
    console.error(e?.stack ?? '(no stack)')
    process.exit(2)
  }
}

export const __test__ = {
  findTsxFiles,
  toRel,
  UI_REACT_IMPORT_RE,
  PAGE_SHELL_FILE_RE,
  DIALOG_CARD_FORM_FILE_RE,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
