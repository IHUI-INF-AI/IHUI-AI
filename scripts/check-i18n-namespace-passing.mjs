#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-i18n-namespace-passing.mjs — 防止 useTranslations('xxx') 限定命名空间后把 t 传给共享登录组件
 *
 * 背景(2026-07-27 立):
 *   apps/web/src/components/login/LoginFormContent.tsx 曾用 useTranslations('auth') 限定命名空间,
 *   把 t 传给共享 @ihui/ui-react.LoginForm,但共享 LoginForm 内部调用 t('auth.emailLogin') 长 key 路径,
 *   实际查找 auth.auth.emailLogin 找不到,导致弹窗内全部显示 key 名。
 *   已修复(改用 useTranslations() 无命名空间),但为防止未来复制粘贴复发,新增本守门。
 *
 * 检测规则(3 条全部命中才报错):
 *   1. 文件中有 useTranslations('xxx') 调用(带参数 = 限定命名空间)
 *   2. 文件中有 from '@ihui/ui-react' import,且导入了共享登录组件
 *   3. 文件中有 JSX 属性 t={t} 传给了上述共享组件(varName 匹配 useTranslations 的绑定变量)
 *
 * 共享登录组件清单(8 个,来自 packages/ui-react/src/components/login-form/index.ts):
 *   LoginForm / EmailCodeLoginForm / PhoneCodeLoginForm / PasswordLoginForm /
 *   AgreementCheckbox / AgreementNoticeDialog / ThirdPartyLoginButtons / QrTab
 *
 * 用法:
 *   node scripts/check-i18n-namespace-passing.mjs [--staged] [--help] [path]
 *
 *   --staged  仅检查 staged 的 .tsx 文件(pre-commit 模式)
 *   --help    打印帮助
 *   path      可选,指定文件或目录扫描(默认 apps/web/src/ 与 apps/web/app/;用于测试临时样本)
 *
 * 退出码:
 *   0  无 bug
 *   1  发现 bug(blocking,guardian-runner 阻塞 commit)
 *   2  取材面取不到(未判定)
 *
 * 已知限制:
 *   - JSX 检测用正则,不能解析 `{cond ? <A /> : <B />}` 表达式内的 `<` `>` 符号;
 *     若共享组件的 t prop 出现在含嵌套 JSX 的表达式之后,可能漏报(实际登录组件 props 不含嵌套 JSX,影响可忽略)。
 *   - 仅检测字面量命名空间 useTranslations('xxx'),不检测动态命名空间 useTranslations(varName)。
 *
 * 守门集成:guardian-runner.mjs id=2g-web(blocking 模式)
 *
 * 取材面(2026-11-08 修):--staged 档正文读**索引 blob**(与 staged 清单同面),不读工作树。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import { catBatch, gitRaw } from './lib/face-reader.mjs'
import { COLORS as C } from './lib/logger.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
// 2026-12-22 补:页面路由在 apps/web/app/ 下，只扫 apps/web/src 会漏掉 /sso/auth 这类 PageClient。
const WEB_ROOTS = [path.join(ROOT, 'apps/web/src'), path.join(ROOT, 'apps/web/app')]

// 共享登录组件清单(packages/ui-react/src/components/login-form/index.ts)
const SHARED_LOGIN_COMPONENTS = new Set([
  'LoginForm',
  'EmailCodeLoginForm',
  'PhoneCodeLoginForm',
  'PasswordLoginForm',
  'AgreementCheckbox',
  'AgreementNoticeDialog',
  'ThirdPartyLoginButtons',
  'QrTab',
])

// 匹配 const/let/var <varName> = useTranslations('<ns>')
// 仅匹配带参数形式(限定命名空间);无参数形式 useTranslations() 是正确用法,不匹配
const NS_HOOK_RE = /(?:const|let|var)\s+(\w+)\s*=\s*useTranslations\(\s*['"]([^'"]+)['"]\s*\)/g

// 匹配 import { A, B as C, ... } from '@ihui/ui-react'(单行)
const UI_REACT_IMPORT_RE = /import\s+\{([^}]+)\}\s+from\s+['"]@ihui\/ui-react['"]/

function collectTsxFiles(dir, result = []) {
  if (!existsSync(dir)) return result
  for (const entry of readdirSync(dir)) {
    if (isExcludedDirName(entry)) continue
    const full = path.join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      collectTsxFiles(full, result)
    } else if (entry.endsWith('.tsx')) {
      result.push(full)
    }
  }
  return result
}

function getStagedFiles() {
  try {
    // 枚举走取材层:绝对 git / 显式 stdio(§12g,EBUSY 病窗)/ windowsHide / quotepath 由 gitRaw 统一提供。
    const out = gitRaw(['diff', '--cached', '--name-only', '--diff-filter=ACMR'], ROOT)
    return out.split('\n').filter(Boolean)
  } catch {
    return []
  }
}

/**
 * 解析 import { A, B as C } from '@ihui/ui-react'
 * 返回导入到本地的组件名集合(处理 type 前缀与 as 别名)
 */
function parseUiReactImports(src) {
  const m = UI_REACT_IMPORT_RE.exec(src)
  if (!m) return new Set()
  const names = new Set()
  for (const raw of m[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    const cleaned = raw.replace(/^type\s+/, '')
    const asMatch = cleaned.match(/^(\w+)\s+as\s+(\w+)$/)
    if (asMatch) {
      names.add(asMatch[2])
    } else if (/^\w+$/.test(cleaned)) {
      names.add(cleaned)
    }
  }
  return names
}

/**
 * 提取所有 useTranslations('xxx') 的 (varName, namespace) 对
 */
function extractNamespaceHooks(src) {
  const pairs = []
  NS_HOOK_RE.lastIndex = 0
  let m
  while ((m = NS_HOOK_RE.exec(src)) !== null) {
    pairs.push({ varName: m[1], ns: m[2] })
  }
  return pairs
}

/**
 * 检测 <ComponentName ... t={varName} ...> JSX 模式
 * 用 [^<>] 限定在单个 JSX 开标签内(不跨子元素 / 不跨闭合 >)
 * 支持多行属性(换行属 [^<>] 字符类,默认匹配)
 */
function findTPropUsage(src, compName, varName) {
  const escapedVar = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`<${compName}\\b[^<>]*?\\bt\\s*=\\s*\\{\\s*${escapedVar}\\s*\\}`)
  return re.test(src)
}

function scanContent(src) {
  const hooks = extractNamespaceHooks(src)
  if (hooks.length === 0) return []
  const imports = parseUiReactImports(src)
  if (imports.size === 0) return []
  const sharedUsed = [...imports].filter((n) => SHARED_LOGIN_COMPONENTS.has(n))
  if (sharedUsed.length === 0) return []

  const bugs = []
  for (const { varName, ns } of hooks) {
    for (const compName of sharedUsed) {
      if (findTPropUsage(src, compName, varName)) {
        bugs.push({ varName, ns, compName })
      }
    }
  }
  return bugs
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help')) {
    console.log('用法: node scripts/check-i18n-namespace-passing.mjs [--staged] [--help]')
    console.log('')
    console.log(
      "检测 useTranslations('xxx') 限定命名空间 + 把 t 传给 @ihui/ui-react 共享登录组件的 bug",
    )
    console.log('共享组件清单:' + [...SHARED_LOGIN_COMPONENTS].join(' / '))
    console.log('退出码:0 无 bug / 1 发现 bug(blocking,阻塞 commit) / 2 取材面取不到')
    process.exit(0)
  }

  const isStaged = args.includes('--staged')
  // 可选位置参数:指定文件或目录扫描(测试用,默认 apps/web/src/)
  const positional = args.find((a) => !a.startsWith('-'))
  let files
  if (isStaged) {
    const staged = getStagedFiles()
    files = staged
      .filter(
        (f) =>
          (f.startsWith('apps/web/src/') || f.startsWith('apps/web/app/')) && f.endsWith('.tsx'),
      )
      .map((f) => path.join(ROOT, f))
    // 不按工作树存在性过滤:staged 档的真相在索引 blob
  } else if (positional) {
    const target = path.resolve(positional)
    if (!existsSync(target)) {
      console.log(`${C.dim}ℹ️  check-i18n-namespace: 路径不存在 ${positional},跳过${C.reset}`)
      process.exit(0)
    }
    if (statSync(target).isDirectory()) {
      files = collectTsxFiles(target)
    } else if (target.endsWith('.tsx')) {
      files = [target]
    } else {
      files = []
    }
  } else {
    files = WEB_ROOTS.flatMap((root) => collectTsxFiles(root))
  }

  if (files.length === 0) {
    console.log(`${C.dim}ℹ️  check-i18n-namespace: 无目标文件,跳过${C.reset}`)
    process.exit(0)
  }

  // 清单与内容同面:--staged 读索引 blob,不读工作树。
  let stagedTexts = null
  if (isStaged) {
    const rels = files.map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
    try {
      stagedTexts = catBatch(ROOT, rels.map((r) => `:${r}`))
    } catch (e) {
      console.error(`${C.red}⚠️  索引 blob 取不到,无法判定:${C.reset}${e?.message ?? e}`)
      process.exit(2)
    }
  }

  const violations = []
  for (const f of files) {
    let src
    if (isStaged) {
      const rel = path.relative(ROOT, f).replace(/\\/g, '/')
      src = stagedTexts.get(`:${rel}`)
      if (src === null || src === undefined) {
        console.error(`${C.red}⚠️  索引里取不到 ${rel},无法判定${C.reset}`)
        process.exit(2)
      }
    } else {
      try {
        src = readFileSync(f, 'utf8')
      } catch {
        continue
      }
    }
    const bugs = scanContent(src)
    if (bugs.length > 0) {
      violations.push({ file: path.relative(ROOT, f), bugs })
    }
  }

  if (violations.length === 0) {
    console.log(
      `${C.green}✅${C.reset} check-i18n-namespace: ${files.length} 个文件无命名空间传递 bug`,
    )
    process.exit(0)
  }

  const totalBugs = violations.reduce((s, v) => s + v.bugs.length, 0)
  console.log(
    `${C.yellow}⚠️  check-i18n-namespace: 发现 ${C.bold}${totalBugs}${C.reset}${C.yellow} 处命名空间传递 bug(共 ${violations.length} 个文件)${C.reset}`,
  )
  console.log(
    `   ${C.dim}useTranslations('xxx') 限定命名空间后,t('auth.emailLogin') 会查找 xxx.auth.emailLogin 失败${C.reset}`,
  )
  console.log('')
  for (const v of violations) {
    console.log(`   ${C.bold}${v.file}${C.reset}:`)
    for (const b of v.bugs) {
      console.log(
        `     ${C.cyan}useTranslations('${b.ns}')${C.reset} → ${C.yellow}<${b.compName} t={${b.varName}} />${C.reset}`,
      )
    }
  }
  console.log('')
  console.log(
    `   ${C.cyan}修复:${C.reset}把 useTranslations('${violations[0].bugs[0].ns}') 改为 useTranslations()(无命名空间),`,
  )
  console.log(`   ${C.dim}让 t 能解析共享组件内部的长 key 路径(如 auth.emailLogin)${C.reset}`)
  process.exit(1)
}

// §22d 双形态入口:import 期不得执行任何判据/打印/退出,只有 CLI 直跑才点火。
// 必须经 pathToFileURL() —— Windows 下 process.argv[1] 带反斜杠,手拼 'file:///' 永不相等。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main().catch((e) => {
    console.error(`${C.red}❌ check-i18n-namespace 脚本执行异常:${C.reset}`, e?.message ?? e)
    console.error(e?.stack ?? '(no stack)')
    process.exit(2)
  })
}

// §22c 收口通道(G-1058651):镜像测试 scripts/tests/check-i18n-namespace-passing.test.mjs
// 原先把这 5 个判据单元整段抄在自己文件里(见该测试 42-81 行的旧副本)。此处只导**判据形式**
// (正则常量 / 形式清单 / 纯判定函数);main()、scanFile、CLI 参数解析不是判据形式,故不导 ——
// 一旦导出即成为本门的契约面,不得为好看而全导。
export const __test__ = {
  NS_HOOK_RE,
  UI_REACT_IMPORT_RE,
  SHARED_LOGIN_COMPONENTS,
  WEB_ROOTS,
  parseUiReactImports,
  findTPropUsage,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
