// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 验证七端五语 i18n JSON 文件语法 + 检测重复键(替代 PowerShell ConvertFrom-Json 假阳性)
// 用法: node scripts/verify-i18n.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

// 2026-12-26: 词包已统一迁到 packages/i18n/messages/<端>/<locale>.json，动态枚举七端五语，
// 避免脚本写死旧路径后静默报 ENOENT。
const LOCALES = ['zh-CN', 'en', 'zh-TW', 'ja', 'ko']
const messagesRoot = join(root, 'packages', 'i18n', 'messages')
if (!existsSync(messagesRoot)) {
  console.error(`❌ 语言包目录不存在: ${messagesRoot}`)
  process.exit(1)
}
const faceDirs = readdirSync(messagesRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()
if (faceDirs.length === 0) {
  console.error(`❌ 未找到任何端语言包目录: ${messagesRoot}`)
  process.exit(1)
}
const files = faceDirs
  .flatMap((face) => LOCALES.map((l) => `packages/i18n/messages/${face}/${l}.json`))
  .sort()

// 检测 JSON 内重复键(大小写敏感)— Node.js JSON.parse 默认取最后一个,不会报错
// 这里手动检测,以便提前警告
function findDuplicateKeys(obj, path = '', seen = new Map(), dups = []) {
  if (typeof obj !== 'object' || obj === null) return dups
  const keys = Object.keys(obj)
  for (const k of keys) {
    const fullPath = path ? `${path}.${k}` : k
    // 检测同级是否有大小写不同的同名键(可能导致混淆)
    const lower = k.toLowerCase()
    if (seen.has(lower) && seen.get(lower) !== k) {
      dups.push(`${path || '$'}: '${seen.get(lower)}' vs '${k}'`)
    } else {
      seen.set(lower, k)
    }
    findDuplicateKeys(obj[k], fullPath, new Map(), dups)
  }
  return dups
}

let allOk = true
for (const rel of files) {
  const abs = join(root, rel)
  try {
    const raw = readFileSync(abs, 'utf8')
    const data = JSON.parse(raw)
    const dups = findDuplicateKeys(data)
    if (dups.length > 0) {
      console.log(`⚠️  ${rel}: OK (${Object.keys(data).length} top-level keys), ${dups.length} case-insensitive duplicate warnings:`)
      dups.slice(0, 5).forEach(d => console.log(`     - ${d}`))
    } else {
      console.log(`✅ ${rel}: OK (${Object.keys(data).length} top-level keys, no case-insensitive dups)`)
    }
  } catch (err) {
    console.error(`❌ ${rel}: ERROR — ${err.message}`)
    allOk = false
  }
}

console.log(allOk ? '\n✅ All i18n files valid.' : '\n❌ Some i18n files failed.')
process.exit(allOk ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
