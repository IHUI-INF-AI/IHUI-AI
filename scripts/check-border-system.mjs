#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-border-system.mjs — 描边体系白名单守门(2026-11-15 立;2026-12-19 单层化定稿:只留 7 线型 + 三档宽度)
 *
 * 集成位置: scripts/guardian-runner.mjs 第 **323** 项(blocking)
 *
 * 单一真相源(2026-12-19 单层化:全端只有一套描边词汇,不再分「页面线型 / 组件颜色角色」):
 *   - 7 线型: packages/design-tokens/src/styles/tokens.css 的 --color-line-*
 *     (divider / container / container-strong / inverse / focus / selected / danger),亮/暗两档各直写色值;
 *     alpha 线型 4 个(divider/container/container-strong/inverse)只允许 rgba(),
 *     不透明线型 3 个(focus/selected/danger)允许 #rrggbb / rgb() / rgba();
 *     旧第二套颜色角色 --color-stroke-* / tokens.stroke.* / *-stroke-<role> 已全量删除,禁回潮。
 *   - 宽度三档: packages/design-tokens/src/stroke.ts 的 STROKE_WIDTH(hairline 0.5 / base 1 / emphasis 2)
 *   - 分层: L1 区域容器无框(靠间距/底色分区)、L2 卡片无框(bg-card + 圆角)、L3 浮层/弹层/控件 1px container
 *     (强调 container-strong)、最轻线 divider(默认单边分隔;小徽章/标签可 1px 轻边界,禁止区域/卡片四边框)、
 *     inverse 反色表面、交互态 focus(2px 墨线)/selected(与 focus 叠加时以 focus 为准,不叠双圈)、错误控件态 danger。
 *
 * 判据(白名单制,不在名单内一律判红):
 *   R1  token 源头:7 线型在亮/暗两档都齐且直写色值;alpha 4 个只允许 rgba(),不透明 3 个允许 hex/rgb/rgba;
 *       禁止 var() 转指别的色板;禁止再定义 --color-stroke-*。
 *   R2  历史命名全量清零:--color-stroke-* / *-stroke-<role> 工具类 / RN tokens.stroke.* / RnStrokeTokens;
 *       旧别名 border-border / border-input / border-ring / border-light / border-master-* / field 等同样禁入。
 *   R3  描边只认 7 线型:全端只认 *-line-<role>(divider/container/container-strong/inverse/focus/selected/danger,
 *       契约表 packages/design-tokens/src/line-roles.ts);禁止原始调色板、主色/前景/背景类、任意值颜色
 *       border-[#...]/ring-[var(...)];CSS 描边值的 var() 只能是 --color-line-*;禁止裸色值。
 *   R4  宽度只认三档:Web/Tailwind 只允许默认 border / border-0 / border-2 与小程序 hero 显式 2rpx/4rpx;
 *       CSS 只允许 0 / 0.5px / 1px / 2px / 1rpx / 2rpx / 4rpx;RN/borderWidth 只允许 STROKE_WIDTH.*、
 *       共享规格里 AST 证实静态派生自 STROKE_WIDTH 三档的 <SPEC>.<path>.borderWidth 或 0
 *       (小程序内联 1rpx/2rpx/4rpx/rpx(2)/rpx(4));ring 宽度只允许 0/1/2。
 *   R5  四张线型表齐全且只含 7 线型:tokens.css / tailwind-preset.ts / rn-tokens.ts / token-registry.ts
 *       都必须含 7 个 line 键;多出未登记键或回潮第二套 stroke 表同样判红;
 *       stroke.ts 必须导出三档宽度与小程序 rpx 换算。
 *   R6  所有线型一律禁叠 /N:要更淡用 divider,不要调透明度;要边界取原值。
 *   R7  描边豁免机制已废除:旧行内 stroke-exempt / border-width-exempt 与文件级 stroke-exempt-file 不再生效,
 *       任何残留一律判红;文档/图表/主题色板/装饰几何改由 AST 结构识别,不靠注释或文件白名单放行。
 *   R8  区域容器禁四边描边(L1 区域容器 / L2 卡片无框,全部 7 线型):结构标签(div/section/
 *       article/aside/header/footer/main/nav/form/fieldset/ul/ol/dl/figure/details)的 className 同时出现
 *       「四边 border + 任意 border-line-<role>」即判区域框违规(含无圆角/无内边距/虚线框)。
 *       浮层(absolute/fixed/bg-popover)、交互控件(tabIndex/contentEditable/cursor-pointer/hover·focus
 *       边框/ring-line/扩展 role)、加载 Spinner(animate-spin)、条件分支描边除外。
 *       合规出路 = `<Section>`(L1 区域唯一载体:透明无框,或 surface="muted" 给底不给线;
 *       两端薄壳 ui-react/section.tsx、rn-app/Section.tsx,几何单源 @ihui/shared/ui/section-spec)。
 *       差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R9  输入壳内控件禁双描边(2026-12-18 立,2026-12-19 扩):外壳只要带 focus-within 的 border/ring/outline/shadow
 *       聚焦态(含 .ai-input-shell 或 has-[…focus…] 描边壳)就按输入壳识别,不再只认同时带 border 的壳。内嵌的
 *       Input/Textarea/NativeSelect/input/textarea/select 若未由 InputShell/InputShellProvider 托管,必须同时
 *       具备 border-0 与聚焦轮廓关闭(裸 outline-none/hidden 或 focus(-visible):outline-none/hidden/0),
 *       否则即「外壳一圈 + 控件默认聚焦环又一圈」双圈回归。差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R10 静态区域壳 CSS 禁回潮(2026-12-18 立):globals.css 的 .table-shell 与 surfaces.css 的
 *       .shell-page-fallback 基础规则禁止出现非零 border 声明(静态壳靠圆角/底色/间距分层,不画四边描边)。
 *   R11 RN 静息卡面禁描边(2026-12-18 立,全部 7 线型):RN 样式对象同时含 backgroundColor 为 surface.card、
 *       borderWidth: STROKE_WIDTH.* 与静态 borderColor(*.line.<role>)即判手写卡面回潮;
 *       浮层/弹层/停靠条/可点击控件/选择态(条件 borderColor)除外。
 *       差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R13 页面层手写输入控件禁自带描边(2026-12-18 立;2026-12-19 起解析局部/导入常量与 cn/模板表达式类名):页面/业务层裸 <input>/<textarea>/<select>
 *       的 className 同时带 border 与 border-line-* ⇒ 绕过共享 Input/InputShell 自绘边框。
 *       checkbox/radio/file/hidden/range/color/submit 等非文本控件、sr-only、border-0 除外。差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R14 7 线型封闭词表(2026-12-19 李总拍板):7 线型是终态,不扩也不砍;任何未知
 *       --color-line-<role> / tokens.line.<key> / 非 border·ring·outline 的 *-line-<role>
 *       工具类(bg/text/divide/fill/stroke 等)以及 token-registry 多出的线型条目一律判红。
 *       确需新增第 8 个线型,必须先证明现有 7 个无法表达并同批更新契约表、tokens.css、
 *       tailwind-preset / rn-tokens / token-registry 与本守门白名单+测试。
 *
 * 用法: node scripts/check-border-system.mjs [--staged] [--worktree] [--self-test]
 * 退出: 0 通过 / 1 违规 / 2 无法判定
 */
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'
import { catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'
import { makeViolationPusher } from './lib/script-utils.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')

if (process.env.HUSKY_SKIP_BORDER_SYSTEM === '1') {
  console.log(
    '[check-border-system] HUSKY_SKIP_BORDER_SYSTEM=1 ⇒ 跳过(应急放行,提交信息须写明责任归属)',
  )
  process.exit(0)
}

/** 7 线型(2026-12-19 单层化定稿,全端唯一描边词汇;契约表 = packages/design-tokens/src/line-roles.ts)。
 *  用途只有 5 个(divider/container/focus/selected/danger);container-strong 是 container 的状态变体,
 *  inverse 是深色表面的上下文,两者都不新增语义。本文件顶上的名单只是取用拷贝,单一真相在契约表。 */
const LINE_ROLES = [
  'divider',
  'container',
  'container-strong',
  'inverse',
  'focus',
  'selected',
  'danger',
]
const LINE_ROLE_SET = new Set(LINE_ROLES)
/** 页面/业务层:只许 line 线型(R13 判面)。 */
const PAGE_LAYER = /^(?:apps\/(?:web|extension|mobile-rn)|packages\/app)\//
/** alpha 线型 4 个(必须 rgba());不透明 3 个(focus/selected/danger)允许 hex/rgb/rgba。 */
const ALPHA_ROLES = new Set(['divider', 'container', 'container-strong', 'inverse'])
const roleKeyOf = (role) => role.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
const RN_KEY_TO_ROLE = new Map(LINE_ROLES.map((r) => [roleKeyOf(r), r]))
/** R14 非 border/ring/outline 的 7 线型工具类(bg/text/divide/fill/stroke 等)也同属封闭词表。 */
const OTHER_LINE_UTIL =
  /(?<![A-Za-z0-9_-])(?:bg|text|divide|fill|stroke|from|via|to|placeholder|decoration|caret|accent|shadow)-line-([a-z][a-z0-9-]*)(?:\/[\d.]+)?/g
/** 返回一行源码里不在 7 线型封闭词表内的线型引用(变量 / RN token / 工具类),去重。 */
function unknownLineRoleHits(text) {
  const hits = []
  for (const m of text.matchAll(/--color-line-([a-z][a-z0-9-]*)/g)) {
    if (!LINE_ROLE_SET.has(m[1])) hits.push(`--color-line-${m[1]}`)
  }
  for (const m of text.matchAll(
    /\b(?:tokens|tk|tone|rnTokens|rnLightTokens|rnDarkTokens)\.line\.([A-Za-z][A-Za-z0-9]*)/g,
  )) {
    if (!RN_KEY_TO_ROLE.has(m[1])) hits.push(`line.${m[1]}`)
  }
  for (const m of text.matchAll(OTHER_LINE_UTIL)) {
    if (!LINE_ROLE_SET.has(m[1])) hits.push(`${m[0].replace(/\/[\d.]+$/, '')}`)
  }
  return [...new Set(hits)]
}
if (process.argv.includes('--self-test')) {
  const fail = []
  const expect = (name, actual, expected) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      fail.push(`${name}: got ${JSON.stringify(actual)} want ${JSON.stringify(expected)}`)
    }
  }
  expect(
    '7 线型合法引用',
    unknownLineRoleHits(
      'border-line-divider bg-line-container text-line-selected tokens.line.containerStrong tone.line.container var(--color-line-focus)',
    ),
    [],
  )
  expect('未知工具类', unknownLineRoleHits('bg-line-ghost'), ['bg-line-ghost'])
  expect('未知 CSS 变量', unknownLineRoleHits('--color-line-ghost: #fff'), ['--color-line-ghost'])
  expect('未知 RN token', unknownLineRoleHits('borderColor: tk.line.ghost'), ['line.ghost'])
  expect('未知 tone token', unknownLineRoleHits('borderColor: tone.line.ghost'), ['line.ghost'])
  expect('outline 不误报', unknownLineRoleHits('outline-line-focus'), [])
  expect(
    '旧描边豁免标记识别',
    /(?:stroke-exempt(?:-file)?|border-width-exempt)\s*:/.test(
      'borderColor: x // stroke-exempt: old',
    ),
    true,
  )
  expect(
    '图表配置结构识别',
    nonHostLineSet(
      'chart.ts',
      `const o = {\n  tooltip: { borderColor: colors.tooltipBorder },\n  xAxis: {},\n}`,
    ).has(2),
    true,
  )
  expect(
    '主题色板数据识别',
    nonHostLineSet(
      'theme.ts',
      `const p = {\n  bgColor: '#fff',\n  textColor: '#111',\n  borderColor: '#eee',\n}`,
    ).has(4),
    true,
  )
  expect(
    '宿主 UI 主题样式不被结构跳过',
    nonHostLineSet(
      'ui.tsx',
      `const s = {\n  backgroundColor: tk.surface.card,\n  borderColor: tk.line.divider,\n}`,
    ).size,
    0,
  )
  expect(
    '独立文档模板识别',
    nonHostLineSet(
      'doc.ts',
      `const css = \`\n${'x'.repeat(401)}\n.card{border:1px solid #000}\n\``,
    ).has(3),
    true,
  )
  if (fail.length) {
    console.error(`[check-border-system] self-test 失败:\n  ${fail.join('\n  ')}`)
    process.exit(1)
  }
  console.log('[check-border-system] ✅ self-test 11/11 通过(7 线型封闭词表 + 结构识别)')
  process.exit(0)
}

const picked = selectFace({
  staged: process.argv.includes('--staged'),
  worktree: process.argv.includes('--worktree'),
  def: 'worktree',
})
if (picked.error) {
  console.error(`[check-border-system] ⏭ 未判定:${picked.error}`)
  process.exit(2)
}
/** 判定面:--staged ⇒ 索引 blob;缺省 / --worktree ⇒ 工作树(与本门原语义一致) */
const face = picked.face
const isStaged = face === 'staged'
const LEGACY_VAR =
  /--color-(?:stroke-[a-z-]+|border-medium|border-light|border|input|ring)(?![\w-])/
const LEGACY_CLASS =
  /^(?:border-(?:border|input|ring|border-medium|border-light|master-[a-z-]+)|ring-(?:ring|border|border-medium|master-[a-z-]+)|outline-(?:border|input|ring|master-[a-z-]+))(?:\/[\d.]+)?$/
/** 全工具前缀的旧描边颜色类(防回潮,含带变体前缀与透明度后缀的写法) */
const LEGACY_UTIL =
  /(?<![A-Za-z0-9_/.$\-])(?:[A-Za-z0-9_\-\[\]&=>~*+.%#]+:)*!?(?:bg|text|fill|stroke|divide|placeholder|decoration|from|via|to|shadow|caret|accent|outline|ring|border(?:-[trblxyse])?)-(?:border|input|ring|border-medium|border-light)(?:\/[\d.]+)?(?![A-Za-z0-9_-])/
/** 第二套 stroke 颜色角色已删除(2026-12-19 单层化):任何 *-stroke-<role> 工具类一律禁回潮 */
const LEGACY_STROKE_UTIL =
  /(?<![A-Za-z0-9_/.$\-])(?:[A-Za-z0-9_\-\[\]&=>~*+.%#]+:)*!?(?:bg|text|fill|stroke|divide|placeholder|decoration|from|via|to|shadow|caret|accent|outline|ring|border(?:-[trxytrblse])?)-(?:stroke-(?:subtle|default|strong|inverse|focus|selected|danger|field))(?:\/[\d.]+)?(?![A-Za-z0-9_-])/
/** RN/TS 侧旧 stroke 表引用:stroke.<role> 点访问、strokeField、RnStrokeTokens 类型 */
const LEGACY_STROKE_RN =
  /\b(?:tokens|tk|tone)\.stroke\b|\bstroke\??\.(?:subtle|default|strong|inverse|focus|selected|danger|field)\b|\bstrokeField\b|\bRnStrokeTokens\b/
const SCAN_ROOTS = [
  'apps/web/src',
  'apps/web/app',
  'apps/extension/entrypoints',
  'apps/miniapp-taro/src',
  'apps/mobile-rn/src',
  'packages/ui-react/src',
  'packages/ui-native/src',
  'packages/app/src',
  'packages/shared/src',
]
const EXT = /\.(tsx|ts|jsx|js|css|scss)$/
const SKIP = /(?:^|[\\/])(?:node_modules|dist|build|\.next[^\\/]*|\.output|tests?|__tests__)\b/
const CSS_DECL =
  /(?:^|[\s;'".`{])(border(?:-(?:top|right|bottom|left|color|width|inline|block))?)\s*:\s*([^;}"'`\n]+)/g
const COLOR_PROP = /\b(border(?:Top|Right|Bottom|Left|Start|End)?Color)\s*:\s*([^,}\n]+)/g
const WIDTH_PROP = /\b(border(?:Top|Right|Bottom|Left|Start|End)?Width)\s*:\s*([^,}\n]+)/g
const ALLOWED_CSS_WIDTHS = new Set(['0', '0.5px', '1px', '2px', '1rpx', '2rpx', '4rpx'])
const RAW_COLOR_NAMES =
  /\b(?:white|black|red|blue|green|yellow|orange|purple|violet|amber|emerald|rose|slate|gray|grey|zinc|neutral|stone|teal|cyan|indigo|pink|fuchsia|lime|sky|primary|brand|destructive|foreground|muted|accent|border|input|ring|card|background|popover|secondary|info|success|warning|danger)\b/i
const STRUCTURAL_BORDER = new Set([
  'border',
  'border-0',
  'border-2',
  'border-solid',
  'border-dashed',
  'border-dotted',
  'border-double',
  'border-hidden',
  'border-none',
  'border-transparent',
  'border-visible',
  'border-collapse',
  'border-separate',
  'border-box',
])
const STRUCTURAL_OUTLINE = new Set([
  'outline',
  'outline-none',
  'outline-hidden',
  'outline-solid',
  'outline-dashed',
  'outline-dotted',
  'outline-double',
  'outline-0',
  'outline-1',
  'outline-2',
  'outline-transparent',
])
/** 旧描边豁免标记已废除:出现即判红且绝不产生跳过效果。 */
const OLD_EXEMPT_RE = /(?:stroke-exempt(?:-file)?|border-width-exempt)\s*:/
const INLINE_VALUE_ALLOW =
  /STROKE_WIDTH|stroke|Stroke|masterGoldLine|VIP_GOLD|wrapFocusInk|FOCUS_INK_BORDER|inputBorder|primaryColor|transparent|currentColor|none|inherit|string\b|number\b|ColorValue|^\s*$/

/**
 * 本门读仓库内容的**唯一**出口:按判定面走取材层(与守门 70/77/83 同口径)。
 * 取不到(该面没有这份 blob)⇒ null,调用方判 exit 2;派生失败 ⇒ 当场 exit 2,不回落另一面。
 */
let stagedBlobCache = null

// HEAD 基线里的旧 stroke 命名归一化为 7 线型语义，供 R8/R9/R11/R13 棘轮对锚(改名不算新增)
function normalizeHeadStroke(src) {
  if (!src) return src
  const roleMap = {
    subtle: 'divider',
    default: 'container',
    strong: 'container-strong',
    inverse: 'inverse',
    focus: 'focus',
    selected: 'selected',
    danger: 'danger',
  }
  return src
    .replace(
      /\b(border|ring|outline)-stroke-(subtle|default|strong|inverse|focus|selected|danger)\b/g,
      (_, p, r) => `${p}-line-${roleMap[r]}`,
    )
    .replace(
      /\.stroke\.(subtle|default|strong|inverse|focus|selected|danger)\b/g,
      (_, r) => `.line.${roleMap[r].replace(/-([a-z])/g, (_, c) => c.toUpperCase())}`,
    )
}

function readBlob(rel) {
  try {
    if (face === 'worktree') return readWorktreeFile(ROOT, rel)
    if (face === 'staged' && stagedBlobCache && stagedBlobCache.has(rel)) {
      return stagedBlobCache.get(rel)
    }
    const spec = face === 'head' ? `HEAD:${rel}` : `:${rel}`
    return catBatch(ROOT, [spec]).get(spec) ?? null
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:${face} 面取不到 ${rel}(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
}

let cachedList = null

function listFiles() {
  if (cachedList) return cachedList
  const files = []
  const walk = (rel) => {
    const abs = path.join(ROOT, rel)
    if (!fs.existsSync(abs)) return
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const child = `${rel}/${e.name}`
      if (SKIP.test(child)) continue
      if (e.isDirectory()) walk(child)
      else if (EXT.test(e.name) && !/\.(test|spec)\.[cm]?[jt]sx?$/.test(e.name)) files.push(child)
    }
  }
  for (const r of SCAN_ROOTS) walk(r)
  cachedList = files
  return cachedList
}

// 共享设计规格(如 master-composer-spec.ts)里的 borderWidth 若经 AST 证实静态派生自
// STROKE_WIDTH 三档(2026-12-18 总管输入卡 shared spec 迁移),消费端读取
// <SPEC>.<path>.borderWidth 仍属同一条单一真相链,视同直接写 STROKE_WIDTH.*;
// 规格里出现非 token 宽度、或消费端再做拼接/运算/未知别名时,仍按 R4 判红。
const STROKE_WIDTH_TIERS = new Set(['hairline', 'base', 'emphasis'])
const SAFE_SPEC_FILES = [
  { rel: 'packages/shared/src/ui/master-composer-spec.ts', exportName: 'MASTER_COMPOSER_SPEC' },
]
const safeSpecWidthPathsCache = new Map()
function safeWidthPathsOfSpec({ rel, exportName }) {
  if (safeSpecWidthPathsCache.has(exportName)) return safeSpecWidthPathsCache.get(exportName)
  const out = new Set()
  try {
    const src = readBlob(rel)
    if (src) {
      const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
      const unwrapExpr = (node) => {
        let cur = node
        while (
          cur &&
          (ts.isParenthesizedExpression(cur) ||
            ts.isAsExpression(cur) ||
            (typeof ts.isSatisfiesExpression === 'function' && ts.isSatisfiesExpression(cur)))
        ) {
          cur = cur.expression
        }
        return cur
      }
      const propKey = (name) => {
        if (!name) return null
        if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
          return name.text
        return null
      }
      const walk = (node, prefix) => {
        const expr = unwrapExpr(node)
        if (!expr || !ts.isObjectLiteralExpression(expr)) return
        for (const prop of expr.properties) {
          if (!ts.isPropertyAssignment(prop)) continue
          const key = propKey(prop.name)
          if (!key) continue
          const full = prefix ? `${prefix}.${key}` : key
          const value = unwrapExpr(prop.initializer)
          if (key === 'borderWidth') {
            if (
              value &&
              ts.isPropertyAccessExpression(value) &&
              ts.isIdentifier(value.expression) &&
              value.expression.text === 'STROKE_WIDTH' &&
              ts.isIdentifier(value.name) &&
              STROKE_WIDTH_TIERS.has(value.name.text)
            ) {
              out.add(full)
            }
            continue
          }
          walk(value, full)
        }
      }
      for (const st of sf.statements) {
        if (!ts.isVariableStatement(st)) continue
        for (const decl of st.declarationList.declarations) {
          if (ts.isIdentifier(decl.name) && decl.name.text === exportName && decl.initializer) {
            walk(decl.initializer, '')
          }
        }
      }
    }
  } catch {
    // 取不到/解析失败 ⇒ 不纳入放行集合;消费端引用会继续按 R4 动态宽度判红
  }
  safeSpecWidthPathsCache.set(exportName, out)
  return out
}
function localSpecAliases(rawSrc) {
  const aliases = new Map()
  for (const m of rawSrc.matchAll(
    /^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(MASTER_COMPOSER_SPEC(?:\.[A-Za-z_$][\w$]*)*)\s*(?:as\s+const\s*)?;?\s*$/gm,
  )) {
    aliases.set(m[1], m[2])
  }
  return aliases
}
function isVerifiedSpecWidth(value, aliases) {
  const m = /^([A-Za-z_$][\w$]*)((?:\.[A-Za-z_$][\w$]*)+)$/.exec(value.trim())
  if (!m) return false
  const [, head, tail] = m
  const root = head === 'MASTER_COMPOSER_SPEC' ? head : aliases.get(head)
  if (!root || (root !== 'MASTER_COMPOSER_SPEC' && !root.startsWith('MASTER_COMPOSER_SPEC.'))) {
    return false
  }
  const dotted = root + tail
  const parts = dotted.split('.')
  if (parts[0] !== 'MASTER_COMPOSER_SPEC' || parts[parts.length - 1] !== 'borderWidth') {
    return false
  }
  const spec = SAFE_SPEC_FILES.find((s) => s.exportName === parts[0])
  if (!spec) return false
  return safeWidthPathsOfSpec(spec).has(parts.slice(1).join('.'))
}

const violations = []
const add = makeViolationPusher(violations)
function stripComments(src, css) {
  const out = []
  let i = 0
  let state = null
  while (i < src.length) {
    const c = src[i]
    const n = src[i + 1]
    if (state === 'block') {
      if (c === '*' && n === '/') {
        state = null
        out.push(' ', ' ')
        i += 2
      } else {
        out.push(c === '\n' ? '\n' : ' ')
        i++
      }
      continue
    }
    if (state === 'line') {
      if (c === '\n') {
        state = null
        out.push('\n')
      } else out.push(' ')
      i++
      continue
    }
    if (state === 'single' || state === 'double' || state === 'template') {
      out.push(c)
      if (c === '\\') {
        out.push(n ?? '')
        i += 2
        continue
      }
      if (
        (state === 'single' && c === "'") ||
        (state === 'double' && c === '"') ||
        (state === 'template' && c === '`')
      )
        state = null
      i++
      continue
    }
    if (!css && c === '/' && n === '/') {
      state = 'line'
      out.push('  ')
      i += 2
      continue
    }
    if (c === '/' && n === '*') {
      state = 'block'
      out.push('  ')
      i += 2
      continue
    }
    if (!css && (c === "'" || c === '"' || c === '`')) {
      state = c === "'" ? 'single' : c === '"' ? 'double' : 'template'
      out.push(c)
      i++
      continue
    }
    if (css && (c === "'" || c === '"')) {
      state = c === "'" ? 'single' : 'double'
      out.push(c)
      i++
      continue
    }
    out.push(c)
    i++
  }
  return out.join('')
}

/**
 * 非宿主界面描边结构识别(2026-12-31 第121批):不靠注释/文件白名单,按 AST 语义证据
 * 区分「文档内联样式 / 图表配置 / 主题色板数据 / 内容配色对象 / 几何图形 / 品牌装饰皮」。
 * 这些结构内的 border 属性不属于宿主 UI 容器描边,不套 7 线型词汇;其余宿主 UI 一律照判。
 */
function nonHostLineSet(rel, src) {
  const out = new Set()
  if (!/\.(?:tsx?|jsx?)$/.test(rel)) return out
  let sf
  try {
    const kind = /\.(?:tsx|jsx)$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind)
  } catch {
    return out
  }
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1
  const markNode = (node) => {
    if (!node) return
    for (let l = lineOf(node.getStart(sf)); l <= lineOf(node.getEnd()); l++) out.add(l)
  }
  const unwrap = (n) => {
    let cur = n
    while (
      cur &&
      (ts.isParenthesizedExpression(cur) ||
        ts.isAsExpression(cur) ||
        (typeof ts.isSatisfiesExpression === 'function' && ts.isSatisfiesExpression(cur)))
    ) {
      cur = cur.expression
    }
    return cur
  }
  const propKey = (name) => {
    if (!name) return null
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
      return name.text
    return null
  }
  const propMap = (node) => {
    const map = new Map()
    for (const p of node.properties) {
      if (!ts.isPropertyAssignment(p)) continue
      const k = propKey(p.name)
      if (k) map.set(k, p)
    }
    return map
  }
  const rootIdent = (n) => {
    const cur = unwrap(n)
    if (!cur) return null
    if (ts.isIdentifier(cur)) return cur.text
    if (ts.isPropertyAccessExpression(cur)) return rootIdent(cur.expression)
    return null
  }
  const collectBorderProps = (node) => {
    const list = []
    const walk = (n) => {
      if (ts.isPropertyAssignment(n) && propKey(n.name) === 'borderColor') list.push(n)
      ts.forEachChild(n, walk)
    }
    ts.forEachChild(node, walk)
    return list
  }
  const GENERIC_TOKEN_ROOTS = new Set([
    'tk',
    'tokens',
    'rnTokens',
    'rnLightTokens',
    'rnDarkTokens',
    'theme',
  ])
  const visit = (node) => {
    if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const text = node.getText(sf)
      if (
        text.length > 400 &&
        /<!DOCTYPE|<style\b|--rp-|\bstyle="|(?:^|\n)\s*\.[a-z][\w-]*\s*\{/.test(text)
      ) {
        markNode(node)
        return
      }
    }
    if (ts.isObjectLiteralExpression(node)) {
      const props = propMap(node)
      // ECharts 等数据可视化配置对象(tooltip + 坐标轴/系列):非 UI 容器描边
      if (
        props.has('tooltip') &&
        (props.has('xAxis') || props.has('yAxis') || props.has('series'))
      ) {
        markNode(node)
        return
      }
      // 文档/表格单元格数据模型(borderWidthPt 伴随 borderColor)
      if (props.has('borderWidthPt') && props.has('borderColor')) {
        markNode(props.get('borderColor'))
      }
      // 主题色板配置数据对象(baseColor/accentColor/bgColor/textColor/borderColor)
      let paletteKeys = 0
      for (const k of props.keys()) {
        if (/^(?:base|accent|bg|text|border)Color$/.test(k)) paletteKeys++
      }
      if (paletteKeys >= 2) {
        markNode(node)
        return
      }
      const bc = props.get('borderColor')
      if (bc) {
        // 同一配色对象的背景/前景/描边同源(主题实时预览、PPTX 形状色调、滑轨插画色板)
        const bcRoot = rootIdent(bc.initializer)
        if (bcRoot && !GENERIC_TOKEN_ROOTS.has(bcRoot)) {
          let sameRoot = false
          for (const k of ['backgroundColor', 'color']) {
            const sibling = props.get(k)
            if (sibling && rootIdent(sibling.initializer) === bcRoot) sameRoot = true
          }
          if (sameRoot) {
            markNode(bc)
            if (props.has('borderWidth')) markNode(props.get('borderWidth'))
          }
        }
        // 品牌暖金徽章/装饰皮:描边与底色同取会员金色 token
        const btxt = bc.initializer.getText(sf)
        const bg = props.get('backgroundColor')
        const bgtxt = bg ? bg.initializer.getText(sf) : ''
        if (/(?:vip\.gold|\bGOLD\b)/.test(btxt) && /(?:vip\.gold|\bGOLD\b)/.test(bgtxt)) {
          markNode(bc)
        }
        // 相机取景框:固定浅色强调线 + hero 圆角且无底色(非主题语义描边)
        if (props.has('borderWidth') && !props.has('backgroundColor')) {
          const b = btxt.trim()
          const w = props.get('borderWidth').initializer.getText(sf)
          const r = props.has('borderRadius')
            ? props.get('borderRadius').initializer.getText(sf)
            : ''
          if (
            /^(?:tokens\.surface\.light|CAMERA_TEXT)$/.test(b) &&
            /STROKE_WIDTH\.emphasis/.test(w) &&
            /rnRadiusFor\.hero/.test(r)
          ) {
            markNode(bc)
            markNode(props.get('borderWidth'))
          }
        }
      }
      // 加载弧几何:透明上边框 + borderRadius 形成的 spinner 圆环
      const btc = props.get('borderTopColor')
      if (btc && /^['"]transparent['"]$/.test(btc.initializer.getText(sf).trim())) {
        markNode(props.get('borderColor'))
        markNode(props.get('borderWidth'))
      }
      // 勾选/对勾折线图形:右 + 下边框旋转 45° 绘制
      if (
        props.has('borderRightWidth') &&
        props.has('borderBottomWidth') &&
        props.has('transform')
      ) {
        markNode(props.get('borderColor'))
      }
      // 相机取景框四角样式表:只标记 corner/cornerTL/TR/BL/BR 子样式,不跳过整张样式表
      const cornerKeys = [...props.keys()].filter((k) => /^corner(?:TL|TR|BL|BR)?$/.test(k))
      if (cornerKeys.length >= 2) {
        for (const k of cornerKeys) {
          const p = props.get(k)
          if (!p) continue
          markNode(p)
          const child = unwrap(p.initializer)
          if (ts.isObjectLiteralExpression(child)) {
            for (const cp of propMap(child).values()) {
              const ck = propKey(cp.name)
              if (ck === 'borderColor' || ck === 'borderWidth') markNode(cp)
            }
          }
        }
      }
      // 品牌变体皮(Gold/Obsidian 双档):标记该皮内的装饰描边
      const keys = [...props.keys()]
      if (keys.some((k) => /Gold$/.test(k)) && keys.some((k) => /Obsidian$/.test(k))) {
        for (const p of collectBorderProps(node)) markNode(p)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

function checkCssValue(ruleHint, file, no, prop, value) {
  const v = value.trim()
  if (!v) return
  // var() 只允许 stroke 角色
  for (const m of v.matchAll(/var\(\s*(--[\w-]+)/g)) {
    const name = m[1]
    if (LEGACY_VAR.test(name)) add('R2', file, no, `${prop} 使用历史别名 ${name}`)
    else {
      const lm = /^--color-line-(.+)$/.exec(name)
      if (lm) {
        if (!LINE_ROLE_SET.has(lm[1])) add('R3', file, no, `${prop} 使用非线型变量 ${name}`)
      } else {
        add('R3', file, no, `${prop} 使用非描边线型变量 ${name}`)
      }
    }
  }
  const stripped = v.replace(/var\([^)]*\)/g, ' ')
  if (/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|lch|lab|color-mix)\s*\(/i.test(stripped)) {
    add('R3', file, no, `${prop} 出现裸色值: ${v.slice(0, 80)}`)
  } else {
    const words = stripped
      .replace(/!important/gi, ' ')
      .split(/[\s,/()]+/)
      .filter(Boolean)
    for (const w of words) {
      if (
        RAW_COLOR_NAMES.test(w) &&
        !/px|rpx|solid|inset|outset|inherit|initial|unset|revert/i.test(w)
      ) {
        if (w.toLowerCase() !== 'transparent' && w.toLowerCase() !== 'currentcolor') {
          add('R3', file, no, `${prop} 出现非角色色名: ${w}`)
          break
        }
      }
    }
  }
  const widthTokens = []
  if (prop === 'border-width' || prop.endsWith('-width')) widthTokens.push(...v.split(/\s+/))
  else if (prop === 'border' || /^border-(?:top|right|bottom|left|inline|block)$/.test(prop)) {
    const first = v
      .replace(/!important/gi, '')
      .trim()
      .split(/\s+/)[0]
    if (
      first &&
      !/^(?:none|hidden|dashed|dotted|double|solid|groove|ridge|inset|outset|currentcolor|inherit|transparent|var\()/i.test(
        first,
      )
    ) {
      widthTokens.push(first)
    }
  }
  for (const t of widthTokens) {
    const w = t.replace(/!important/gi, '').trim()
    if (!w || /^var\(/.test(w)) continue
    if (/^thin$|^medium$|^thick$/i.test(w)) {
      add('R4', file, no, `${prop} 用了命名宽度 ${w},只允许三档宽度`)
      continue
    }
    if (/^-?\d/.test(w)) {
      if (!ALLOWED_CSS_WIDTHS.has(w))
        add('R4', file, no, `${prop} 宽度 ${w} 不在三档(0/0.5/1/2px 或 1/2/4rpx)`)
    }
  }
}

/** 7 线型后缀校验(2026-12-19 单层化):全端唯一词汇,禁叠 /N。 */
function lineSuffixCheck(utilKind, role, opacity, file, no, token) {
  if (!LINE_ROLE_SET.has(role)) {
    add(
      'R3',
      file,
      no,
      `${token} 线型 ${role} 不在 7 线型名单(divider/container/container-strong/inverse/focus/selected/danger;契约表 line-roles.ts)`,
    )
    return
  }
  if (opacity !== undefined) {
    add('R6', file, no, `${token} 线型禁叠 /${opacity}(要更淡用 divider,不要调透明度)`)
    return
  }
  void utilKind
}

function checkToken(rawToken, file, no, line) {
  let token = rawToken.replace(/^!/, '')
  // 去掉变体前缀(支持 data-[...]: / [&...]: 等,取最后一个冒号后的 utility)
  const idx = token.lastIndexOf(':')
  if (idx !== -1) token = token.slice(idx + 1).replace(/^!/, '')
  if (!token) return
  if (token.startsWith('border')) {
    if (STRUCTURAL_BORDER.has(token)) return
    if (
      /^border-(?:color|width|style|radius|image|collapse|spacing|block|inline)(?:-|$)/.test(token)
    )
      return
    if (/^border-[xytrblse]-transparent$/.test(token)) return
    if (/^border-(?:t|b|l|r|x|y|s|e)(?:-(?:0|2))?$/.test(token)) return
    if (/^border-spacing(?:-\d+)?$/.test(token)) return
    if (token === 'border-current') {
      if (!/animate-spin|spinner|加载/i.test(line))
        add('R3', file, no, `${token} 仅加载弧(currentColor)例外允许`)
      return
    }
    if (/^border-\[length:(?:0\.5px|1px|2px|1rpx|2rpx|4rpx)\]$/.test(token)) return
    if (/^border-(?:[xytrblse]-)?transparent$/.test(token)) return
    const sm = /^border(?:-[xytrblse])?-stroke-(.+?)(?:\/(\d+))?$/.exec(token)
    if (sm) {
      add(
        'R2',
        file,
        no,
        `${token} 使用已删除的第二套 stroke 颜色角色,改 border-line-<divider|container|container-strong|inverse|focus|selected|danger>`,
      )
      return
    }
    const lm = /^border(?:-[xytrblse])?-line-(.+?)(?:\/(\d+))?$/.exec(token)
    if (lm) {
      lineSuffixCheck('border', lm[1], lm[2], file, no, token)
      return
    }
    if (LEGACY_CLASS.test(token) || /^border-(?:border|input|ring|light|master-)/.test(token)) {
      add('R2', file, no, `${token} 是历史描边别名,须改 7 线型 border-line-*`)
      return
    }
    if (
      /^border(?:-[xytrblse])?-(?:[3-9]|\d{2,})$/.test(token) ||
      /^border(?:-[xytrblse])?-\[(?!length:)/.test(token)
    ) {
      add('R4', file, no, `${token} 宽度超出三档或使用任意值`)
      return
    }
    add('R3', file, no, `${token} 不在描边白名单(颜色只认 7 线型 border-line-<role>)`)
    return
  }
  if (token.startsWith('ring')) {
    if (token === 'ring-inset' || /^ring-offset-/.test(token)) return
    if (token === 'ring-transparent' || token === 'ring-background' || token === 'ring-card') return
    if (/^ring-(?:0|1|2)$/.test(token)) return
    if (/^ring-(?:[3-9]|\d{2,})$/.test(token)) {
      add('R4', file, no, `${token} 超出 ring 宽度三档(0/1/2)`)
      return
    }
    const sm = /^ring-stroke-(.+?)(?:\/(\d+))?$/.exec(token)
    if (sm) {
      add('R2', file, no, `${token} 使用已删除的第二套 stroke 颜色角色,改 ring-line-<role>`)
      return
    }
    const lm = /^ring-line-(.+?)(?:\/(\d+))?$/.exec(token)
    if (lm) {
      lineSuffixCheck('ring', lm[1], lm[2], file, no, token)
      return
    }
    if (LEGACY_CLASS.test(token) || /^ring-(?:border|ring|master-)/.test(token)) {
      add('R2', file, no, `${token} 是历史 ring 别名,须改 7 线型 ring-line-*`)
      return
    }
    add('R3', file, no, `${token} 不在 ring 白名单(只认 7 线型/透明/背景遮罩)`)
    return
  }
  if (token.startsWith('outline')) {
    if (STRUCTURAL_OUTLINE.has(token) || /^outline-offset-/.test(token)) return
    if (/^outline-(?:[3-9]|\d{2,})$/.test(token)) {
      add('R4', file, no, `${token} 超出 outline 宽度三档(0/1/2)`)
      return
    }
    const sm = /^outline-stroke-(.+?)(?:\/(\d+))?$/.exec(token)
    if (sm) {
      add('R2', file, no, `${token} 使用已删除的第二套 stroke 颜色角色,改 outline-line-<role>`)
      return
    }
    const lm = /^outline-line-(.+?)(?:\/(\d+))?$/.exec(token)
    if (lm) {
      lineSuffixCheck('outline', lm[1], lm[2], file, no, token)
      return
    }
    if (LEGACY_CLASS.test(token) || /^outline-(?:border|ring|primary)/.test(token)) {
      add('R2', file, no, `${token} 是历史 outline 别名,须改 7 线型 outline-line-*`)
      return
    }
    add('R3', file, no, `${token} 不在 outline 白名单(只认 7 线型 outline-line-*)`)
    return
  }
}

// R1 · 线型源头:7 线型(alpha 4 个 + 不透明 3 个)× 亮/暗两套,直写色值;alpha 只允许 rgba(),禁 var() 转指
{
  const css = readBlob('packages/design-tokens/src/styles/tokens.css')
  if (css === null) {
    console.error('[check-border-system] 无法读取 tokens.css,按未判定 exit 2')
    process.exit(2)
  }
  const seen = new Map()
  const TOKENS_REL = 'packages/design-tokens/src/styles/tokens.css'
  css.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\/\*.*?\*\//g, '')
    if (/^\s*--color-stroke-[a-z-]+\s*:/.test(line)) {
      add('R1', TOKENS_REL, i + 1, '第二套 stroke 颜色角色不得回潮(7 线型是唯一描边词汇)')
      return
    }
    const m = /^\s*--color-line-([a-z-]+)\s*:\s*([^;]+);/.exec(line)
    if (!m) return
    const role = m[1]
    const value = m[2].trim()
    if (!LINE_ROLE_SET.has(role)) {
      add('R1', TOKENS_REL, i + 1, `未知线型 line-${role}`)
      return
    }
    if (/^var\(/.test(value)) {
      add('R1', TOKENS_REL, i + 1, `line-${role} 必须直写色值,不得 var() 转指: ${value}`)
    } else if (ALPHA_ROLES.has(role) && !/^rgba\(/.test(value)) {
      add('R1', TOKENS_REL, i + 1, `alpha 线型 line-${role} 必须用 rgba(): ${value}`)
    } else if (!ALPHA_ROLES.has(role) && !/^(?:#[0-9a-f]{3,8}|rgba?\()/i.test(value)) {
      add('R1', TOKENS_REL, i + 1, `不透明线型 line-${role} 值非法: ${value}`)
    }
    seen.set(role, (seen.get(role) ?? 0) + 1)
  })
  for (const role of LINE_ROLES) {
    const n = seen.get(role) ?? 0
    if (n < 2) {
      add('R1', TOKENS_REL, 0, `line-${role} 需同时定义亮/暗两套(当前 ${n} 处)`)
    }
  }
}

// R1 补二 · 线型名单 ↔ 契约表对账:本文件顶上的 LINE_ROLES 只是取用拷贝,
// 单一真相在 packages/design-tokens/src/line-roles.ts。两份名单漂移 ⇒ 守门整张错位。
{
  const contract = readBlob('packages/design-tokens/src/line-roles.ts')
  if (contract === null) {
    console.error('[check-border-system] 无法读取 line-roles.ts,按未判定 exit 2')
    process.exit(2)
  }
  const block = /export const LINE_ROLES\s*=\s*\{([\s\S]*?)\n\}\s*as const/.exec(contract)
  const entries = block
    ? [...block[1].matchAll(/^\s{2}'?([a-z-]+)'?:\s*'(--color-[a-z-]+)'/gm)]
    : []
  const keys = entries.map((x) => x[1])
  const varsOk = entries.every(([, key, v]) => v === `--color-line-${key}`)
  const same =
    keys.length === LINE_ROLES.length && keys.every((k) => LINE_ROLE_SET.has(k)) && varsOk
  if (!same) {
    add(
      'R1',
      'packages/design-tokens/src/line-roles.ts',
      0,
      `契约表 LINE_ROLES[${keys.join(',') || '解析失败'}] 与守门名单[${LINE_ROLES.join(',')}]/--color-line-<role> 不一致`,
    )
  }
}

// R5 · 四张线型表齐全且只含 7 线型 + 宽度单一源(2026-12-19 单层化)
{
  const blocksOf = (src, ns) => {
    const out = []
    const re = new RegExp(`${ns}\\s*:\\s*\\{`, 'g')
    let m
    while ((m = re.exec(src))) {
      let i = m.index + m[0].length
      let depth = 1
      const start = i
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth += 1
        else if (src[i] === '}') depth -= 1
        i += 1
      }
      out.push(src.slice(start, i - 1))
    }
    return out
  }
  const keysOf = (block) =>
    [...block.matchAll(/(?:^|[\s,{])['"]?([a-z][a-z-]*)['"]?\s*:/g)].map((x) => x[1])

  const TOKENS_REL = 'packages/design-tokens/src/styles/tokens.css'
  const tokensSrc = readBlob(TOKENS_REL)
  if (tokensSrc === null) {
    console.error(`[check-border-system] 无法读取 ${TOKENS_REL},按未判定 exit 2`)
    process.exit(2)
  }
  for (const role of LINE_ROLES) {
    if (!tokensSrc.includes(`--color-line-${role}:`)) add('R5', TOKENS_REL, 0, `缺线型 ${role}`)
  }

  const PRESET_REL = 'packages/design-tokens/src/tailwind-preset.ts'
  const presetSrc = readBlob(PRESET_REL)
  if (presetSrc === null) {
    console.error(`[check-border-system] 无法读取 ${PRESET_REL},按未判定 exit 2`)
    process.exit(2)
  }
  if (/(?:^|[\s,{])stroke\s*:\s*\{/.test(presetSrc)) {
    add('R5', PRESET_REL, 0, '第二套 stroke 角色表不得回潮(tokens.css 的 --color-stroke-* 已删除)')
  }
  const presetLineBlocks = blocksOf(presetSrc, 'line')
  if (presetLineBlocks.length === 0) add('R5', PRESET_REL, 0, '缺少 line 线型表')
  for (const block of presetLineBlocks) {
    for (const key of new Set(keysOf(block))) {
      if (!LINE_ROLE_SET.has(key)) add('R5', PRESET_REL, 0, `line 表多出未登记线型 ${key}`)
    }
  }
  const presetJoined = presetLineBlocks.join('\n')
  for (const role of LINE_ROLES) {
    if (!new RegExp(`['"]?${role}['"]?\\s*:`).test(presetJoined)) {
      add('R5', PRESET_REL, 0, `line 表缺线型 ${role}`)
    }
  }

  const RN_REL = 'packages/design-tokens/src/rn-tokens.ts'
  const rnSrc = readBlob(RN_REL)
  if (rnSrc === null) {
    console.error(`[check-border-system] 无法读取 ${RN_REL},按未判定 exit 2`)
    process.exit(2)
  }
  if (/(?:^|\n)\s*stroke\s*:\s*\{/.test(rnSrc)) {
    add('R5', RN_REL, 0, '第二套 stroke 角色表不得回潮(rnTokens 只保留 line 表)')
  }
  const rnLineBlocks = blocksOf(rnSrc, 'line')
  if (rnLineBlocks.length === 0) add('R5', RN_REL, 0, '缺少 line 线型表')
  for (const block of rnLineBlocks) {
    for (const key of new Set(keysOf(block))) {
      if (!RN_KEY_TO_ROLE.has(key)) add('R5', RN_REL, 0, `line 表多出未登记线型键 ${key}`)
    }
  }
  const rnJoined = rnLineBlocks.join('\n')
  for (const role of LINE_ROLES) {
    const key = roleKeyOf(role)
    if (!new RegExp(`\\b${key}\\s*:`).test(rnJoined)) {
      add('R5', RN_REL, 0, `line 表缺线型 ${role}(${key})`)
    }
  }

  const REG_REL = 'packages/design-tokens/src/token-registry.ts'
  const registrySrc = readBlob(REG_REL)
  if (registrySrc === null) {
    console.error(`[check-border-system] 无法读取 ${REG_REL},按未判定 exit 2`)
    process.exit(2)
  }
  if (/name:\s*'--color-stroke-/.test(registrySrc)) {
    add('R5', REG_REL, 0, 'token-registry 不得回潮 --color-stroke-* 条目')
  }
  for (const role of LINE_ROLES) {
    if (!registrySrc.includes(`'--color-line-${role}'`)) {
      add('R5', REG_REL, 0, `token-registry 缺线型 --color-line-${role}`)
    }
  }
  for (const m of registrySrc.matchAll(/name:\s*'(--color-line-([a-z-]+))'/g)) {
    if (!LINE_ROLE_SET.has(m[2])) {
      add('R5', REG_REL, 0, `token-registry 多出未登记线型 ${m[1]}(7 线型是封闭词表)`)
    }
  }

  const strokeSrc = readBlob('packages/design-tokens/src/stroke.ts')
  if (strokeSrc === null) {
    console.error('[check-border-system] 无法读取 stroke.ts,按未判定 exit 2')
    process.exit(2)
  }
  for (const [name, re] of [
    ['hairline', /hairline\s*:\s*0\.5/],
    ['base', /base\s*:\s*1\b/],
    ['emphasis', /emphasis\s*:\s*2\b/],
  ]) {
    if (!re.test(strokeSrc))
      add('R5', 'packages/design-tokens/src/stroke.ts', 0, `STROKE_WIDTH.${name} 缺失或偏离三档`)
  }
  if (!/STROKE_WIDTH_RPX/.test(strokeSrc))
    add('R5', 'packages/design-tokens/src/stroke.ts', 0, '缺少小程序 STROKE_WIDTH_RPX 换算')
} // R14 · 7 线型封闭词表:主扫描面逐行判未知工具类/变量/RN token;另对扫描根之外的令牌源/派生 CSS 全量判。
{
  const R14_EXTRA_FILES = [
    'packages/design-tokens/src/styles/tokens.css',
    'packages/design-tokens/src/line-roles.ts',
    'packages/design-tokens/src/tailwind-preset.ts',
    'packages/design-tokens/src/rn-tokens.ts',
    'packages/design-tokens/src/token-registry.ts',
    'apps/mobile-rn/global.css',
  ]
  for (const rel of R14_EXTRA_FILES) {
    const src = readBlob(rel)
    if (src === null) continue
    src.split(/\r?\n/).forEach((text, i) => {
      for (const hit of unknownLineRoleHits(text)) {
        add(
          'R14',
          rel,
          i + 1,
          `不在 7 线型封闭词表: ${hit}(新增第 8 个线型须先证明现有 7 个无法表达,并同批更新契约表/四张表/守门/测试)`,
        )
      }
    })
  }
}

// 组装待审判行:工作树全量;索引面仅本次新增行
const lines = []
const stageFiles = new Set()
if (isStaged) {
  let diff
  try {
    diff = gitRaw(['diff', '--cached', '-U0', '--', ...SCAN_ROOTS], ROOT)
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:索引面取新增行失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
  let file = null
  let no = 0
  for (const raw of diff.split(/\r?\n/)) {
    if (raw.startsWith('+++ ')) {
      file = raw.slice(4).replace(/^b\//, '')
      no = 0
      if (file !== '/dev/null') stageFiles.add(file)
      continue
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw)
    if (hunk) {
      no = Number(hunk[1])
      continue
    }
    if (raw.startsWith('+') && file && file !== '/dev/null' && EXT.test(file)) {
      lines.push({ file, no, text: raw.slice(1) })
      no++
    }
  }
} else {
  for (const rel of listFiles()) {
    const src = readBlob(rel)
    if (src === null) continue
    src.split(/\r?\n/).forEach((text, i) => lines.push({ file: rel, no: i + 1, text }))
  }
}

// 描边豁免机制已废除(第121批):旧文件级/行内标记不再跳过任何扫描。

// 按文件聚合源码(索引面需要读完整 blob 才能做多行注释剥离)
const filesToScan = [...new Set(lines.map((l) => l.file))]
if (isStaged && filesToScan.length > 0) {
  // 索引面一次性批量取 blob:逐文件 catBatch 会按文件数派生成百上千次 git,Windows 上不可用
  try {
    const batch = catBatch(
      ROOT,
      filesToScan.map((f) => `:${f}`),
    )
    stagedBlobCache = new Map()
    for (const f of filesToScan) stagedBlobCache.set(f, batch.get(`:${f}`) ?? null)
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:索引面批量取 blob 失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
}
const lineMap = new Map()
for (const l of lines) {
  if (!lineMap.has(l.file)) lineMap.set(l.file, [])
  lineMap.get(l.file).push(l)
}

for (const file of filesToScan) {
  const isCss = /\.(css|scss)$/.test(file)
  const isTs = !isCss
  const fullSrc = isStaged ? readBlob(file) : null
  // 索引面只判新增行;但注释剥离要整份上下文,否则多行注释中的新增行会误报
  const entries = lineMap.get(file)
  // 索引面只判新增行;但注释剥离要整份上下文,否则多行注释中的新增行会误报
  const rawSrc =
    isStaged && fullSrc !== null
      ? fullSrc
      : (readBlob(file) ?? entries.map((e) => e.text).join('\n'))
  const cleanLines = stripComments(rawSrc, isCss).split(/\r?\n/)
  const rawLines = rawSrc.split(/\r?\n/)
  const specAliases = isTs ? localSpecAliases(rawSrc) : new Map()
  const nonHostLines = isTs ? nonHostLineSet(file, rawSrc) : new Set()
  for (const { no, text: raw } of entries) {
    if (OLD_EXEMPT_RE.test(raw)) {
      add(
        'R7',
        file,
        no,
        '描边豁免机制已废除:旧标记 stroke-exempt / border-width-exempt / stroke-exempt-file 不再生效且不得残留',
      )
    }
    if (nonHostLines.has(no)) continue
    const line = (cleanLines[no - 1] ?? '').trim()
    if (!line) continue
    for (const hit of unknownLineRoleHits(line)) {
      add(
        'R14',
        file,
        no,
        `不在 7 线型封闭词表: ${hit}(新增第 8 个线型须先证明现有 7 个无法表达,并同批更新契约表/四张表/守门/测试)`,
      )
    }
    // 内联属性值可跨行(格式化后三元表达式会断行):收集到行尾终止符,仅用于内联颜色/宽度判定
    let inlineLine = line
    let inlineEndNo = no
    if (
      /\b(?:border(?:Top|Right|Bottom|Left|Start|End)?(?:Color|Width))\s*:\s*[^,}\n]*$/.test(
        line,
      ) &&
      !/[;,}]\s*$/.test(line)
    ) {
      for (let j = no, max = Math.min(cleanLines.length, no + 8); j < max; j++) {
        const next = (cleanLines[j] ?? '').trim()
        if (!next) break
        inlineLine += ' ' + next
        inlineEndNo = j + 1
        if (/[,;}]$/.test(next)) break
      }
    }
    if (inlineEndNo > no)
      inlineLine = cleanLines
        .slice(no - 1, inlineEndNo)
        .join(' ')
        .trim()

    // R2 · 历史变量名已全量清零(仅 token-registry 历史元数据注释不参与扫描;tokens.css 也不再保留兼容别名)
    if (file !== 'packages/design-tokens/src/token-registry.ts' && LEGACY_VAR.test(line)) {
      add('R2', file, no, `历史描边变量已禁用: ${LEGACY_VAR.exec(line)?.[0]}`)
    }
    {
      const legacyUtil = LEGACY_UTIL.exec(line)
      if (legacyUtil) add('R2', file, no, `历史描边工具类已禁用: ${legacyUtil[0]}`)
      const legacyStrokeUtil = LEGACY_STROKE_UTIL.exec(line)
      if (legacyStrokeUtil)
        add('R2', file, no, `旧 stroke 颜色角色已删除,改 7 线型 line-*: ${legacyStrokeUtil[0]}`)
      const legacyStrokeRn = LEGACY_STROKE_RN.exec(line)
      if (legacyStrokeRn)
        add('R2', file, no, `旧 stroke 描边表已删除,改 tokens.line.<role>: ${legacyStrokeRn[0]}`)
    }

    // CSS 声明式检查(含 TS/TSX 内联 CSS 字符串)
    for (const m of line.matchAll(CSS_DECL)) {
      const prop = m[1]
      const value = m[2]
      checkCssValue(file, file, no, prop, value)
    }

    if (isTs) {
      // 内联 camelCase 颜色
      for (const m of inlineLine.matchAll(COLOR_PROP)) {
        const prop = m[1]
        const value = m[2].trim()
        if (!value) continue
        if (/^(?:string|number|ColorValue)\b/.test(value)) continue
        if (/^\s*(?:null|undefined)\s*$/.test(value)) continue
        if (/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch)\s*\(|var\(\s*--color-(?!line-)/i.test(value)) {
          if (!INLINE_VALUE_ALLOW.test(value) && !/var\(\s*--color-line-/.test(value)) {
            add('R3', file, no, `${prop} 内联原始色值/非线型变量: ${value.slice(0, 70)}`)
          }
        } else {
          const strLit = /^['"]([^'"]+)['"]$/.exec(value)
          if (
            strLit &&
            !/^(?:transparent|currentColor|none|inherit)$/.test(strLit[1]) &&
            !/^var\(--color-line-/.test(strLit[1])
          ) {
            add('R3', file, no, `${prop} 静态色值不在线型白名单: ${strLit[1]}`)
          } else if (!INLINE_VALUE_ALLOW.test(value) && !/line/i.test(value)) {
            add('R3', file, no, `${prop} 值未体现 line 线型: ${value.slice(0, 70)}`)
          }
        }
      }
      // 内联宽度
      for (const m of inlineLine.matchAll(WIDTH_PROP)) {
        const prop = m[1]
        const value = m[2].trim()
        if (!value) continue
        if (/^(?:string|number|number\s*\|\s*string|D\b|S\b)/.test(value)) continue
        if (/STROKE_WIDTH|SCROLL_JUMP_BORDER_WIDTH_PX|INPUT_AREA_SHELL_BORDER_PX/.test(value))
          continue
        if (isVerifiedSpecWidth(value, specAliases)) continue
        if (/^0(?:\b|$)|^['"](?:1rpx|2rpx|4rpx)['"]$|^rpx\((?:1|2|4)\)$/.test(value)) continue
        if (/^['"]?1(?:px)?['"]?$/.test(value) && file.startsWith('apps/web/')) {
          add('R4', file, no, `${prop} 写死 1,须改用 STROKE_WIDTH.base`)
          continue
        }
        if (/^-?\d/.test(value) || /^['"]/.test(value)) {
          add('R4', file, no, `${prop} 宽度不在三档 token: ${value.slice(0, 60)}`)
        } else {
          add('R4', file, no, `${prop} 动态宽度/几何宽度未走 STROKE_WIDTH: ${value.slice(0, 60)}`)
        }
      }
    }

    // 类名 token 检查:TS/JS 整行;CSS 只看 @apply
    let classText = null
    if (isCss) {
      if (/@apply\b/.test(line)) classText = line
    } else {
      classText = line
    }
    if (classText && /(?:\/\^|new RegExp).*?(?:border|ring|outline)/.test(classText)) continue
    if (classText && /(?:border|ring|outline)/.test(classText)) {
      const TOKEN_RE =
        /(?<![A-Za-z0-9_/.$-])(!?(?:[A-Za-z0-9_\-\[\]&=>~*+.%#]+:)*!?(?:border|ring|outline)(?:-\[[^\]\s]+\]|-[A-Za-z0-9#./%_-]+)?)(?![A-Za-z0-9_-])/g
      for (const m of classText.matchAll(TOKEN_RE)) {
        const tok = m[1]
        // 任意后代选择器变体([&_blockquote]:border-… 等)作用于嵌入/渲染内容而非宿主 UI 描边
        if (tok.startsWith('[')) continue
        // 跳过 JS 对象键/属性尾部冒号(如 border: / borderColor:)
        const after = classText.slice(m.index + tok.length)
        if (after.startsWith(':')) continue
        if (!/^[A-Za-z0-9_\[\]&=>~*+.%#/-]/.test(after.charAt(0) || ' ')) {
          /* token 结束 */
        }
        if (/^[A-Za-z0-9_-]$/.test(after.charAt(0) || '')) continue // 跳过明显的函数/标识符片段与注释残留
        if (/^border(?:Width|Color|Style|Radius|Collapse|Spacing)/.test(tok)) continue
        if (
          /^border-(?:color|width|style|radius|image|collapse|spacing|block|inline)(?:-|$)/.test(
            tok,
          )
        )
          continue
        if (/^(?:border|ring|outline)$/.test(tok)) {
          if (tok === 'border' || tok === 'outline') continue
          if (!/(?:className|\bclass\b|\bcn\(|clsx\(|@apply)/.test(line)) continue
          if (/variant\s*[:=]\s*['"]ring['"]/.test(line)) continue
          add('R3', file, no, `裸 ring 未指定角色(默认色不在白名单)`)
          continue
        }
        checkToken(tok, file, no, line)
      }
    }
  }
}

// R8 · 区域容器禁四边描边(L1 区域容器 / L2 卡片不画四边框;2026-12-18 三层模型:全部 7 角色都不许写成四边框)
// 判据与 .ihui-agent/tmp/stroke-region-audit 同源:TS AST 取结构标签的 className 字符串字面量 token。
const R8_REGION_TAGS = new Set([
  'div',
  'section',
  'article',
  'aside',
  'header',
  'footer',
  'main',
  'nav',
  'form',
  'fieldset',
  'ul',
  'ol',
  'dl',
  'figure',
  'details',
])
/** 去变体前缀与 important,取 utility 本体(如 dark:hover:!border-stroke-danger → border-stroke-danger) */
const r8BareToken = (t) => {
  const idx = t.lastIndexOf(':')
  return (idx === -1 ? t : t.slice(idx + 1)).replace(/^!/, '')
}

function r8CollectText(node, parts) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) parts.push(node)
  else if (ts.isTemplateExpression(node)) {
    parts.push(node.head)
    for (const span of node.templateSpans) {
      r8CollectText(span.expression, parts)
      parts.push(span.literal)
    }
  } else if (ts.isConditionalExpression(node)) {
    r8CollectText(node.whenTrue, parts)
    r8CollectText(node.whenFalse, parts)
  } else if (ts.isBinaryExpression(node)) {
    r8CollectText(node.left, parts)
    r8CollectText(node.right, parts)
  } else if (ts.isCallExpression(node)) {
    for (const a of node.arguments) r8CollectText(a, parts)
  } else if (ts.isParenthesizedExpression(node)) r8CollectText(node.expression, parts)
  else if (ts.isArrayLiteralExpression(node)) for (const e of node.elements) r8CollectText(e, parts)
  else if (ts.isObjectLiteralExpression(node)) {
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop)) r8CollectText(prop.initializer, parts)
    }
  }
}

function r8HasBorderToken(node) {
  const parts = []
  r8CollectText(node, parts)
  return parts.some((p) => /border-line|border-dashed|\bborder\b/.test(p.text))
}

function r8FramesOf(rel, src) {
  const frames = []
  if (!/border-line-[a-z-]+/.test(src)) return frames
  if (
    !/<(?:div|section|article|aside|header|footer|main|nav|form|fieldset|ul|ol|dl|figure|details)[\s>]/.test(
      src,
    )
  )
    return frames
  const kind = /\.(?:tsx|jsx)$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  let sf
  try {
    sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind)
  } catch {
    return frames
  }
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf)
      if (R8_REGION_TAGS.has(tag)) {
        let clsExpr = null
        for (const a of node.attributes.properties) {
          if (ts.isJsxAttribute(a) && a.name.getText(sf) === 'className' && a.initializer) {
            if (ts.isJsxExpression(a.initializer) && a.initializer.expression)
              clsExpr = a.initializer.expression
            else if (ts.isStringLiteral(a.initializer)) clsExpr = a.initializer
          }
        }
        if (clsExpr) {
          const textParts = []
          r8CollectText(clsExpr, textParts)
          const joined = textParts.map((p) => p.text).join(' ')
          const toks = joined.split(/\s+/).filter(Boolean)
          const openText = node.getText(sf)
          const hasAllBorder = toks.some((t) => /^border(?:-2)?$/.test(r8BareToken(t)))
          const hasStroke = toks.some((t) => /^border-line-[a-z-]+$/.test(r8BareToken(t)))
          if (hasAllBorder && hasStroke) {
            const keep =
              /\bbg-popover\b/.test(joined) ||
              toks.includes('fixed') ||
              toks.includes('absolute') ||
              toks.includes('cursor-pointer') ||
              toks.includes('animate-spin') ||
              /\bonClick\b|\bonMouseDown\b|\bonDrop\b|tabIndex=|contentEditable/.test(openText) ||
              /(?:hover|focus|focus-visible|focus-within|active|data-\[|group-|peer-|aria-)[^\s]*:border/.test(
                joined,
              ) ||
              toks.some((t) => /^!?ring-line-/.test(t)) ||
              /\brole="(?:dialog|alertdialog|menu|listbox|tooltip|button|tab|option|checkbox|radio|switch|combobox|textbox)"/.test(
                openText,
              )
            let condBorder = false
            const scanCond = (n) => {
              if (
                ts.isConditionalExpression(n) ||
                (ts.isBinaryExpression(n) && /&&|\|\|/.test(n.operatorToken.getText(sf)))
              ) {
                if (r8HasBorderToken(n)) condBorder = true
              }
              ts.forEachChild(n, scanCond)
            }
            scanCond(clsExpr)
            const line0 = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
            if (!keep && !condBorder) {
              frames.push({ line: line0 + 1, tag })
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return frames
}

const r8Current = []
for (const rel of filesToScan) {
  if (/\.(?:css|scss)$/.test(rel)) continue
  const src = readBlob(rel)
  if (!src) continue
  const frames = r8FramesOf(rel, src)
  if (frames.length) r8Current.push({ rel, frames })
}
if (r8Current.length) {
  let headMap = new Map()
  try {
    headMap = catBatch(
      ROOT,
      r8Current.map((x) => `HEAD:${x.rel}`),
    )
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:R8 取 HEAD 基线失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
  for (const { rel, frames } of r8Current) {
    const headSrc = headMap.get(`HEAD:${rel}`) ?? null
    const headFrames = headSrc ? r8FramesOf(rel, normalizeHeadStroke(headSrc)) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行<${f.tag}>`)
        .join('、')
      add(
        'R8',
        rel,
        frames[0].line,
        `区域容器四边描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};区域容器禁画四边描边——区域用 <Section>(ui-react / rn-app,透明无框或 surface="muted" 极浅底;spec 见 @ihui/shared/ui/section-spec),需要断开只画单条 border-line-divider,状态容器改浅底色 + 图标/文字色,浮层/控件按交互角色结构识别`,
      )
    }
  }
}

// R9 · 输入壳内控件禁双描边(InputShell/InputShellProvider 托管的控件自动去描边;手写输入壳也必须显示清零)
const R9_SHELL_TAGS = new Set(['InputShell', 'InputShellProvider'])
const R9_FIELD_TAGS = new Set(['Textarea', 'Input', 'NativeSelect', 'textarea', 'input', 'select'])

function r9HasFocusOffToken(toks) {
  return toks.some((raw) => {
    const token = raw.replace(/^!+|!+$/g, '')
    const parts = token.split(':')
    const utility = (parts.pop() ?? '').replace(/^!+|!+$/g, '')
    const hasFocusVariant = parts.some((v) => /^(?:focus|focus-visible|focus-within)$/.test(v))
    if (/^outline-(?:none|hidden|0)$/.test(utility) && (parts.length === 0 || hasFocusVariant)) {
      return true
    }
    return hasFocusVariant && utility === 'ring-0'
  })
}

function r9ClassTokens(open, sf) {
  for (const a of open.attributes.properties) {
    if (ts.isJsxAttribute(a) && a.name.getText(sf) === 'className' && a.initializer) {
      const expr = ts.isJsxExpression(a.initializer) ? a.initializer.expression : a.initializer
      if (!expr) continue
      const parts = []
      r8CollectText(expr, parts)
      return parts
        .map((p) => p.text)
        .join(' ')
        .split(/\s+/)
        .filter(Boolean)
    }
  }
  return []
}

function r9FramesOf(rel, src) {
  const frames = []
  if (
    !/(?:<Textarea[\s/>]|<Input[\s/>]|<NativeSelect[\s/>]|<textarea[\s>]|<input[\s>]|<select[\s>])/.test(
      src,
    )
  )
    return frames
  const kind = /\.(?:tsx|jsx)$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  let sf
  try {
    sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind)
  } catch {
    return frames
  }
  const visit = (node, ctx) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node
      const tag = open.tagName.getText(sf)
      const toks = r9ClassTokens(open, sf)
      const line = sf.getLineAndCharacterOfPosition(open.getStart(sf)).line + 1
      if (ctx.inShell && !ctx.inProvider && R9_FIELD_TAGS.has(tag)) {
        const hasBorderClear = toks.some((t) => /^!?border-0!?$/.test(t))
        const hasFocusClear = r9HasFocusOffToken(toks)
        if (!hasBorderClear || !hasFocusClear) frames.push({ line, tag })
      }
      const isProvider = R9_SHELL_TAGS.has(tag)
      const ownsFocus =
        toks.some((t) => t.includes('focus-within:') && /(?:border|ring|outline|shadow)/.test(t)) ||
        toks.some((t) => /^has-\[.*focus/.test(t) && /(?:border|ring|outline|shadow)/.test(t)) ||
        toks.some((t) => t.split(':').pop() === 'ai-input-shell')
      const isShell = !isProvider && ownsFocus
      const next = isProvider
        ? { inShell: true, inProvider: true }
        : isShell
          ? { inShell: true, inProvider: ctx.inProvider }
          : ctx
      if (ts.isJsxElement(node)) {
        for (const child of node.children) visit(child, next)
      }
      return
    }
    ts.forEachChild(node, (child) => visit(child, ctx))
  }
  visit(sf, { inShell: false, inProvider: false })
  return frames
}

const r9Current = []
for (const rel of filesToScan) {
  if (!/\.(?:tsx|jsx)$/.test(rel)) continue
  const src = readBlob(rel)
  if (!src) continue
  const frames = r9FramesOf(rel, src)
  if (frames.length) r9Current.push({ rel, frames })
}
if (r9Current.length) {
  let headMap = new Map()
  try {
    headMap = catBatch(
      ROOT,
      r9Current.map((x) => `HEAD:${x.rel}`),
    )
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:R9 取 HEAD 基线失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
  for (const { rel, frames } of r9Current) {
    const headSrc = headMap.get(`HEAD:${rel}`) ?? null
    const headFrames = headSrc ? r9FramesOf(rel, normalizeHeadStroke(headSrc)) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行<${f.tag}>`)
        .join('、')
      add(
        'R9',
        rel,
        frames[0].line,
        `输入壳内控件双描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};请用 @ihui/ui-react 的 InputShell/InputShellProvider 托管外层描边,或同时给内层控件加 border-0 与聚焦轮廓关闭(裸 outline-none/hidden 或 focus-visible:outline-none)`,
      )
    }
  }
}

// R10 · 全局 CSS 静态区域壳禁回潮四边描边(2026-12-18 立)
const R10_SHELL_RULES = [
  { rel: 'apps/web/app/globals.css', sel: '.table-shell' },
  { rel: 'apps/web/src/styles/surfaces.css', sel: '.shell-page-fallback' },
]
for (const { rel, sel } of R10_SHELL_RULES) {
  const src = readBlob(rel)
  if (!src) continue
  const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const ruleRe = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`)
  const m = ruleRe.exec(src)
  if (!m) continue
  const bodyStart = m.index + m[0].indexOf('{') + 1
  const declRe =
    /(?:^|;|\n)\s*(border(?:-(?:top|right|bottom|left|inline|block|width|color|style))?)\s*:\s*([^;]+)/g
  let dm
  while ((dm = declRe.exec(m[1]))) {
    const val = dm[2].replace(/!important/g, '').trim()
    if (/^(?:0(?:px|rem|em)?|none)(?:\s|$)/.test(val)) continue
    const abs = bodyStart + dm.index + dm[0].indexOf(dm[1])
    const line = src.slice(0, abs).split(/\r?\n/).length
    add(
      'R10',
      rel,
      line,
      `${sel} 静态区域壳回潮四边描边(border…: ${val.slice(0, 30)});静态壳靠圆角/底色/间距分层,不画描边`,
    )
  }
}

// R11 · RN 静息卡面禁描边(2026-12-18 立;三层模型:7 角色均不许写成静息卡面边框;差值棘轮:锚点 = 该文件 HEAD 违规数)
const R11_RN_ROOTS = ['apps/mobile-rn/src', 'packages/app/src', 'packages/ui-native/src']

function r11OwnerOf(node) {
  let p = node.parent
  while (
    p &&
    (ts.isAsExpression(p) ||
      ts.isParenthesizedExpression(p) ||
      (typeof ts.isSatisfiesExpression === 'function' && ts.isSatisfiesExpression(p)))
  ) {
    p = p.parent
  }
  if (p && ts.isPropertyAssignment(p)) return { kind: 'prop', name: p.name.getText() }
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name))
    return { kind: 'var', name: p.name.text }
  return null
}

function r11FramesOf(rel, src) {
  const frames = []
  if (!/borderWidth\s*:\s*STROKE_WIDTH\./.test(src)) return frames
  if (!/surface\.card\b/.test(src)) return frames
  const kind = /\.tsx$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  let sf
  try {
    sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind)
  } catch {
    return frames
  }
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = new Map()
      for (const p of node.properties) {
        if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
          props.set(p.name.text, p)
        }
      }
      const bwP = props.get('borderWidth')
      const bcP = props.get('borderColor')
      const bgP = props.get('backgroundColor')
      if (bwP && bcP && bgP) {
        const bw = bwP.initializer.getText(sf).trim()
        const bc = bcP.initializer.getText(sf).trim()
        const bg = bgP.initializer.getText(sf).trim()
        if (
          /^STROKE_WIDTH\.(?:base|hairline|emphasis)$/.test(bw) &&
          /\.surface\.card\b/.test(bg) &&
          !/[?:]|\|\||&&/.test(bg) &&
          /\.line\.(?:divider|container|container-strong|containerStrong|inverse|focus|selected|danger)$/.test(
            bc,
          ) &&
          !/[?:]|\|\||&&/.test(bc)
        ) {
          const owner = r11OwnerOf(node)
          const line0 = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
          frames.push({
            line: line0 + 1,
            owner: owner ? `${owner.kind}:${owner.name}` : 'inline',
          })
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return frames
}

const r11Current = []
for (const rel of filesToScan) {
  if (!R11_RN_ROOTS.some((root) => rel === root || rel.startsWith(`${root}/`))) continue
  if (!/\.(?:tsx|ts)$/.test(rel)) continue
  const src = readBlob(rel)
  if (!src) continue
  const frames = r11FramesOf(rel, src)
  if (frames.length) r11Current.push({ rel, frames })
}
if (r11Current.length) {
  let headMap = new Map()
  try {
    headMap = catBatch(
      ROOT,
      r11Current.map((x) => `HEAD:${x.rel}`),
    )
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:R11 取 HEAD 基线失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
  for (const { rel, frames } of r11Current) {
    const headSrc = headMap.get(`HEAD:${rel}`) ?? null
    const headFrames = headSrc ? r11FramesOf(rel, normalizeHeadStroke(headSrc)) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行(${f.owner})`)
        .join('、')
      add(
        'R11',
        rel,
        frames[0].line,
        `RN 静息卡面描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};静息卡面用无框 cardSurface(状态容器改浅底色),浮层/控件按交互角色结构识别`,
      )
    }
  }
}

// R13 · 页面层手写输入控件禁自带描边(2026-12-18 立,差值棘轮)
// 手写 <input>/<textarea>/<select> 自己画框 = 绕过共享 Input/InputShell,是双圈与线型漂移的主来源。
// 只拦"本次新增把违规加回来";存量报数不拦提交(§12e)。
const R13_SKIP_TYPES = new Set([
  'checkbox',
  'radio',
  'file',
  'hidden',
  'range',
  'color',
  'submit',
  'button',
  'reset',
  'image',
])

// R13 常量类名解析(2026-12-19):className={field} / cn(inputCls, ...) / 模板拼串 等绕过字面量的写法,
// 通过解析本文件 const、相对导入与 @/ 别名导入的 const 还原类名,再做与字面量相同的「是否自绘描边」判定。
const r13ConstCache = new Map()
const R13_IMPORT_EXTS = ['.tsx', '.ts', '.jsx', '.js', '.mjs', '.cjs']

function r13ScriptKindOf(absFile) {
  if (/\.(?:jsx|js)$/.test(absFile)) return ts.ScriptKind.JSX
  if (/\.(?:tsx)$/.test(absFile)) return ts.ScriptKind.TSX
  return ts.ScriptKind.TS
}

function r13ResolveModuleAbs(fromAbs, spec) {
  let bases = []
  if (spec.startsWith('.')) bases.push(path.resolve(path.dirname(fromAbs), spec))
  else if (spec.startsWith('@/')) {
    const rest = spec.slice(2)
    bases = [path.join(ROOT, 'apps/web/src', rest), path.join(ROOT, 'apps/web', rest)]
  } else return null
  for (const base of bases) {
    for (const cand of [
      base,
      ...R13_IMPORT_EXTS.map((e) => base + e),
      ...R13_IMPORT_EXTS.map((e) => path.join(base, 'index' + e)),
    ]) {
      try {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand
      } catch {
        /* ignore */
      }
    }
  }
  return null
}

function r13EvalConstNode(n, map, depth = 0) {
  if (!n || depth > 8) return null
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text
  if (ts.isParenthesizedExpression(n) || ts.isAsExpression?.(n) || ts.isSatisfiesExpression?.(n)) {
    return r13EvalConstNode(n.expression, map, depth + 1)
  }
  if (ts.isIdentifier(n)) return map.get(n.text) ?? null
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const l = r13EvalConstNode(n.left, map, depth + 1)
    const r = r13EvalConstNode(n.right, map, depth + 1)
    return l !== null && r !== null ? l + r : null
  }
  if (ts.isTemplateExpression(n)) {
    let s = n.head.text
    for (const sp of n.templateSpans) {
      const v = r13EvalConstNode(sp.expression, map, depth + 1)
      s += v === null ? ' __X__' : v
      s += sp.literal.text
    }
    return s
  }
  if (ts.isConditionalExpression(n)) {
    const a = r13EvalConstNode(n.whenTrue, map, depth + 1)
    const b = r13EvalConstNode(n.whenFalse, map, depth + 1)
    if (a !== null && b !== null) return `${a} ${b}`
    return a ?? b
  }
  if (ts.isCallExpression(n)) {
    const parts = n.arguments.map((a) => r13EvalConstNode(a, map, depth + 1))
    if (parts.some((p) => p !== null)) return parts.filter((p) => p !== null).join(' ')
    return null
  }
  return null
}

function r13ConstMapOf(absFile, stack = new Set()) {
  if (r13ConstCache.has(absFile)) return r13ConstCache.get(absFile)
  const map = new Map()
  if (stack.has(absFile)) return map
  stack.add(absFile)
  r13ConstCache.set(absFile, map)
  let sf
  try {
    if (!fs.existsSync(absFile)) return map
    const src = fs.readFileSync(absFile, 'utf8')
    sf = ts.createSourceFile(absFile, src, ts.ScriptTarget.Latest, true, r13ScriptKindOf(absFile))
  } catch {
    return map
  }
  const decls = []
  const collect = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) decls.push(n)
    ts.forEachChild(n, collect)
  }
  collect(sf)
  for (let pass = 0; pass < 2; pass++) {
    for (const d of decls) {
      if (map.has(d.name.text)) continue
      const v = r13EvalConstNode(d.initializer, map)
      if (v !== null) map.set(d.name.text, v)
    }
  }
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue
    const nb = st.importClause?.namedBindings
    if (!nb || !ts.isNamedImports(nb)) continue
    const target = r13ResolveModuleAbs(absFile, st.moduleSpecifier.text)
    if (!target) continue
    const tmap = r13ConstMapOf(target, stack)
    for (const el of nb.elements) {
      const imported = el.propertyName ? el.propertyName.text : el.name.text
      const local = el.name.text
      if (map.has(local)) continue
      if (tmap.has(imported)) map.set(local, tmap.get(imported))
    }
  }
  stack.delete(absFile)
  return map
}

function r13ClassTokens(open, sf, rel) {
  const literalToks = r9ClassTokens(open, sf)
  const attr = open.attributes.properties.find(
    (a) => ts.isJsxAttribute(a) && a.name.getText(sf) === 'className',
  )
  if (!attr || !attr.initializer) return literalToks
  if (!ts.isJsxExpression(attr.initializer) || !attr.initializer.expression) return literalToks
  const expr = attr.initializer.expression
  // 纯字符串字面量沿用原行为(零额外依赖);表达式/标识符才做常量解析。
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return literalToks
  const consts = r13ConstMapOf(path.resolve(ROOT, rel))
  const text = r13EvalConstNode(expr, consts)
  if (text === null) return literalToks
  return text.split(/\s+/).filter(Boolean)
}

function r13FramesOf(rel, src) {
  const frames = []
  if (!/(?:<input[\s/>]|<textarea[\s/>]|<select[\s/>])/.test(src)) return frames
  const kind = /\.(?:tsx|jsx)$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  let sf
  try {
    sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind)
  } catch {
    return frames
  }
  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node
      const tag = open.tagName.getText(sf)
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        let typeVal = ''
        for (const a of open.attributes.properties) {
          if (ts.isJsxAttribute(a) && a.name.getText(sf) === 'type') {
            const init = a.initializer
            if (init && ts.isStringLiteral(init)) typeVal = init.text
          }
        }
        const toks = r13ClassTokens(open, sf, rel)
        const skip =
          R13_SKIP_TYPES.has(typeVal) ||
          toks.includes('sr-only') ||
          toks.some((t) => /^!?border-0$/.test(t))
        const drawsOwnFrame =
          !skip &&
          toks.some((t) => /^!?border(?:-[trblxyse])?(?:-2)?$/.test(t)) &&
          toks.some((t) => /border-line-/.test(t))
        if (drawsOwnFrame) {
          const line0 = sf.getLineAndCharacterOfPosition(open.getStart(sf)).line
          frames.push({ line: line0 + 1, tag })
        }
      }
      if (ts.isJsxElement(node)) {
        for (const child of node.children) visit(child)
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return frames
}

const r13Current = []
for (const rel of filesToScan) {
  if (!PAGE_LAYER.test(rel)) continue
  if (!/\.(?:tsx|jsx)$/.test(rel)) continue
  const src = readBlob(rel)
  if (!src) continue
  const frames = r13FramesOf(rel, src)
  if (frames.length) r13Current.push({ rel, frames })
}
if (r13Current.length) {
  let headMap = new Map()
  try {
    headMap = catBatch(
      ROOT,
      r13Current.map((x) => `HEAD:${x.rel}`),
    )
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:R13 取 HEAD 基线失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
  for (const { rel, frames } of r13Current) {
    const headSrc = headMap.get(`HEAD:${rel}`) ?? null
    const headFrames = headSrc ? r13FramesOf(rel, normalizeHeadStroke(headSrc)) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行<${f.tag}>`)
        .join('、')
      add(
        'R13',
        rel,
        frames[0].line,
        `页面层手写输入控件自带描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};请改用 @ihui/ui-react 的 Input/Textarea(外层由 InputShell 托管描边)`,
      )
    }
  }
}

if (violations.length === 0) {
  console.log(
    `[check-border-system] ✅ 描边体系 ${LINE_ROLES.length} 个线型(封闭词表) + 三档宽度封闭词表通过(${isStaged ? '索引面' : '工作树'})`,
  )
  process.exit(0)
}
console.error(`[check-border-system] ❌ 发现 ${violations.length} 条描边违规:`)
const shown = process.env.IHUI_BORDER_SHOW_ALL ? violations : violations.slice(0, 200)
for (const v of shown) {
  console.error(`  ${v.rule} ${v.file}${v.line ? `:${v.line}` : ''} — ${v.detail}`)
}
if (violations.length > shown.length)
  console.error(`  … 另有 ${violations.length - shown.length} 条`)
console.error(
  '修复:全端只认 7 个线型(border-line-*/ring-line-*/outline-line-*/--color-line-*/tokens.line.*;divider/container/container-strong/inverse/focus/selected/danger,契约表 line-roles.ts);旧 stroke-* 第二套命名已删除,不得回潮。描边禁叠 /N(要更淡用 divider,不要调透明度),宽度只认三档(STROKE_WIDTH / border / border-2 / 2rpx / 4rpx)。',
)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
