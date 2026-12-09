// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 容器底色分层守门(blocking)。
 *
 * 背景(2026-12-09 用户报「各个区域容器背景色跟页底色冲突且不一致,内部很多容器应该是透明的」):
 * RN 页面底色来自导航器 sceneStyle = surface.bg,但端内 245 处容器自己又刷 surface.light
 * (浅色 #FFFFFF / 深色 #262626),而 surface.card 是 #FFFFFF / #1A1A1A —— 于是同一页里
 * 一半容器"浮起"(比页底亮)、一半"下沉"(比页底暗),深色下 surface.light 与页底 #242424
 * 只差 2 阶,卡片直接融进背景。根因是 surface.light 被当容器底用:它是「品牌底上的对比白字」
 * 档,不是容器档。
 *
 * 四层契约(唯一写法,改档只能改 tokens.css → sync-rn-tokens.mjs 派生):
 *   L0 页面底   = surface.bg(导航器已画,页面根容器只允许这一个)
 *   L1 区域容器 = 不画底(透明,靠页底);要分组用间距/标题,不堆色块
 *   L2 卡片/面板/弹层/表单块 = surface.card
 *   L3 卡片内次级条/输入框 = surface.inputBg;小块标签/头像底 = surface.muted
 *
 * 判据:
 *   R1(blocking)`backgroundColor: *.surface.light` —— 硬编码浅色容器,两态恒亮,
 *      深色下融进页底。确属控件(开关滑块/分段抬起滑块/页头高光线)才可用行内
 *      `surface-light-ok: <原因>` 豁免,作用域 = 所在 style 块。
 *      悬浮控件不在 R1 射程内:`position: 'absolute'` 的块是压在图片/地图/画布上的浮层,
 *      本来就该在两态都读得出(不是"页面里的一块区域"),用页底色反而会糊进底图。
 *   R2(warn)`backgroundColor: *.surface.bg` 落在 card/panel/box/sheet 等卡片键上 ——
 *      与页底同色 = 卡片不可见。只报数不拦(存量已在 2026-12-09 清理,防回潮用 warn 提醒)。
 *
 * 用法:
 *   node scripts/check-rn-surface-layers.mjs            # 判仓库
 *   node scripts/check-rn-surface-layers.mjs --verbose  # 附命中明细
 *   node scripts/check-rn-surface-layers.mjs --self-test
 */

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { selectFace, listFaceFiles, catBatch } from './lib/face-reader.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')

const TOKEN = '(?:tk|tokens|baseTokens|lightTokens|darkTokens|theme|t)'
const LIGHT_BG_RE = new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.light\\b`)
const BG_BG_RE = new RegExp(`backgroundColor\\s*:\\s*${TOKEN}\\.surface\\.bg\\b`)
const WAIVER_RE = /surface-light-ok\s*:/
/** 悬浮控件判据:绝对定位块压在图片/地图/画布上,不是页面里的"区域",不归 R1 管 */
const FLOATING_RE = /position\s*:\s*['"]absolute['"]/

/** 卡片类键:落在这些键上的 surface.bg = 与页底同色卡片 */
const CARD_KEY_RE =
  /^(card|cards|panel|box|sheet|item|tile|productCard|pkgCard|reminderCard|statCard|metaCard|infoCard|infoBox|summaryCard|listCard|section|sectionCard|modalContent|modalPanel|entryCard|introCard|inviteCard|statsCard|itemCard|questionCard|sheetContentBox|contributionBox)$/

/**
 * 抽取 style 块:两种写法都认
 *   key: { ... }                      (StyleSheet.create)
 *   key: (args) => ({ ... })          (共享组件的函数式样式,外壳是 CSSProperties)
 */
export function extractStyleBlocks(src) {
  const lines = src.split('\n')
  const blocks = []
  const braceForm = /^\s*([A-Za-z0-9_$]+)\s*:\s*\{\s*(.*)$/
  const fnForm = /^\s*([A-Za-z0-9_$]+)\s*:\s*\([^)]*\)\s*:\s*[^=]*=>\s*\(\{\s*$/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(braceForm) || lines[i].match(fnForm)
    if (!m) continue
    let depth = 0
    let text = ''
    for (let k = i; k < lines.length && k < i + 40; k++) {
      text += (k === i ? '' : '\n') + lines[k]
      for (const ch of lines[k]) {
        if (ch === '{') depth++
        else if (ch === '}') depth--
      }
      if (depth <= 0) break
    }
    blocks.push({ key: m[1], line: i + 1, text, prefix: i > 0 ? lines[i - 1] : '' })
  }
  return blocks
}

export function judgeSource(src) {
  const blocking = []
  const warn = []
  for (const block of extractStyleBlocks(src)) {
    // 豁免标记允许写在样式块内,或紧邻样式键上一行(单行样式的注释位)
    const waived = WAIVER_RE.test(block.text) || WAIVER_RE.test(block.prefix || '')
    // 悬浮控件(绝对定位浮层)不是"页面里的区域",不归 R1 管
    const floating = FLOATING_RE.test(block.text)
    if (LIGHT_BG_RE.test(block.text) && !waived && !floating) {
      blocking.push({ line: block.line, key: block.key, rule: 'R1', detail: 'surface.light 作容器底' })
    }
    if (BG_BG_RE.test(block.text) && CARD_KEY_RE.test(block.key)) {
      warn.push({ line: block.line, key: block.key, rule: 'R2', detail: '卡片键用页底色,与页底同色不可见' })
    }
  }
  return { blocking, warn }
}

function selfTest() {
  const cases = [
    ['card: { backgroundColor: tk.surface.light },', 1, 0],
    ['card: { backgroundColor: tk.surface.card },', 0, 0],
    ['thumb: { backgroundColor: tk.surface.light }, // surface-light-ok: 开关滑块', 0, 0],
    ['card: { backgroundColor: tk.surface.bg },', 0, 1],
    ['container: { flex: 1, backgroundColor: tk.surface.bg },', 0, 0],
    ['dialog: (tk: AppThemeTokens): CSSProperties => ({\n  backgroundColor: tk.surface.light,\n}),', 1, 0],
    ["close: { position: 'absolute', backgroundColor: tk.surface.light },", 0, 0],
  ]
  let failed = 0
  for (const [src, expectBlock, expectWarn] of cases) {
    const { blocking, warn } = judgeSource(src)
    const ok = blocking.length === expectBlock && warn.length === expectWarn
    if (!ok) {
      failed++
      console.log(`[self-test] 失败: ${JSON.stringify(src)} 期望 blocking=${expectBlock} warn=${expectWarn} 实际 blocking=${blocking.length} warn=${warn.length}`)
    }
  }
  console.log(failed === 0 ? `[self-test] 通过 ${cases.length} 例` : `[self-test] 失败 ${failed} 例`)
  process.exit(failed === 0 ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const verbose = argv.includes('--verbose')

  // 判面层取材:--staged 判索引、--worktree 判磁盘、默认判 HEAD(worktree 只作逃生舱)。
  const picked = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`[rn-surface-layers] 未判定:${picked.error}`)
    process.exit(2)
  }
  const face = picked.face

  let files
  try {
    files = listFaceFiles(repoRoot, face, { paths: ['packages/app/src', 'apps/mobile-rn/src'] })
      .filter((p) => /\.(ts|tsx)$/.test(p))
      .filter((p) => !p.includes('/__tests__/') && !p.includes('/node_modules/') && !p.includes('/dist/'))
  } catch (e) {
    console.error(`[rn-surface-layers] 未判定:判定面文件清单取不到(${String(e?.message || e).split('\n')[0]})`)
    process.exit(2)
  }

  let cache = null
  if (face !== 'worktree') {
    const prefix = face === 'staged' ? ':' : 'HEAD:'
    try {
      cache = catBatch(repoRoot, files.map((p) => prefix + p), { timeout: 120000 })
    } catch (e) {
      console.error(`[rn-surface-layers] 未判定:判定面 blob 一次批量预取失败(${String(e?.message || e).split('\n')[0]})`)
      process.exit(2)
    }
  }
  const readAt = (rel) => {
    if (face === 'worktree') {
      try {
        return fs.readFileSync(path.join(repoRoot, rel), 'utf8')
      } catch {
        return null
      }
    }
    return cache.get((face === 'staged' ? ':' : 'HEAD:') + rel) ?? null
  }

  const blocking = []
  const warns = []
  for (const rel of files) {
    const src = readAt(rel)
    if (src === null) continue
    const { blocking: b, warn: w } = judgeSource(src)
    for (const item of b) blocking.push({ file: rel, ...item })
    for (const item of w) warns.push({ file: rel, ...item })
  }

  if (blocking.length === 0) {
    console.log(`[rn-surface-layers] R1 通过:0 处容器用 surface.light 作底(${files.length} 个文件)`)
  } else {
    console.log(`[rn-surface-layers] R1 红:${blocking.length} 处容器用 surface.light 作底`)
    for (const item of blocking) console.log(`  ${item.file}:${item.line} [${item.key}] ${item.detail}`)
  }
  if (warns.length > 0) {
    console.log(`[rn-surface-layers] R2 提醒:${warns.length} 处卡片键用 surface.bg 作底(与页底同色)`)
    if (verbose) for (const item of warns) console.log(`  ${item.file}:${item.line} [${item.key}] ${item.detail}`)
  }
  process.exit(blocking.length === 0 ? 0 : 1)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
