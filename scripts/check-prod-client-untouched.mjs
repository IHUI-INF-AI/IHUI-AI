#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 生产客户端不可触碰守门(blocking,2026-12-29 李总定规,AGENTS.md §0e)。
 *
 * 立因(真实事故):2026-12-28 深夜为验 YouTube 8K,多个会话反复拿李总**正在用**的
 * 「智汇AI」正式版做验证——`ihui-app.exe "<url>"` 单实例转发开页、`Stop-Process`
 * 杀进程去写它的 Local Storage、强置前台截图 —— 把李总正在用的客户端反复重启/抢走焦点。
 * 李总定规:严禁占用或操作生产客户端;一切验收/调试/探针走**开发端独立实例**
 * (`pnpm dev:desktop:saas` → tauri.dev.json 标识 com.ihui.desktop.dev,独立单实例锁 +
 * 独立 WebView2/app_data 目录 %LOCALAPPDATA%\com.ihui.desktop.dev + 独立日志)。
 *
 * 判据(逐行,只看可执行自动化源码 .mjs/.js/.cjs/.ts/.ps1/.py/.cmd/.bat/.sh/.vbs):
 *   R1 同一行里出现生产正式版进程/文件名 `ihui-app` 且带有 启动/强杀/置前台/抓进程 类动作 → 红;
 *   R2 同一行里出现生产数据目录 `com.ihui.desktop`(不含 .dev 开发标识)且带有 写/删 类动作 → 红;
 *   豁免:行内带 `prod-client-untouched:allow` 注释;纯注释行不判。
 * 用法:node scripts/check-prod-client-untouched.mjs [--self-test]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EXTS = new Set([
  '.mjs', '.js', '.cjs', '.mts', '.cts', '.ts',
  '.ps1', '.psm1', '.py', '.cmd', '.bat', '.sh', '.vbs',
])
const SKIP_DIR_RE = /(^|\/)(node_modules|\.git|\.DevEnv|dist|build|target|coverage)(\/|$)/
const EXEMPT = 'prod-client-untouched:allow'

/** 对生产客户端进程的启停/置前台/抓进程类动作 */
const DANGER_VERBS = [
  /Start-Process/i,
  /Stop-Process/i,
  /taskkill/i,
  /CloseMainWindow/i,
  /SetForegroundWindow/i,
  /BringWindowToTop/i,
  /ShowWindow\s*\(/,
  /pkill/i,
  /\.kill\s*\(/,
  /\bkill\s+-/,
  /Get-Process[^\n]*ihui-app/i,
]
/** 对文件/目录的写删类动作 */
const WRITE_VERBS = /(leveldb|Local Storage|writeFileSync|remove_dir_all|Remove-Item|rmtree|unlinkSync|rmSync|\brm\b|\bdel\b|\brmdir\b|Copy-Item|Move-Item|Set-Content|Out-File)/i
const PROD_DATA_DIR = /com\.ihui\.desktop(?![\w.-]*\.dev)/

/** 单行判据(导出给 --self-test;返回 null=通过,否则返回违规类型) */
export function scanLine(line) {
  if (!line || line.includes(EXEMPT)) return null
  const t = line.trim()
  // 纯注释行不判(文档/注释里举例不构成可执行行为)
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('#')) return null
  if (/ihui-app/i.test(line) && DANGER_VERBS.some((re) => re.test(line))) return 'R1-对生产客户端进程做启停/置前台操作'
  if (PROD_DATA_DIR.test(line) && WRITE_VERBS.test(line)) return 'R2-对生产客户端数据目录做写/删操作'
  return null
}

function gitFiles() {
  const out = execFileSync('git', ['-C', REPO, 'ls-files', '-z'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return out.split('\0').filter(Boolean)
}

function runRepoScan() {
  // 跳过本门自身：selfTest 的 mustFlag / mustPass 样例把要拦/要放的行逐字写在源码里（含进程名与写删动作），
  // 那是夹具不是可执行自动化；连自己都扫本门会恒红。按精确路径点名豁免（同 check-api-key-leak 的 SELF_FILES 口径）。
  const SELF_FILE = 'scripts/check-prod-client-untouched.mjs'
  const files = gitFiles().filter(
    (f) => EXTS.has(path.extname(f).toLowerCase()) && !SKIP_DIR_RE.test(f) && f !== SELF_FILE,
  )
  const hits = []
  for (const f of files) {
    let text
    try {
      text = readFileSync(path.join(REPO, f), 'utf8')
    } catch {
      continue
    }
    const lines = text.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      const why = scanLine(lines[i])
      if (why) hits.push(`${f}:${i + 1} [${why}] ${lines[i].trim().slice(0, 120)}`)
    }
  }
  return { scanned: files.length, hits }
}

function selfTest() {
  const mustFlag = [
    `Start-Process -FilePath 'D:\\software\\智汇AI\\versions\\1.40.9\\ihui-app.exe' -ArgumentList '"https://www.youtube.com/watch?v=x"'`,
    `Stop-Process -Id 12345 -Name ihui-app -Force`,
    `taskkill /IM ihui-app.exe /F`,
    `Get-Process ihui-app | Stop-Process`,
    `Remove-Item "$env:LOCALAPPDATA\\com.ihui.desktop\\builtin-browser-profile" -Recurse -Force`,
    `fs.rmSync(path.join(local, 'com.ihui.desktop', 'logs'), { recursive: true })`,
  ]
  const mustPass = [
    `const staged = join(tmp, 'ihui-app.exe')`,
    `.filter((p) => p !== 'ihui-app.exe' && p !== 'manifest.json')`,
    `const DEV_ID = 'com.ihui.desktop.dev'`,
    `// 严禁 Stop-Process ihui-app.exe —— 仅供说明`,
    `Start-Process -FilePath 'apps/desktop/src-tauri/target/debug/ihui-desktop.exe'`,
    `ihui-app.exe 禁止被 Stop-Process（prod-client-untouched:allow 说明样例）`,
  ]
  let bad = 0
  for (const s of mustFlag) if (!scanLine(s)) { bad++; console.error('[self-test] 该拦未拦:', s) }
  for (const s of mustPass) if (scanLine(s)) { bad++; console.error('[self-test] 误拦:', s, '→', scanLine(s)) }
  if (bad) {
    console.error(`[self-test] 失败 ${bad} 项`)
    process.exit(1)
  }
  console.log(`[self-test] 通过:该拦 ${mustFlag.length} 例全拦,该放 ${mustPass.length} 例全放`)
}

if (process.argv.includes('--self-test')) {
  selfTest()
} else {
  const { scanned, hits } = runRepoScan()
  if (hits.length) {
    console.error(`❌ 生产客户端不可触碰守门:命中 ${hits.length} 处(扫了 ${scanned} 个脚本文件)`)
    for (const h of hits) console.error('  ' + h)
    console.error('   改法:验收/调试一律用开发端独立实例(pnpm dev:desktop:saas → com.ihui.desktop.dev,或本仓 target 内自建产物);不要碰安装版 ihui-app.exe 与 %LOCALAPPDATA%\\com.ihui.desktop')
    process.exit(1)
  }
  console.log(`✅ 生产客户端不可触碰守门通过(扫了 ${scanned} 个脚本文件,0 违规)`)
}