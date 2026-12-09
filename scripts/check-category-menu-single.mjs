// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:分类菜单单一源头(台账「RN 分类菜单统一收口」,2026-12-09 唯一呈现定案)。
 *
 * 判据(全量档判 HEAD blob 由调用方取材;本脚本默认判工作树,--staged 判索引):
 *  S1 旧形态文件不得存在:CategoryInlineBar.tsx / CategoryDropdown.tsx 已删,不得回潮。
 *  S2 全仓(packages/app/src + apps/mobile-rn/src)不得再出现旧标识符 CategoryInlineBar / CategoryDropdown。
 *  S3 条目核心 CategoryItemContent 只许 CategoryMenu.tsx 一个消费方(禁第二份面板/条实现抄核心)。
 *  S4 CategoryMenu.tsx 不得 reintroduce 横滑第二形态:不得出现 horizontal ScrollView / FlatList 分类条。
 * 任一不成立 exit 1;取不到输入 exit 2(未判定)。
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const problems = []

const catDir = path.join(ROOT, 'packages/app/src/components/category')
if (!fs.existsSync(catDir)) {
  console.error('[category-menu-single] 未判定:取不到 category 目录')
  process.exit(2)
}
for (const dead of ['CategoryInlineBar.tsx', 'CategoryDropdown.tsx']) {
  if (fs.existsSync(path.join(catDir, dead))) problems.push(`S1 旧形态文件回潮: ${dead}`)
}

const walkDirs = ['packages/app/src', 'apps/mobile-rn/src']
const files = []
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p)
  }
}
for (const d of walkDirs) walk(path.join(ROOT, d))

const coreConsumers = []
for (const p of files) {
  const c = fs.readFileSync(p, 'utf8')
  const rel = path.relative(ROOT, p).replace(/\\/g, '/')
  if (/\bCategoryInlineBar\b|\bCategoryDropdown\b/.test(c)) problems.push(`S2 旧标识符残留: ${rel}`)
  if (/CategoryItemContent/.test(c) && !rel.endsWith('category/category-bar-core.tsx')) coreConsumers.push(rel)
  if (rel.endsWith('category/CategoryMenu.tsx')) {
    if (/horizontal=\{?true/.test(c) || /FlatList/.test(c)) problems.push('S4 CategoryMenu  reintroduce 横滑第二形态')
  }
}
const only = coreConsumers.filter((r) => !r.endsWith('category/CategoryMenu.tsx'))
if (only.length) problems.push(`S3 条目核心被第二份实现消费: ${only.join(', ')}`)

if (problems.length) {
  console.error('[category-menu-single] RED\n' + problems.map((p) => '  - ' + p).join('\n'))
  process.exit(1)
}
console.log('[category-menu-single] OK: 唯一组件 CategoryMenu、唯一呈现(收起触发+锚定面板),无旧形态/第二实现')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
