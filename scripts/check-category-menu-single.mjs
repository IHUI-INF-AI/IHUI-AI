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
 *  S5 旧手写页签标识符不得残留(<S5_LEGACY_TAB_IDS>),白名单逐条带原因(S5_WHITELIST)。
 *  S6 分段页签唯一实现 SegmentedTabs.tsx 不得引入第二形态(variant / horizontal / ScrollView)。
 *  S7 分段页签实现文件全仓唯一:除 common/SegmentedTabs.tsx 不得再出现其它 *SegmentedTab*.tsx 实现。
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

// ── 分段页签单一源头(与分类菜单同一批定案:页面级互斥切换只许 SegmentedTabs) ──
const S5_LEGACY_TAB_IDS = [
  'tabTextActive',
  'tabItemActive',
  'tabBtnActive',
  'tabPillActive',
  'tabChipActive',
  'headTabTextActive',
  'subTabTextActive',
  'tabActive',
  'tabActiveText',
  'tabOn',
  'tabOnText',
]
/** 白名单:仅收「确属异类控件、且已在本票结论中写明理由」的文件-标识符对,不许为消红随意扩表。 */
const S5_WHITELIST = [
  {
    file: 'packages/app/src/features/ai-world/AiWorldScreen.tsx',
    id: 'tabTextActive',
    reason: 'AI 世界 7 项(工具/应用/资讯/论文/项目/榜单/全球模型榜)横滑页签,改收起式会牺牲可发现性,按「不得产生坏影响」保留横滑形态',
  },
  {
    file: 'packages/app/src/features/ai-world/AiWorldScreen.tsx',
    id: 'tabChipActive',
    reason: '同上:7 项横滑页签的选中 chip 底色,属同一处例外(同一份横滑条)',
  },
]

const segPath = path.join(ROOT, 'packages/app/src/components/common/SegmentedTabs.tsx')
if (!fs.existsSync(segPath)) problems.push('S6 未判定:取不到 common/SegmentedTabs.tsx')
else {
  const segSrc = fs.readFileSync(segPath, 'utf8')
  if (/\bvariant\b/.test(segSrc)) problems.push('S6 SegmentedTabs 出现 variant 第二形态')
  if (/horizontal=\{?true/.test(segSrc) || /ScrollView/.test(segSrc))
    problems.push('S6 SegmentedTabs 出现横滑第二形态')
}

const segImpls = files.filter((p) => /SegmentedTab.*\.tsx$/.test(path.basename(p)))
const segImplsRel = segImpls.map((p) => path.relative(ROOT, p).replace(/\\/g, '/'))
if (segImplsRel.length > 1 || (segImplsRel.length === 1 && !segImplsRel[0].endsWith('common/SegmentedTabs.tsx')))
  problems.push(`S7 分段页签出现第二份实现: ${segImplsRel.join(', ')}`)

// S8:设计系统里曾有第二份分段页签 packages/ui-native/src/tabs.tsx(清单 surface.muted 底、
// 选中只换卡片底,与唯一实现的 brand.cta 反转两副脸;2026-12-09 已删、家校屏改接 SegmentedTabs)
if (fs.existsSync(path.join(ROOT, 'packages/ui-native/src/tabs.tsx')))
  problems.push('S8 ui-native 第二份分段页签 tabs.tsx 回潮')
for (const p of files) {
  const c = fs.readFileSync(p, 'utf8')
  if (/import\s*\{[^}]*\bTabs\b[^}]*\}\s*from\s*'@ihui\/ui-native'/.test(c))
    problems.push(`S8 仍在从 ui-native 取 Tabs: ${path.relative(ROOT, p).replace(/\\/g, '/')}`)
}

for (const p of files) {
  const c = fs.readFileSync(p, 'utf8')
  const rel = path.relative(ROOT, p).replace(/\\/g, '/')
  if (rel.endsWith('common/SegmentedTabs.tsx')) continue
  for (const id of S5_LEGACY_TAB_IDS) {
    // 只认「样式取用 styles.<id>」与「样式键声明 <id>:」两种真形态;散文/注释里提到名字不算(
    // FollowScreen 注释里就有一句「同文件 tabActive 已用 cta」的历史说明,不该被当残留)。
    if (!new RegExp(`styles\\.${id}\\b|\\b${id}\\s*:`).test(c)) continue
    const allowed = S5_WHITELIST.some((w) => w.file === rel && w.id === id)
    if (!allowed) problems.push(`S5 旧手写页签标识符残留(${id}): ${rel}`)
  }
}

if (problems.length) {
  console.error('[category-menu-single] RED\n' + problems.map((p) => '  - ' + p).join('\n'))
  process.exit(1)
}
console.log(
  '[category-menu-single] OK: 唯一分类组件 CategoryMenu(收起触发+锚定面板) + 唯一分段页签 SegmentedTabs,无旧形态/第二实现',
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
