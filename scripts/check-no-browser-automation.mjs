#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器禁令守门（机主铁律，2026-12-15）
 *
 * 判据：仓库里任何源码/脚本只要出现“自起 Chromium”的写法就判失败——
 *   playwright / puppeteer 的 launch、launchPersistentContext、chromium 可执行路径、
 *   ms-playwright 缓存、--user-data-dir 指向浏览器配置目录、chrome.exe 之类。
 *
 * 合法载体只有两个：项目桌面端（智汇AI）内置浏览器、机主真实在用的浏览器窗口。
 * 读 Cookie 库（只读 SQLite/DPAPI）不算自起浏览器，放行。
 *
 * 用法：
 *   node scripts/check-no-browser-automation.mjs             # 检查(本机人工核查;全仓扫描约 60s,未接入日常提交链)
 *   node scripts/check-no-browser-automation.mjs --update-baseline  # 把存量记进基线
 *
 * 基线只为锁住“已经在仓里的存量”，不给出新增放行：基线外的任何命中都会失败。
 */
import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..')
const BASELINE = path.join(ROOT, 'scripts', 'browser-ban-baseline.json')
const SCAN_DIRS = ['apps', 'scripts', 'packages']
const SKIP_DIRS = new Set(['node_modules', '.next', '.next-blue', '.next-green', 'dist', 'build', 'target', '.git', '.turbo', 'coverage', '__pycache__', '.venv', 'venv'])
const EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.py', '.ps1', '.sh', '.rs', '.json5'])

/** 判据：命中即“自起浏览器” */
const RULES = [
  { id: 'playwright-launch', re: /\bchromium\s*\.\s*launch\s*\(/ },
  { id: 'persistent-context', re: /\blaunchPersistentContext\s*\(/ },
  { id: 'playwright-import', re: /(?:from|require\()\s*['"](?:@playwright\/test|playwright(?:-core)?|puppeteer(?:-core)?)['"]/ },
  { id: 'playwright-browsers-path', re: /ms-playwright/ },
  { id: 'chrome-exe', re: /\b(?:chrome|chromium|msedge|headless_shell)\.exe\b/i },
  { id: 'chrome-user-data-dir', re: /--user-data-dir\s*[= ]\s*['"]?[^\s'"]*(?:chrome|chromium|browser-profile)/i },
  { id: 'chromium-binary-path', re: /(?:chrome|chromium)\/chrome|Chromium\.app|chrome-win32|chromium-\d+/i },
]

/** 白名单：禁令本体与守门脚本自己 */
const ALWAYS_ALLOW = new Set([
  'apps/api/src/lib/browser-ban.ts',
  'scripts/check-no-browser-automation.mjs',
  'scripts/browser-ban-baseline.json',
])

function walk(dir, out) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue
      walk(path.join(dir, e.name), out)
    } else if (e.isFile() && EXTS.has(path.extname(e.name))) {
      out.push(path.join(dir, e.name))
    }
  }
}

function scan() {
  const files = []
  for (const d of SCAN_DIRS) walk(path.join(ROOT, d), files)
  const hits = []
  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/')
    if (ALWAYS_ALLOW.has(rel)) continue
    let text
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch {
      continue
    }
    if (!/playwright|puppeteer|chromium|chrome|msedge|user-data-dir/i.test(text)) continue
    const lines = text.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (!line || line.length > 2000) continue
      for (const rule of RULES) {
        if (rule.re.test(line)) hits.push({ key: `${rel}::${rule.id}`, file: rel, line: i + 1, rule: rule.id, text: line.trim().slice(0, 160) })
      }
    }
  }
  return hits
}

const updateBaseline = process.argv.includes('--update-baseline')
const hits = scan()
const keys = [...new Set(hits.map((h) => h.key))].sort()

if (updateBaseline) {
  const doc = {
    note: '浏览器禁令存量基线（机主 2026-12-15 铁律）。只许减不许增：新增命中会被 check-no-browser-automation 判失败。',
    updatedAt: new Date().toISOString(),
    entries: keys,
  }
  fs.writeFileSync(BASELINE, `${JSON.stringify(doc, null, 2)}\n`, 'utf8')
  console.log(`[browser-ban] 基线已写入 ${keys.length} 条`)
  process.exit(0)
}

let baseline = new Set()
try {
  const doc = JSON.parse(fs.readFileSync(BASELINE, 'utf8'))
  baseline = new Set(Array.isArray(doc.entries) ? doc.entries : [])
} catch {
  baseline = new Set()
}

const fresh = hits.filter((h) => !baseline.has(h.key))
if (fresh.length > 0) {
  console.error('❌ 浏览器禁令守门失败：检测到新增「自起 Chromium」写法。')
  console.error('   机主铁律：禁止新开 Chrome/测试窗口、禁止复制配置目录，自动化/调试/验证同样禁止。')
  console.error('   合法做法：桌面端内置浏览器（apps/desktop），或读取机主真实浏览器窗口的会话。')
  for (const h of fresh.slice(0, 30)) console.error(`   - ${h.file}:${h.line} [${h.rule}] ${h.text}`)
  if (fresh.length > 30) console.error(`   …… 另有 ${fresh.length - 30} 处`)
  process.exit(1)
}
console.log(`[browser-ban] 通过（基线 ${baseline.size} 条，本次新增 0）`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
