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
 *  S8 ui-native/tabs.tsx 这份第二实现不得回潮,也不得再从 ui-native 取 Tabs。
 *  S9 业务屏里凡自己声明 role=tab 的文件必须逐条登记理由(名字改了也逃不掉这一条);
 *     未登记即红 —— 判断"切的是什么"(互斥视图/单选筛选)而非"叫什么"。
 *  S10 分类面板容器永久贴合内容:禁止 contentPaddingHorizontal 覆盖内边距;
 *     面板内边距/选项间距/锚点间距必须走 rnSpacing 统一档(全部照抄同一份常量),
 *     少分类宽度必须走 choosePanelWidth 实测贴合、不得回退固定 240。
 *  S11 分类按钮位置锁(2026-12-17 李总定案):全仓每一处 <CategoryMenu> 必须在
 *     scripts/data/rn-category-menu-placement.json 逐处登记位置类型;
 *     header 必须在顶部标题栏右侧动作槽(PageShell.Header 右侧 / PageShell actions /
 *     NavBar.rightAction),页面级单轴分类禁止落在正文或 ListHeaderComponent;
 *     field/local/multiFilter 也须与真实位置一致;未登记/新增/删改后未同步台账即红。
 *  S12 旧手写筛选芯片样式标识符永久禁令(2026-12-17):filterChip/filterPill/filterTag/
 *     filterBtn/categoryChip/sortPill/editorTab/titleSwitch 一族名字不得再出现在 RN 两包源码;
 *     页面级单轴筛选一律 CategoryMenu,表单选项用 formChip 等表单语义名;SegChips 封装也只能
 *     委托 CategoryMenu;NavBar 标题切换兼容槽位必须委托 SegmentedTabs,禁止手写标签样式。
 * 任一不成立 exit 1;取不到输入 exit 2(未判定)。
 */
import fs from 'node:fs'
import path from 'node:path'
import { selectFace, listFaceFiles, catBatch } from './lib/face-reader.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const problems = []
const ARGV = process.argv.slice(2)
const picked = selectFace({
  staged: ARGV.includes('--staged'),
  worktree: ARGV.includes('--worktree'),
  def: 'head',
})
if (picked.error) {
  console.error(`[category-menu-single] 未判定:${picked.error}`)
  process.exit(2)
}
const FACE = picked.face

const walkDirs = ['packages/app/src', 'apps/mobile-rn/src']
let files = []
try {
  files = listFaceFiles(ROOT, FACE, { paths: walkDirs }).filter((p) => /\.(ts|tsx)$/.test(p))
} catch (e) {
  console.error(
    `[category-menu-single] 未判定:判定面文件清单取不到(${String(e?.message || e).split('\n')[0]})`,
  )
  process.exit(2)
}

/** 非工作树面一次批量取全文(单面单次 git cat-file --batch),取不到即 null,不回落另一面。 */
const blobCache = (() => {
  if (FACE === 'worktree') return null
  const prefix = FACE === 'staged' ? ':' : 'HEAD:'
  try {
    return catBatch(
      ROOT,
      files.map((p) => prefix + p),
      { timeout: 120000 },
    )
  } catch (e) {
    console.error(
      `[category-menu-single] 未判定:判定面 blob 一次批量预取失败(${String(e?.message || e).split('\n')[0]})`,
    )
    process.exit(2)
  }
})()

/** 按判定面取材:worktree 读磁盘,staged 读索引 blob,head 读 HEAD blob。 */
function readAt(relPath) {
  if (FACE === 'worktree') {
    try {
      return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
    } catch {
      return null
    }
  }
  const spec = (FACE === 'staged' ? ':' : 'HEAD:') + relPath
  return blobCache.get(spec) ?? null
}
const catPrefix = 'packages/app/src/components/category/'
if (!files.some((p) => p.startsWith(catPrefix))) {
  console.error('[category-menu-single] 未判定:取不到 category 目录')
  process.exit(2)
}
for (const dead of ['CategoryInlineBar.tsx', 'CategoryDropdown.tsx']) {
  if (files.includes(catPrefix + dead)) problems.push(`S1 旧形态文件回潮: ${dead}`)
}

const coreConsumers = []
for (const rel of files) {
  const c = readAt(rel)
  if (c === null) continue
  if (/\bCategoryInlineBar\b|\bCategoryDropdown\b/.test(c)) problems.push(`S2 旧标识符残留: ${rel}`)
  if (/CategoryItemContent/.test(c) && !rel.endsWith('category/category-bar-core.tsx'))
    coreConsumers.push(rel)
  if (rel.endsWith('category/CategoryMenu.tsx')) {
    if (/horizontal=\{?true/.test(c) || /FlatList/.test(c))
      problems.push('S4 CategoryMenu  reintroduce 横滑第二形态')
  }
}
const only = coreConsumers.filter((r) => !r.endsWith('category/CategoryMenu.tsx'))
if (only.length) problems.push(`S3 条目核心被第二份实现消费: ${only.join(', ')}`)

// S10:面板容器契约锁(2026-12-17 真机取证:固定 240dp + 横向 padding 被 0 覆盖导致
// 三选项右侧空 66dp、选中项贴左边框;靠右触发器面板越出按钮右缘并压住页头底边)。
// 判据直接读唯一实现源码,任何解除统一的"临时传参/局部覆盖"都当场红。
const menuPath = 'packages/app/src/components/category/CategoryMenu.tsx'
const menuSrc = files.includes(menuPath) ? readAt(menuPath) : null
if (menuSrc === null) {
  problems.push('S10 未判定:取不到 category/CategoryMenu.tsx')
} else {
  if (/contentPaddingHorizontal/.test(menuSrc))
    problems.push('S10 CategoryMenu 不得再提供/使用 contentPaddingHorizontal 覆盖内边距')
  if (!/const PANEL_PADDING\s*=\s*rnSpacing\.sm\b/.test(menuSrc))
    problems.push('S10 面板内边距必须取 rnSpacing.sm')
  if (!/const PANEL_GAP\s*=\s*rnSpacing\.sm\b/.test(menuSrc))
    problems.push('S10 选项间距必须取 rnSpacing.sm')
  if (!/const PANEL_ANCHOR_GAP\s*=\s*rnSpacing\.md\b/.test(menuSrc))
    problems.push('S10 面板与触发器垂直间距必须取 rnSpacing.md')
  if (
    !/panelGrid:\s*\{[^}]*padding:\s*PANEL_PADDING[^}]*gap:\s*PANEL_GAP/s.test(menuSrc) ||
    !/contentContainerStyle=\{styles\.panelGrid\}/.test(menuSrc)
  )
    problems.push('S10 panelGrid 内边距/间距必须走统一常量,禁止局部覆盖')
  if (
    !/const panelWidth = choosePanelWidth\(/.test(menuSrc) ||
    !/computePanelStyle\(\{[^}]*panelWidth/s.test(menuSrc) ||
    !/onLayout=\{.*recordChipWidth\(/s.test(menuSrc)
  )
    problems.push(
      'S10 面板宽度必须按选项实测贴合内容(choosePanelWidth + onLayout),不得回退固定 240',
    )
}
for (const rel of files) {
  const c = readAt(rel)
  if (c !== null && /contentPaddingHorizontal/.test(c)) {
    problems.push(`S10 第二份内边距覆盖口: ${rel}`)
  }
}

// ── S11: 分类按钮位置锁(台账 + 结构双验) ──
// 所有 <CategoryMenu> 逐处登记位置类型;header 必须在顶部标题栏右侧动作槽,
// 禁止页面级单轴分类留在正文/ListHeaderComponent;未登记或数量漂移即红。
const PLACEMENT_MANIFEST = 'scripts/data/rn-category-menu-placement.json'
const VALID_PLACEMENTS = new Set(['header', 'field', 'local', 'multiFilter'])
let placementManifest = null
try {
  placementManifest = JSON.parse(fs.readFileSync(path.join(ROOT, PLACEMENT_MANIFEST), 'utf8'))
} catch (e) {
  console.error(
    `[category-menu-single] 未判定:S11 位置台账取不到(${String(e?.message || e).split('\n')[0]})`,
  )
  process.exit(2)
}
if (!placementManifest || !Array.isArray(placementManifest.entries)) {
  console.error('[category-menu-single] 未判定:S11 位置台账格式错误(缺 entries)')
  process.exit(2)
}

/** 从 `{` 起做括号配对,跳过字符串/模板/行注释/块注释。 */
function findMatchingBrace(src, open) {
  let depth = 0
  let i = open
  while (i < src.length) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch
      i++
      while (i < src.length) {
        if (src[i] === '\\') {
          i += 2
          continue
        }
        if (src[i] === q) {
          i++
          break
        }
        i++
      }
      continue
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++
      i += 2
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return i
    }
    i++
  }
  return -1
}

function collectBraceRanges(src, token) {
  const ranges = []
  let from = 0
  while (from < src.length) {
    const idx = src.indexOf(token, from)
    if (idx < 0) break
    const open = idx + token.length - 1
    const close = findMatchingBrace(src, open)
    if (close > open) ranges.push([open, close])
    from = idx + token.length
  }
  return ranges
}

function collectHeaderRanges(src) {
  const ranges = []
  // PageShell.Header 成对标签区间(非嵌套)
  const tagRe = /<\/?PageShell\.Header\b/g
  let openAt = -1
  let m
  while ((m = tagRe.exec(src)) !== null) {
    if (m[0].startsWith('</')) {
      if (openAt >= 0) {
        ranges.push([openAt, m.index + m[0].length])
        openAt = -1
      }
    } else if (openAt < 0) {
      openAt = m.index
    }
  }
  // PageShell actions / NavBar rightAction(rightActions 也收在内的通用动作槽)
  for (const token of ['actions={', 'rightAction={', 'rightActions={']) {
    ranges.push(...collectBraceRanges(src, token))
  }
  return ranges
}

const actualOccurrences = new Map()
for (const rel of files) {
  const c = readAt(rel)
  if (c === null) continue
  const idxs = []
  const re = /<CategoryMenu(?=[\s/>])/g
  let m
  while ((m = re.exec(c)) !== null) idxs.push(m.index)
  if (idxs.length) actualOccurrences.set(rel, { src: c, idxs })
}

const manifestByFile = new Map()
for (const entry of placementManifest.entries) {
  if (!entry || typeof entry.file !== 'string' || !Array.isArray(entry.placements)) {
    problems.push(`S11 位置台账条目格式错误: ${JSON.stringify(entry).slice(0, 120)}`)
    continue
  }
  if (manifestByFile.has(entry.file)) {
    problems.push(`S11 位置台账重复文件: ${entry.file}`)
    continue
  }
  manifestByFile.set(entry.file, entry.placements)
}

for (const [rel, entry] of manifestByFile) {
  if (!actualOccurrences.has(rel)) {
    problems.push(`S11 位置台账登记了不存在的调用(或已删未同步): ${rel}`)
    continue
  }
  const expected = entry
  const actual = actualOccurrences.get(rel)
  if (expected.length !== actual.idxs.length) {
    problems.push(
      `S11 调用数与位置台账不符: ${rel} 实际 ${actual.idxs.length} 处,台账 ${expected.length} 处(新增/删除后必须同步登记位置)`,
    )
  }
}
for (const [rel] of actualOccurrences) {
  if (!manifestByFile.has(rel)) {
    problems.push(`S11 未登记位置的分类菜单调用: ${rel}(必须在 ${PLACEMENT_MANIFEST} 登记位置类型)`)
  }
}

for (const [rel, { src, idxs }] of actualOccurrences) {
  const placements = manifestByFile.get(rel)
  if (!placements) continue
  const headerRanges = collectHeaderRanges(src)
  const listHeaderRanges = collectBraceRanges(src, 'ListHeaderComponent={')
  const inAny = (ranges, idx) => ranges.some(([s, e]) => idx > s && idx < e)
  for (let i = 0; i < idxs.length; i++) {
    const idx = idxs[i]
    const placement = placements[i]
    if (!VALID_PLACEMENTS.has(placement)) {
      problems.push(`S11 未知位置类型: ${rel} 第 ${i + 1} 处 = ${String(placement)}`)
      continue
    }
    const inHeader = inAny(headerRanges, idx)
    const inListHeader = inAny(listHeaderRanges, idx)
    if (inListHeader && placement !== 'local' && placement !== 'multiFilter') {
      problems.push(
        `S11 页面级分类菜单落在 ListHeaderComponent 正文: ${rel} 第 ${i + 1} 处(应迁到页头动作槽并登记 header)`,
      )
    }
    if (placement === 'header' && !inHeader) {
      problems.push(
        `S11 登记为 header 但不在顶部标题栏右侧动作槽(PageShell.Header 右侧 / PageShell actions / NavBar.rightAction): ${rel} 第 ${i + 1} 处`,
      )
    }
    if (placement !== 'header' && inHeader) {
      problems.push(
        `S11 位置登记不符: ${rel} 第 ${i + 1} 处实际在顶部动作槽,却登记为 ${placement}(应改登记 header 或移回对应区域)`,
      )
    }
  }
}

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
  // 2026-12-10 第三遍补登:自媒体屏(技能/记录)曾用这一组命名手搓两页签,迁入 SegmentedTabs
  // 后名字本身也该待在禁令里,否则下一个人照抄旧写法,门照样放行。
  'tabBtn',
  'tabBtnBox',
  'tabBtnText',
  'tabBtnTextActive',
  'modelModalTabText',
  'modelModalTabActiveText',
]
/** 白名单:仅收「确属异类控件、且已在本票结论中写明理由」的文件-标识符对,不许为消红随意扩表。 */
const S5_WHITELIST = [
  {
    file: 'packages/app/src/features/ai-world/AiWorldScreen.tsx',
    id: 'tabTextActive',
    reason:
      'AI 世界 7 项(工具/应用/资讯/论文/项目/榜单/全球模型榜)横滑页签,改收起式会牺牲可发现性,按「不得产生坏影响」保留横滑形态',
  },
  {
    file: 'packages/app/src/features/ai-world/AiWorldScreen.tsx',
    id: 'tabChipActive',
    reason: '同上:7 项横滑页签的选中 chip 底色,属同一处例外(同一份横滑条)',
  },
  {
    file: 'apps/mobile-rn/src/screens/HomeScreen.tsx',
    id: 'modelModalTab',
    reason:
      '模型选择弹层里 8 个「图标 + 分类名」横滑分类条(全部/文本/图像/…),等宽压缩到 8 格会把分类名截断,收起成触发器则一眼看不全模型分类;按「不得产生坏影响」保留横滑,与 AI 世界那 7 项同一型',
  },
  {
    file: 'apps/mobile-rn/src/screens/HomeScreen.tsx',
    id: 'modelModalTabActive',
    reason: '同上:模型分类横滑条的选中面,属同一处例外',
  },
  {
    file: 'apps/mobile-rn/src/screens/HomeScreen.tsx',
    id: 'modelModalTabText',
    reason: '同上:模型分类横滑条的文字档,属同一处例外',
  },
  {
    file: 'apps/mobile-rn/src/screens/HomeScreen.tsx',
    id: 'modelModalTabActiveText',
    reason: '同上:模型分类横滑条的选中文字档,属同一处例外',
  },
]

const segPath = 'packages/app/src/components/common/SegmentedTabs.tsx'
const segSrc = files.includes(segPath) ? readAt(segPath) : null
if (segSrc === null) problems.push('S6 未判定:取不到 common/SegmentedTabs.tsx')
else {
  if (/\bvariant\b/.test(segSrc)) problems.push('S6 SegmentedTabs 出现 variant 第二形态')
  if (/horizontal=\{?true/.test(segSrc) || /ScrollView/.test(segSrc))
    problems.push('S6 SegmentedTabs 出现横滑第二形态')
}

const segImplsRel = files.filter((p) => /SegmentedTab.*\.tsx$/.test(path.basename(p)))
if (
  segImplsRel.length > 1 ||
  (segImplsRel.length === 1 && !segImplsRel[0].endsWith('common/SegmentedTabs.tsx'))
)
  problems.push(`S7 分段页签出现第二份实现: ${segImplsRel.join(', ')}`)

// S8:设计系统里曾有第二份分段页签 packages/ui-native/src/tabs.tsx(清单 surface.muted 底、
// 选中只换卡片底,与唯一实现的 brand.cta 反转两副脸;2026-12-09 已删、家校屏改接 SegmentedTabs)
if (fs.existsSync(path.join(ROOT, 'packages/ui-native/src/tabs.tsx')))
  problems.push('S8 ui-native 第二份分段页签 tabs.tsx 回潮')
for (const p of files) {
  // 按判定面取材(与上面 `readAt(rel)` 同一个出口):此前这里直接 readFileSync 工作树,
  // 判定面是 HEAD 时清单里会含「工作树已删」的旧文件 ⇒ ENOENT 崩门(2026-12-12 删 SideMenu 实测)。
  const c = readAt(p)
  if (c === null) continue
  if (/import\s*\{[^}]*\bTabs\b[^}]*\}\s*from\s*'@ihui\/ui-native'/.test(c))
    problems.push(`S8 仍在从 ui-native 取 Tabs: ${p}`)
}

for (const rel of files) {
  const c = readAt(rel)
  if (c === null) continue
  if (rel.endsWith('common/SegmentedTabs.tsx')) continue
  for (const id of S5_LEGACY_TAB_IDS) {
    // 只认「样式取用 styles.<id>」与「样式键声明 <id>:」两种真形态;散文/注释里提到名字不算(
    // FollowScreen 注释里就有一句「同文件 tabActive 已用 cta」的历史说明,不该被当残留)。
    if (!new RegExp(`styles\\.${id}\\b|\\b${id}\\s*:`).test(c)) continue
    const allowed = S5_WHITELIST.some((w) => w.file === rel && w.id === id)
    if (!allowed) problems.push(`S5 旧手写页签标识符残留(${id}): ${rel}`)
  }
}

// S9:任何「手搓页签」都逃不出 role="tab" 这个语义标记。凡在业务屏里自己声明 role=tab 的文件必须
// 逐条登记理由(下面这张表),新增一处未登记 = 红。它兜的是「名字换了我认不出」这一型:第三遍
// 自查就是靠它把自媒体屏那对 tabBtn 揪出来的。
const S9_ROLE_TAB_ALLOW = [
  {
    file: 'packages/app/src/features/chat/ChatPanels.tsx',
    reason:
      '聊天面板是「图标格子」不是页签:多格并排、可同时展开多项(非互斥),role=tab 只是借用语义给读屏分格',
  },
  {
    file: 'packages/app/src/features/chat/ChatComposer.tsx',
    reason:
      '输入区功能开关(联网/深度思考这类,点击取反、可全部同时开),互斥性不成立,不属两族任何一族',
  },
  {
    file: 'packages/app/src/features/chat/ChatActionBar.tsx',
    reason: '同上:动作条的功能开关,状态是「开/关」而不是「选中哪一个」',
  },
  {
    file: 'packages/app/src/features/login/LoginScreen.tsx',
    reason:
      '二维码登录平台图标选择器(qrPlatformTab):选的是「用哪家 App 扫码」,控件形态是图标格,已在结论里作为例外保留',
  },
  {
    file: 'apps/mobile-rn/src/screens/HomeScreen.tsx',
    reason:
      '模型选择弹层 8 项图标分类横滑条,理由见 S5 白名单同一处(等宽压缩会截断分类名、收起会看不全)',
  },
]
for (const rel of files) {
  const c = readAt(rel)
  if (c === null) continue
  if (!/accessibilityRole=\{?['"]tab['"]\}?/.test(c)) continue
  if (rel.endsWith('common/SegmentedTabs.tsx')) continue
  if (S9_ROLE_TAB_ALLOW.some((w) => w.file === rel)) continue
  problems.push(`S9 未登记的手写 tab(role=tab): ${rel}`)
}

// S12:旧手写筛选芯片样式标识符禁令(零白名单)。页面级筛选已统一 CategoryMenu,
// 表单选项改名 formChip 等,避免后来者照抄旧 filterChip 写法再长出一套筛选条。
const S12_LEGACY_FILTER_IDS = [
  'filterChip',
  'filterChipActive',
  'filterChipText',
  'filterChipTextActive',
  'filterChipOn',
  'filterChipOff',
  'filterChipOnText',
  'filterChipOffText',
  'filterChips',
  'filterChipRow',
  'filterPill',
  'filterPillActive',
  'filterPillRow',
  'filterTag',
  'filterTagActive',
  'filterTagText',
  'filterTagRow',
  'filterBtn',
  'filterBtnActive',
  'filterBtnText',
  'categoryChip',
  'categoryChipActive',
  'categoryChipText',
  'categoryChipTextActive',
  // 2026-12-17 团队屏排序/日期胶囊收口:页面级排序/筛选禁止再手写胶囊组
  'sortPill',
  'sortPillActive',
  'sortPillText',
  'sortPillTextActive',
  // 2026-12-17 弹层内编辑/版本与导出/导入页签收口 SegmentedTabs 后,旧样式名一并禁回潮
  'editorTab',
  'editorTabActive',
  'editorTabText',
  'editorTabTextActive',
  // 2026-12-17 NavBar 标题切换(每日资讯/排行榜)死代码摘除后,RN 端禁止再手写标题页签
  'titleSwitch',
  'titleSwitchChip',
  'titleSwitchText',
  // 2026-12-17 ModelPlaza 厂商横滑胶囊迁 CategoryMenu 后,旧厂商筛选形态名一并禁回潮
  'providerSection',
  'providerScroll',
  'providerScrollContent',
  'providerTab',
  'providerTabActive',
  'providerGroupTag',
  'providerGroupTagText',
  'providerText',
  'providerTextActive',
  'providerCount',
  'providerCountActive',
  'providerCountText',
  'providerCountTextActive',
]
for (const rel of files) {
  const c = readAt(rel)
  if (c === null) continue
  for (const id of S12_LEGACY_FILTER_IDS) {
    if (!new RegExp(`styles\\.${id}\\b|\\b${id}\\s*:`).test(c)) continue
    problems.push(
      `S12 旧手写筛选芯片样式标识符残留(${id}): ${rel}(改用 CategoryMenu;表单选项改名 formChip)`,
    )
  }
  if (/\bfunction\s+SegChips\b/.test(c) && !/<CategoryMenu(?=[\s/>])/.test(c)) {
    problems.push(`S12 SegChips 必须委托唯一分类组件 CategoryMenu: ${rel}`)
  }
  // 2026-12-17 页签统一收口:页面级互斥切换只许 SegmentedTabs,禁止手写 styles.tab* 与下划线页签回潮
  if (/styles\.(?:tab|tabItem|tabLabel|tabLabelActive)\b/.test(c)) {
    problems.push(`S12 手写页签样式残留(styles.tab*): ${rel}(页面级互斥切换改用 SegmentedTabs)`)
  }
  const isNavBar = /\/(?:[^/]+\/)*components\/NavBar\.tsx$/.test(rel.replace(/\\/g, '/'))
  if (/\btitleSwitch\b|\bactiveTitleIndex\b|\bonActiveNav\b/.test(c)) {
    const usesSharedTabs = isNavBar && /<SegmentedTabs(?=[\s/>])/.test(c)
    if (!usesSharedTabs) {
      problems.push(`S12 NavBar 手写标题切换残留: ${rel}(改用唯一分段页签组件 SegmentedTabs)`)
    }
  }
  if (/\bborder-b-2\b[^\n]*\bborder-cta\b|\bborder-cta\b[^\n]*\bborder-b-2\b/.test(c)) {
    problems.push(`S12 手写下划线页签残留: ${rel}(页面级互斥切换改用 SegmentedTabs)`)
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
