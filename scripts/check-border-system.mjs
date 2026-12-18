#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-border-system.mjs — 描边体系白名单守门(2026-11-15 立;2026-12-18 三层模型收敛:7 角色 + 宽度三档白名单)
 *
 * 集成位置: scripts/guardian-runner.mjs 第 **323** 项(blocking)
 *
 * 单一真相源(2026-12-18 三层模型:页面不选色,只共享组件选):
 *   - 角色 7 个: packages/design-tokens/src/styles/tokens.css 的 --color-stroke-*
 *     (subtle/default/strong/inverse/focus/selected/danger)
 *     alpha 角色 4 个(subtle/default/strong/inverse)只允许 rgba(),不透明状态色三个(focus/selected/danger)
 *     已删 10 个: warning/success/info/brand-ai 与 6 个 -soft 淡边档(状态容器改「浅底色 + 图标/文字色」,不画描边)
 *   - 宽度三档: packages/design-tokens/src/stroke.ts 的 STROKE_WIDTH(hairline 0.5 / base 1 / emphasis 2)
 *   - 分层: L1 区域容器无框(靠间距/底色分区)、L2 卡片无框(bg-card + 圆角)、L3 浮层/弹层/控件 1px default(强调 strong)、
 *     列表/表格单边分割线 subtle、反色 inverse、交互态 focus(2px 墨线)/selected、错误控件态 danger
 *
 * 判据(白名单制,不在名单内一律判红):
 *   R1  token 源头:7 角色在 :root 与 .dark 都齐;alpha 角色(subtle/default/strong/inverse)
 *       只允许 rgba(),不透明角色允许 hex/rgb/rgba;禁止 var() 指向别的色板。
 *   R2  历史别名/旧类已全量清零:border-border / border-input / border-ring / border-light /
 *       border-master-*、stroke-field(已并入 default)、--color-border/input/ring/border-medium/border-light/master-* 全仓产品代码禁入,
 *       tokens.css 也不保留兼容别名;@theme / Tailwind preset / globals / 小程序/RN 生成区不得出现。
 *   R3  描边颜色只认角色/线型:组件层(packages/ui-react、ui-native、design-tokens)只认 *-stroke-<role>(7 角色);
 *       页面层(apps/web、apps/extension、apps/mobile-rn/src、packages/app/src)只认 *-line-<role>(7 线型,
 *       契约表 packages/design-tokens/src/line-roles.ts);禁止原始调色板、主色/前景/背景类、
 *       任意值颜色 border-[#...]/ring-[var(...)];CSS 描边值的 var() 只能是 --color-stroke-* 或 --color-line-*;禁止裸色值。
 *   R4  宽度只认三档:Web/Tailwind 只允许默认 border / border-0 / border-2 与小程序 hero 显式 2rpx/4rpx;
 *       CSS 只允许 0 / 0.5px / 1px / 2px / 1rpx / 2rpx / 4rpx;RN/borderWidth 只允许 STROKE_WIDTH.*、
 *       共享规格里 AST 证实静态派生自 STROKE_WIDTH 三档的 <SPEC>.<path>.borderWidth 或 0
 *       (小程序内联 1rpx/2rpx/4rpx/rpx(2)/rpx(4));ring 宽度只允许 0/1/2。
 *   R5  四张角色表齐全且只含 7 角色:tokens.css / tailwind-preset.ts / rn-tokens.ts / token-registry.ts
 *       都必须含 7 个角色;副本里多出未登记角色(含把退役档塞回)同样判红;
 *       stroke.ts 必须导出三档宽度与小程序 rpx 换算。
 *   R6  所有描边角色一律禁叠 /N(含不透明状态色):要淡边改用浅底色 bg-xxx/N + 图标/文字色,不要画描边;要边界取原值。
 *   R7  豁免必须带理由且可审计:行内 stroke-exempt: <理由> / border-width-exempt: <理由>,
 *       文件级 stroke-exempt-file: <理由>;无理由豁免一律判红。
 *   R8  区域容器禁四边描边(L1 区域容器 / L2 卡片无框,2026-12-18 三层模型收紧到全部 7 角色):结构标签(div/section/
 *       article/aside/header/footer/main/nav/form/fieldset/ul/ol/dl/figure/details)的 className 同时出现
 *       「四边 border + 任意 border-stroke-<role>」即判区域框违规(含状态色四边框、无圆角/无内边距/虚线框)。
 *       浮层(absolute/fixed/bg-popover)、交互控件(tabIndex/contentEditable/cursor-pointer/hover·focus
 *       边框/ring-stroke/扩展 role)、加载 Spinner(animate-spin)、条件分支描边与带 stroke-exempt: <理由> 的豁免除外。
 *       合规出路 = `<Section>`(L1 区域唯一载体:透明无框,或 surface="muted" 给底不给线;
 *       两端薄壳 ui-react/section.tsx、rn-app/Section.tsx,几何单源 @ihui/shared/ui/section-spec)。
 *       差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R9  输入壳内控件禁双描边(2026-12-18 立):同时具备描边与 focus-within 聚焦态的外壳(含 .ai-input-shell)
 *       内嵌的 Textarea/Input/textarea,若未由 InputShell/InputShellProvider 托管且自身没有 border-0,
 *       即为「外层一圈 + 内层一圈」双圈回归。差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R10 静态区域壳 CSS 禁回潮(2026-12-18 立):globals.css 的 .table-shell 与 surfaces.css 的
 *       .shell-page-fallback 基础规则禁止出现非零 border 声明(静态壳靠圆角/底色/间距分层,不画四边描边)。
 *   R11 RN 静息卡面禁描边(2026-12-18 立;三层模型收紧到全部 7 角色):RN 样式对象同时含 backgroundColor 为 surface.card、
 *       borderWidth: STROKE_WIDTH.* 与静态 borderColor(*.stroke.<role> / *.line.<role>)即判手写卡面回潮;
 *       浮层/弹层/停靠条/可点击控件/选择态(条件 borderColor)/带 stroke-exempt: <理由> 的显式豁免除外。
 *       差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R12 页面层禁颜色角色(2026-12-18 立):页面/业务层(apps/web、apps/extension、apps/mobile-rn/src、
 *       packages/app/src)出现 *-stroke-<role> 即红,只能写 *-line-<role>;stroke 角色降级为
 *       packages 组件内部实现细节(浮层/控件/卡面由组件自己选色,页面只回答“这条线是什么用途”)。
 *   R13 页面层手写输入控件禁自带描边(2026-12-18 立):页面/业务层裸 <input>/<textarea>/<select>
 *       的 className 同时带 border 与 border-(stroke|line)-* ⇒ 绕过共享 Input/InputShell 自绘边框。
 *       checkbox/radio/file/hidden/range/color/submit 等非文本控件、sr-only、border-0、带
 *       stroke-exempt: <理由> 的显式豁免除外。差值棘轮:锚点 = 该文件 HEAD 违规数,只拦新增。
 *   R14 未实施(有因,2026-12-18):RN 路由页(screens/)直接写 borderColor: tokens.stroke.<role>
 *       暂不设卡口——同期有并发会话在批量美化 RN 路由页(实测 48 个文件在途),新增卡口会把对方
 *       在途改动一律判红,违反"不扰动并发会话"约束。RN 页面层的线由组件给(cardSurface / Section /
 *       Input 壳),现有 tokens.stroke.* 属存量,随页面改造被组件替代;该批次合入后再立项补卡口。
 *
 * 用法: node scripts/check-border-system.mjs [--staged] [--worktree]
 * 退出: 0 通过 / 1 违规 / 2 无法判定
 */
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'
import { catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')

if (process.env.HUSKY_SKIP_BORDER_SYSTEM === '1') {
  console.log(
    '[check-border-system] HUSKY_SKIP_BORDER_SYSTEM=1 ⇒ 跳过(应急放行,提交信息须写明责任归属)',
  )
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

/** 7 角色(2026-12-18 三层模型:页面不选色;原 warning/success/info/brand-ai 与 6 个 -soft 档已删) */
const ROLES = ['subtle', 'default', 'strong', 'inverse', 'focus', 'selected', 'danger']
const ROLE_SET = new Set(ROLES)

/** 线型语义(2026-12-18 立):页面层唯一可选的描边句柄,契约表 = packages/design-tokens/src/line-roles.ts。
 *  用途只有 5 个(divider/container/focus/selected/danger);container-strong 是 container 的状态变体,
 *  inverse 是深色表面的上下文,两者都不新增语义。 */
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
/** 组件层(packages/ui-react、ui-native、design-tokens)是唯一允许直接写 stroke 颜色角色的地方,
 *  也就是描边的“颜料”;页面/业务层只回答用途。判据落在 PAGE_LAYER 的正向命中上,组件层无需单独匹配。 */
/** 页面/业务层:只许 line 线型,出现 stroke 角色即 R12。
 *  apps/miniapp-taro 已退役(机主 2026-12 定档不再维护),不纳入 R12 强制改名面,
 *  仍按原 R3 的 stroke 角色白名单检查,不再新增迁移成本。 */
const PAGE_LAYER = /^(?:apps\/(?:web|extension|mobile-rn)|packages\/app)\//
const ALPHA_ROLES = new Set(['subtle', 'default', 'strong', 'inverse'])
const roleKeyOf = (role) => role.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
const LEGACY_VAR = /--color-(stroke-field|border-medium|border-light|border|input|ring)(?![\w-])/
const LEGACY_CLASS =
  /^(?:border-(?:border|input|ring|border-medium|border-light|master-[a-z-]+)|ring-(?:ring|border|border-medium|master-[a-z-]+)|outline-(?:border|input|ring|master-[a-z-]+))(?:\/[\d.]+)?$/
/** 全工具前缀的旧描边颜色类(防回潮,含带变体前缀与透明度后缀的写法) */
const LEGACY_UTIL =
  /(?<![A-Za-z0-9_/.$\-])(?:[A-Za-z0-9_\-\[\]&=>~*+.%#]+:)*!?(?:bg|text|fill|stroke|divide|placeholder|decoration|from|via|to|shadow|caret|accent|outline|ring|border(?:-[trblxyse])?)-(?:border|input|ring|border-medium|border-light)(?:\/[\d.]+)?(?![A-Za-z0-9_-])/
/** field 档已并入 default(2026-12-18):旧字段/旧类/旧变量名一律防回潮 */
const LEGACY_STROKE_FIELD =
  /(?<![A-Za-z0-9_/.$\-])(?:[A-Za-z0-9_\-\[\]&=>~*+.%#]+:)*!?(?:bg|divide|outline|ring|border(?:-[trblxyse])?)-stroke-field(?:\/[\d.]+)?(?![A-Za-z0-9_-])/
const LEGACY_STROKE_FIELD_RN = /\bstrokeField\b|\bstroke\??\.field\b/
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
const INLINE_VALUE_ALLOW =
  /STROKE_WIDTH|stroke|Stroke|masterGoldLine|VIP_GOLD|wrapFocusInk|FOCUS_INK_BORDER|inputBorder|primaryColor|transparent|currentColor|none|inherit|string\b|number\b|ColorValue|^\s*$/

/**
 * 本门读仓库内容的**唯一**出口:按判定面走取材层(与守门 70/77/83 同口径)。
 * 取不到(该面没有这份 blob)⇒ null,调用方判 exit 2;派生失败 ⇒ 当场 exit 2,不回落另一面。
 */
let stagedBlobCache = null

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
const add = (rule, file, line, detail) => violations.push({ rule, file, line, detail })
const hasReason = (s, marker) => {
  const m = new RegExp(`${marker}\\s*:\\s*(.+)$`).exec(s)
  if (!m) return false
  const reason = m[1].replace(/\*\/.*$/, '').trim()
  return reason.length >= 6
}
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

function checkCssValue(ruleHint, file, no, prop, value, exemptWidth) {
  const v = value.trim()
  if (!v) return
  // var() 只允许 stroke 角色
  for (const m of v.matchAll(/var\(\s*(--[\w-]+)/g)) {
    const name = m[1]
    if (LEGACY_VAR.test(name)) add('R2', file, no, `${prop} 使用历史别名 ${name}`)
    else {
      const sm = /^--color-stroke-(.+)$/.exec(name)
      const lm = /^--color-line-(.+)$/.exec(name)
      if (sm) {
        if (!ROLE_SET.has(sm[1])) add('R3', file, no, `${prop} 使用非 stroke 角色变量 ${name}`)
      } else if (lm) {
        if (!LINE_ROLE_SET.has(lm[1])) add('R3', file, no, `${prop} 使用非线型变量 ${name}`)
      } else {
        add('R3', file, no, `${prop} 使用非描边角色变量 ${name}`)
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
  if (exemptWidth) return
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

function roleSuffixCheck(utilKind, role, opacity, file, no, token) {
  if (!ROLE_SET.has(role)) {
    add(
      'R3',
      file,
      no,
      `${token} 角色 ${role} 不在描边角色名单(7 角色:subtle/default/strong/inverse/focus/selected/danger)`,
    )
    return
  }
  if (opacity !== undefined) {
    add(
      'R6',
      file,
      no,
      `${token} 描边角色禁叠 /${opacity}(淡边改浅底色 bg-xxx/N + 图标/文字色,不画描边;要边界用原值)`,
    )
    return
  }
}

/** 线型后缀校验(2026-12-18 立):页面层只认 7 个线型键,用途只有 5 个。 */
function lineSuffixCheck(utilKind, role, opacity, file, no, token) {
  if (!LINE_ROLE_SET.has(role)) {
    add(
      'R3',
      file,
      no,
      `${token} 线型 ${role} 不在线型名单(divider/container/container-strong/inverse/focus/selected/danger;契约表 line-roles.ts)`,
    )
    return
  }
  if (opacity !== undefined) {
    add('R6', file, no, `${token} 线型禁叠 /${opacity}(要更淡用 divider,不要调透明度)`)
    return
  }
  void utilKind
}

/** R12 差值棘轮(2026-12-18 定档,§12e):索引面(本次提交的新增行)整条判红;
 *  全量/工作树面按「该文件 HEAD 同模式计数」只拦新增、存量只报数——否则页面层尚未改名的
 *  存量会把所有人判红,逼出 --no-verify。 */
const R12_HEAD_PATTERN = /(?:border(?:-[xytrblse])?-|ring-|outline-)stroke-[A-Za-z0-9-]+/g
const r12Counts = new Map()
const r12FirstLine = new Map()
function r12Note(file, no, detail) {
  if (isStaged) {
    add('R12', file, no, detail)
    return
  }
  r12Counts.set(file, (r12Counts.get(file) ?? 0) + 1)
  if (!r12FirstLine.has(file)) r12FirstLine.set(file, no)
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
      if (PAGE_LAYER.test(file)) {
        r12Note(
          file,
          no,
          `${token} 页面层禁止使用 stroke 颜色角色,改用 border-line-<divider|container|container-strong|inverse|focus|selected|danger>`,
        )
        return
      }
      roleSuffixCheck('border', sm[1], sm[2], file, no, token)
      return
    }
    const lm = /^border(?:-[xytrblse])?-line-(.+?)(?:\/(\d+))?$/.exec(token)
    if (lm) {
      lineSuffixCheck('border', lm[1], lm[2], file, no, token)
      return
    }
    if (LEGACY_CLASS.test(token) || /^border-(?:border|input|ring|light|master-)/.test(token)) {
      add('R2', file, no, `${token} 是历史描边别名,须改 stroke 角色`)
      return
    }
    if (
      /^border(?:-[xytrblse])?-(?:[3-9]|\d{2,})$/.test(token) ||
      /^border(?:-[xytrblse])?-\[(?!length:)/.test(token)
    ) {
      add('R4', file, no, `${token} 宽度超出三档或使用任意值`)
      return
    }
    add('R3', file, no, `${token} 不在描边白名单(颜色只认 stroke 角色)`)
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
      if (PAGE_LAYER.test(file)) {
        r12Note(file, no, `${token} 页面层禁止使用 stroke 颜色角色,改用 ring-line-<role>`)
        return
      }
      roleSuffixCheck('ring', sm[1], sm[2], file, no, token)
      return
    }
    const lm = /^ring-line-(.+?)(?:\/(\d+))?$/.exec(token)
    if (lm) {
      lineSuffixCheck('ring', lm[1], lm[2], file, no, token)
      return
    }
    if (LEGACY_CLASS.test(token) || /^ring-(?:border|ring|master-)/.test(token)) {
      add('R2', file, no, `${token} 是历史 ring 别名,须改 stroke 角色`)
      return
    }
    add('R3', file, no, `${token} 不在 ring 白名单(只认 stroke 角色/透明/背景遮罩)`)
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
      if (PAGE_LAYER.test(file)) {
        r12Note(file, no, `${token} 页面层禁止使用 stroke 颜色角色,改用 outline-line-<role>`)
        return
      }
      roleSuffixCheck('outline', sm[1], sm[2], file, no, token)
      return
    }
    const lm = /^outline-line-(.+?)(?:\/(\d+))?$/.exec(token)
    if (lm) {
      lineSuffixCheck('outline', lm[1], lm[2], file, no, token)
      return
    }
    if (LEGACY_CLASS.test(token) || /^outline-(?:border|ring|primary)/.test(token)) {
      add('R2', file, no, `${token} 是历史 outline 别名,须改 stroke 角色`)
      return
    }
    add('R3', file, no, `${token} 不在 outline 白名单(只认 stroke 角色)`)
    return
  }
}

// R1 · 角色源头:7 角色(alpha 4 个 + 不透明 3 个)× 亮/暗两套,alpha 角色只允许 rgba(),不允许转指其他色板
{
  const css = readBlob('packages/design-tokens/src/styles/tokens.css')
  if (css === null) {
    console.error('[check-border-system] 无法读取 tokens.css,按未判定 exit 2')
    process.exit(2)
  }
  const seen = new Map()
  css.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\/\*.*?\*\//g, '')
    const m = /^\s*--color-stroke-([a-z-]+)\s*:\s*([^;]+);/.exec(line)
    if (!m) return
    const role = m[1]
    const value = m[2].trim()
    if (role.endsWith('-rgb')) {
      if (!ROLE_SET.has(role.slice(0, -4)) || !/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(value))
        add(
          'R1',
          'packages/design-tokens/src/styles/tokens.css',
          i + 1,
          `不透明角色通道三元组非法: stroke-${role}`,
        )
      return
    }
    if (!ROLE_SET.has(role)) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        i + 1,
        `未知描边角色 stroke-${role}`,
      )
      return
    }
    if (/^var\(/.test(value)) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        i + 1,
        `stroke-${role} 不得 var() 转指: ${value}`,
      )
    } else if (ALPHA_ROLES.has(role) && !/^rgba\(/.test(value)) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        i + 1,
        `alpha 角色 stroke-${role} 必须用 rgba(): ${value}`,
      )
    } else if (!ALPHA_ROLES.has(role) && !/^(?:#[0-9a-f]{3,8}|rgba?\()/i.test(value)) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        i + 1,
        `不透明角色 stroke-${role} 值非法: ${value}`,
      )
    }
    seen.set(role, (seen.get(role) ?? 0) + 1)
  })
  for (const role of ROLES) {
    const n = seen.get(role) ?? 0
    if (n < 2) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        0,
        `stroke-${role} 需同时定义亮/暗两套(当前 ${n} 处)`,
      )
    }
  }

  // R1 补 · 线型语义(2026-12-18):7 个线型键必须齐全,且只能 var() 指向合法 stroke 角色,
  // 不另存第二份色值(否则 line 会变成第二个颜色源头)。
  const lineSeen = new Set()
  css.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\/\*.*?\*\//g, '')
    const m = /^\s*--color-line-([a-z-]+)\s*:\s*([^;]+);/.exec(line)
    if (!m) return
    const role = m[1]
    const value = m[2].trim()
    if (!LINE_ROLE_SET.has(role)) {
      add('R1', 'packages/design-tokens/src/styles/tokens.css', i + 1, `未知线型角色 line-${role}`)
      return
    }
    lineSeen.add(role)
    const target = /^var\(--color-stroke-([a-z-]+)\)$/.exec(value)
    if (!target || !ROLE_SET.has(target[1])) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        i + 1,
        `line-${role} 必须 var() 指向 --color-stroke-<role>,实际 ${value}`,
      )
    }
  })
  for (const role of LINE_ROLES) {
    if (!lineSeen.has(role)) {
      add(
        'R1',
        'packages/design-tokens/src/styles/tokens.css',
        0,
        `缺少线型 line-${role}(7 个线型键必须齐全)`,
      )
    }
  }
}

// R1 补二 · 线型名单 ↔ 契约表对账(2026-12-18):本文件顶上的 LINE_ROLES 只是取用拷贝,
// 单一真相在 packages/design-tokens/src/line-roles.ts。两份名单漂移 ⇒ R12 的放行/判红整张错位。
{
  const contract = readBlob('packages/design-tokens/src/line-roles.ts')
  if (contract === null) {
    console.error('[check-border-system] 无法读取 line-roles.ts,按未判定 exit 2')
    process.exit(2)
  }
  const block = /export const LINE_ROLES\s*=\s*\{([\s\S]*?)\n\}\s*as const/.exec(contract)
  const keys = block ? [...block[1].matchAll(/^\s{2}'?([a-z-]+)'?:\s*\{/gm)].map((x) => x[1]) : []
  const same = keys.length === LINE_ROLES.length && keys.every((k) => LINE_ROLE_SET.has(k))
  if (!same) {
    add(
      'R1',
      'packages/design-tokens/src/line-roles.ts',
      0,
      `契约表 LINE_ROLES 键[${keys.join(',') || '解析失败'}] 与守门名单[${LINE_ROLES.join(',')}] 不一致`,
    )
  }
}

// R5 · 四张角色表齐全 + 宽度单一源
{
  const SOURCES = [
    ['packages/design-tokens/src/styles/tokens.css', (role) => `--color-stroke-${role}:`],
    ['packages/design-tokens/src/tailwind-preset.ts', (role) => role],
    ['packages/design-tokens/src/rn-tokens.ts', (role) => role],
    ['packages/design-tokens/src/token-registry.ts', (role) => `--color-stroke-${role}`],
  ]
  for (const [rel, needle] of SOURCES) {
    const src = readBlob(rel)
    if (src === null) {
      console.error(`[check-border-system] 无法读取 ${rel},按未判定 exit 2`)
      process.exit(2)
    }
    if (rel.endsWith('tailwind-preset.ts') && !/stroke\s*:\s*\{/.test(src)) {
      add('R5', rel, 0, '缺少 stroke 角色表')
    }
    for (const role of ROLES) {
      const n = needle(role)
      const key = roleKeyOf(role)
      const presetStroke = rel.includes('tailwind-preset')
        ? (() => {
            const start = src.indexOf('stroke: {')
            if (start === -1) return ''
            const tail = src.slice(start, start + 3000)
            const end = tail.indexOf('\n        },')
            return end === -1 ? tail : tail.slice(0, end)
          })()
        : ''
      const present = rel.includes('tailwind-preset')
        ? new RegExp(`['"]?(?:${role}|${key})['"]?\\s*:`).test(presetStroke)
        : rel.endsWith('rn-tokens.ts')
          ? new RegExp(`\\b${key}\\s*:`).test(src)
          : src.includes(n)
      if (!present) add('R5', rel, 0, `缺角色 ${role}`)
    }
  }
  // R5 补 · 角色溢出:任何一张角色表多出 7 角色之外的新档 ⇒ 红。
  // 源头 tokens.css 由 R1「未知描边角色」先拦;这里堵的是只改副本(tailwind/rn/registry)的漏网,
  // 以及把退役档(如 field)重新塞回副本的写法。
  const strokeBlocksOf = (src) => {
    const out = []
    const re = /stroke\s*:\s*\{/g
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
  const strokeKeysOf = (block) =>
    [...block.matchAll(/(?:^|[\s,{])['"]?([a-z][a-z-]*)['"]?\s*:/g)].map((x) => x[1])
  for (const rel of [
    'packages/design-tokens/src/tailwind-preset.ts',
    'packages/design-tokens/src/rn-tokens.ts',
  ]) {
    const src = readBlob(rel) ?? ''
    if (strokeBlocksOf(src).length === 0) add('R5', rel, 0, '缺少 stroke 角色表(无法判定是否溢出)')
    for (const blockDef of strokeBlocksOf(src)) {
      for (const key of new Set(strokeKeysOf(blockDef))) {
        if (!ROLE_SET.has(key)) add('R5', rel, 0, `多出未登记描边角色 ${key}`)
      }
    }
  }
  {
    const rel = 'packages/design-tokens/src/token-registry.ts'
    const src = readBlob(rel) ?? ''
    for (const m of src.matchAll(/name:\s*'--color-stroke-([a-z-]+)'/g)) {
      if (!ROLE_SET.has(m[1])) add('R5', rel, 0, `多出未登记描边角色 ${m[1]}`)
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

  // R5 补 · 线型表(2026-12-18):tailwind-preset 必须有 line 组且七键齐全,
  // 否则 v3 两端(miniapp-taro / mobile-rn)写 border-line-* 时静默生成不出规则。
  const presetSrc = readBlob('packages/design-tokens/src/tailwind-preset.ts') ?? ''
  const lineBlockStart = presetSrc.indexOf('line: {')
  if (lineBlockStart === -1) {
    add('R5', 'packages/design-tokens/src/tailwind-preset.ts', 0, '缺少 line 线型表')
  } else {
    const tail = presetSrc.slice(lineBlockStart, lineBlockStart + 1200)
    const end = tail.indexOf('\n        },')
    const block = end === -1 ? tail : tail.slice(0, end)
    for (const role of LINE_ROLES) {
      const key = role.includes('-') ? `'${role}'` : role
      if (!new RegExp(`['"]?${key.replace(/'/g, '')}['"]?\\s*:`).test(block)) {
        add('R5', 'packages/design-tokens/src/tailwind-preset.ts', 0, `line 表缺线型 ${role}`)
      }
    }
  }
  const registrySrc = readBlob('packages/design-tokens/src/token-registry.ts') ?? ''
  for (const role of LINE_ROLES) {
    if (!registrySrc.includes(`--color-line-${role}`)) {
      add(
        'R5',
        'packages/design-tokens/src/token-registry.ts',
        0,
        `token-registry 缺线型 --color-line-${role}`,
      )
    }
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

// 文件级豁免:读整份源码看头部/任意位置是否声明 stroke-exempt-file 且带 ≥6 字理由
const fileExemptCache = new Map()
function isFileExempt(rel) {
  if (fileExemptCache.has(rel)) return fileExemptCache.get(rel)
  const src = readBlob(rel)
  let exempt = false
  if (src) {
    for (const raw of src.split(/\r?\n/)) {
      if (hasReason(raw, 'stroke-exempt-file')) {
        exempt = true
        break
      }
    }
  }
  fileExemptCache.set(rel, exempt)
  return exempt
}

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
  if (isFileExempt(file)) continue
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
  for (const { no, text: raw } of entries) {
    if (hasReason(raw, 'stroke-exempt-file')) {
      add('R7', file, no, '文件级豁免 stroke-exempt-file 只能放文件头声明,不得散落正文')
      continue
    }
    if (hasReason(raw, 'stroke-exempt') || hasReason(raw, 'border-width-exempt')) {
      // 豁免标记必须落在非注释代码行或同行注释;裸标记无理由已不满足 hasReason
      if (hasReason(raw, 'stroke-exempt')) continue
    }
    if (/stroke-exempt\s*:/.test(raw) && !hasReason(raw, 'stroke-exempt')) {
      add('R7', file, no, 'stroke-exempt 缺少 ≥6 字理由')
      continue
    }
    const exemptWidth = hasReason(raw, 'border-width-exempt')
    if (/border-width-exempt\s*:/.test(raw) && !exemptWidth) {
      add('R7', file, no, 'border-width-exempt 缺少 ≥6 字理由')
    }
    const line = (cleanLines[no - 1] ?? '').trim()
    if (!line) continue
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
    const inlineRaw = rawLines.slice(no - 1, inlineEndNo).join('\n')
    const inlineExemptColor =
      hasReason(raw, 'stroke-exempt') || hasReason(inlineRaw, 'stroke-exempt')
    const inlineExemptWidth = exemptWidth || hasReason(inlineRaw, 'border-width-exempt')

    // R2 · 历史变量名已全量清零(仅 token-registry 历史元数据注释不参与扫描;tokens.css 也不再保留兼容别名)
    if (file !== 'packages/design-tokens/src/token-registry.ts' && LEGACY_VAR.test(line)) {
      add('R2', file, no, `历史描边变量已禁用: ${LEGACY_VAR.exec(line)?.[0]}`)
    }
    if (file !== 'packages/design-tokens/src/token-registry.ts') {
      const legacyUtil = LEGACY_UTIL.exec(line)
      if (legacyUtil) add('R2', file, no, `历史描边工具类已禁用: ${legacyUtil[0]}`)
      const legacyFieldUtil = LEGACY_STROKE_FIELD.exec(line)
      if (legacyFieldUtil)
        add('R2', file, no, `stroke-field 已并入 default,禁止回潮: ${legacyFieldUtil[0]}`)
      const legacyFieldRn = LEGACY_STROKE_FIELD_RN.exec(line)
      if (legacyFieldRn)
        add('R2', file, no, `描边 field 档已并入 default,禁止回潮: ${legacyFieldRn[0]}`)
    }

    // CSS 声明式检查(含 TS/TSX 内联 CSS 字符串)
    for (const m of line.matchAll(CSS_DECL)) {
      const prop = m[1]
      const value = m[2]
      checkCssValue(file, file, no, prop, value, exemptWidth)
    }

    if (isTs) {
      // 内联 camelCase 颜色
      if (!inlineExemptColor)
        for (const m of inlineLine.matchAll(COLOR_PROP)) {
          const prop = m[1]
          const value = m[2].trim()
          if (!value) continue
          if (/^(?:string|number|ColorValue)\b/.test(value)) continue
          if (
            /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch)\s*\(|var\(\s*--color-(?!stroke-|line-)/i.test(
              value,
            )
          ) {
            if (
              !INLINE_VALUE_ALLOW.test(value) &&
              !/var\(\s*--color-(?:stroke|line)-/.test(value)
            ) {
              add('R3', file, no, `${prop} 内联原始色值/非角色变量: ${value.slice(0, 70)}`)
            }
          } else {
            const strLit = /^['"]([^'"]+)['"]$/.exec(value)
            if (
              strLit &&
              !/^(?:transparent|currentColor|none|inherit)$/.test(strLit[1]) &&
              !/^var\(--color-(?:stroke|line)-/.test(strLit[1])
            ) {
              add('R3', file, no, `${prop} 静态色值不在角色白名单: ${strLit[1]}`)
            } else if (!INLINE_VALUE_ALLOW.test(value) && !/stroke|line/i.test(value)) {
              add('R3', file, no, `${prop} 值未体现 stroke/line 角色: ${value.slice(0, 70)}`)
            }
          }
        }
      // 内联宽度
      for (const m of inlineLine.matchAll(WIDTH_PROP)) {
        const prop = m[1]
        const value = m[2].trim()
        if (!value || inlineExemptWidth) continue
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
          add('R4', file, no, `${prop} 动态宽度未声明豁免/未走 STROKE_WIDTH: ${value.slice(0, 60)}`)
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
        // 跳过 JS 对象键/属性尾部冒号(如 border: / borderColor:)
        const after = classText.slice(m.index + tok.length)
        if (after.startsWith(':')) continue
        if (!/^[A-Za-z0-9_\[\]&=>~*+.%#/-]/.test(after.charAt(0) || ' ')) {
          /* token 结束 */
        }
        if (/^[A-Za-z0-9_-]$/.test(after.charAt(0) || '')) continue
        // 跳过明显的函数/标识符片段与注释残留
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

// R12 · 差值棘轮收口:对全量/工作树面，把「页面层 stroke 颜色角色」按文件与 HEAD 计数比对，只拦新增。
if (!isStaged && r12Counts.size) {
  let headR12 = new Map()
  try {
    headR12 = catBatch(
      ROOT,
      [...r12Counts.keys()].map((f) => `HEAD:${f}`),
    )
  } catch (e) {
    console.error(
      `[check-border-system] ⏭ 未判定:R12 取 HEAD 基线失败(${e instanceof Error ? e.message : String(e)})`,
    )
    process.exit(2)
  }
  for (const [rel, count] of r12Counts) {
    const headSrc = headR12.get(`HEAD:${rel}`) ?? ''
    const headCount = (headSrc.match(R12_HEAD_PATTERN) || []).length
    if (count > headCount) {
      add(
        'R12',
        rel,
        r12FirstLine.get(rel) ?? 0,
        `页面层使用 stroke 颜色角色新增 ${count - headCount} 处(HEAD ${headCount} → 当前 ${count});页面层只回答「这条线是什么用途」,改写 border-line-<divider|container|container-strong|inverse|focus|selected|danger>`,
      )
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
  return parts.some((p) => /border-(?:stroke|line)|border-dashed|\bborder\b/.test(p.text))
}

function r8FramesOf(rel, src) {
  const frames = []
  if (!/border-(?:stroke|line)-[a-z-]+/.test(src)) return frames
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
  const srcLines = src.split(/\r?\n/)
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
          const hasStroke = toks.some((t) =>
            /^border-(?:stroke|line)-[a-z-]+$/.test(r8BareToken(t)),
          )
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
              toks.some((t) => /^!?ring-(?:stroke|line)-/.test(t)) ||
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
            let exempt = false
            const line0 = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
            const near = [srcLines[line0 - 1] ?? '', srcLines[line0] ?? '', openText].join('\n')
            const em = /stroke-exempt\s*:\s*([^\n]*)/.exec(near)
            if (em && em[1].replace(/\*\/|\}|-->|\s+$/g, '').trim().length >= 6) exempt = true
            if (!keep && !condBorder && !exempt) {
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
  if (isFileExempt(rel)) continue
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
    const headFrames = headSrc ? r8FramesOf(rel, headSrc) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行<${f.tag}>`)
        .join('、')
      add(
        'R8',
        rel,
        frames[0].line,
        `区域容器四边描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};区域容器禁画四边描边——区域用 <Section>(ui-react / rn-app,透明无框或 surface="muted" 极浅底;spec 见 @ihui/shared/ui/section-spec),需要断开只画单条 border-line-divider,状态容器改浅底色 + 图标/文字色,浮层/控件走 stroke-exempt: <理由>`,
      )
    }
  }
}

// R9 · 输入壳内控件禁双描边(InputShell/InputShellProvider 托管的控件自动去描边;手写输入壳也必须显示清零)
const R9_SHELL_TAGS = new Set(['InputShell', 'InputShellProvider'])
const R9_FIELD_TAGS = new Set(['Textarea', 'Input', 'textarea'])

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
  if (!/(?:<Textarea[\s/>]|<Input[\s/>]|<textarea[\s>])/.test(src)) return frames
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
        const hasClear = toks.some((t) => /^!?border-0$/.test(t))
        if (!hasClear) frames.push({ line, tag })
      }
      const isProvider = R9_SHELL_TAGS.has(tag)
      const hasAllBorder =
        toks.some((t) => /^!?border(?:-2)?$/.test(t)) &&
        toks.some((t) => /border-(?:stroke|line)-/.test(t)) &&
        !toks.some((t) => /^!?border-0$/.test(t))
      const ownsFocus =
        toks.some((t) => t.includes('focus-within:') && /border/.test(t)) ||
        toks.includes('ai-input-shell')
      const isShell = !isProvider && hasAllBorder && ownsFocus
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
  if (isFileExempt(rel)) continue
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
    const headFrames = headSrc ? r9FramesOf(rel, headSrc) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行<${f.tag}>`)
        .join('、')
      add(
        'R9',
        rel,
        frames[0].line,
        `输入壳内控件双描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};请用 @ihui/ui-react 的 InputShell/InputShellProvider 托管外层描边,或给内层控件加 border-0`,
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
  if (isFileExempt(rel)) continue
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
// 浮层/弹层/停靠条/共享弹窗表面组件：L3 允许描边;键名豁免只认已审计的控件/选择/停靠角色
const R11_FILE_ALLOW = new Set([
  'apps/mobile-rn/src/theme/bar-surface.ts',
  'apps/mobile-rn/src/theme/modal-surface.ts',
  'apps/mobile-rn/src/components/NotificationPanel.tsx',
  'apps/mobile-rn/src/components/PrivacyPolicyModal.tsx',
  'apps/mobile-rn/src/components/LoginPopUp.tsx',
  'apps/mobile-rn/src/components/AgentList.tsx',
  'apps/mobile-rn/src/components/SearchOverlay.tsx',
  'apps/mobile-rn/src/components/update-card-styles.ts',
  'apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx',
  'packages/app/src/components/category/CategoryMenu.tsx',
  'packages/app/src/features/llm-settings/provider-form-sheet.tsx',
  'packages/ui-native/src/button-appearance.ts',
  'packages/ui-native/src/modal-panel.tsx',
])
const R11_KEY_ALLOW = new Set([
  'selectionBar',
  'questionDock',
  'agreementModalCard',
  'identityCard',
  'editProfileInput',
  'chip',
  'add',
  'nationBox',
  'agentVarInput',
  'archivedDot',
  'genderItem',
  'modalCard',
  'posCell',
])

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
  if (R11_FILE_ALLOW.has(rel)) return frames
  if (!/borderWidth\s*:\s*STROKE_WIDTH\./.test(src)) return frames
  if (!/surface\.card\b/.test(src)) return frames
  const kind = /\.tsx$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  let sf
  try {
    sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, kind)
  } catch {
    return frames
  }
  const srcLines = src.split(/\r?\n/)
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
          /\.(?:stroke|line)\.(?:subtle|default|strong|inverse|focus|selected|danger|divider|container|container-strong)$/.test(
            bc,
          ) &&
          !/[?:]|\|\||&&/.test(bc)
        ) {
          const owner = r11OwnerOf(node)
          if (!owner || owner.kind !== 'prop' || !R11_KEY_ALLOW.has(owner.name)) {
            const line0 = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
            const near = [srcLines[line0 - 1] ?? '', srcLines[line0] ?? '', node.getText(sf)].join(
              '\n',
            )
            const em = /stroke-exempt\s*:\s*([^\n]*)/.exec(near)
            const exempt = em && em[1].replace(/\*\/|\}|-->|\s+$/g, '').trim().length >= 6
            if (!exempt)
              frames.push({
                line: line0 + 1,
                owner: owner ? `${owner.kind}:${owner.name}` : 'inline',
              })
          }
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
  if (isFileExempt(rel)) continue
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
    const headFrames = headSrc ? r11FramesOf(rel, headSrc) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行(${f.owner})`)
        .join('、')
      add(
        'R11',
        rel,
        frames[0].line,
        `RN 静息卡面描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};静息卡面用无框 cardSurface(状态容器改浅底色),浮层/控件请走结构豁免或 stroke-exempt: <理由>`,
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
  const srcLines = src.split(/\r?\n/)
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
        const toks = r9ClassTokens(open, sf)
        const skip =
          R13_SKIP_TYPES.has(typeVal) ||
          toks.includes('sr-only') ||
          toks.some((t) => /^!?border-0$/.test(t))
        const drawsOwnFrame =
          !skip &&
          toks.some((t) => /^!?border(?:-[trblxyse])?(?:-2)?$/.test(t)) &&
          toks.some((t) => /border-(?:stroke|line)-/.test(t))
        if (drawsOwnFrame) {
          const line0 = sf.getLineAndCharacterOfPosition(open.getStart(sf)).line
          const near = [
            srcLines[line0 - 1] ?? '',
            srcLines[line0] ?? '',
            srcLines[line0 + 1] ?? '',
          ].join('\n')
          const em = /stroke-exempt\s*:\s*([^\n]*)/.exec(near)
          const exempt = em && em[1].replace(/\*\/|\}|-->|\s+$/g, '').trim().length >= 6
          if (!exempt) frames.push({ line: line0 + 1, tag })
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
  if (isFileExempt(rel)) continue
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
    const headFrames = headSrc ? r13FramesOf(rel, headSrc) : []
    if (frames.length > headFrames.length) {
      const where = frames
        .slice(0, 3)
        .map((f) => `${f.line}行<${f.tag}>`)
        .join('、')
      add(
        'R13',
        rel,
        frames[0].line,
        `页面层手写输入控件自带描边新增 ${frames.length - headFrames.length} 处(HEAD ${headFrames.length} → 当前 ${frames.length}):${where};请改用 @ihui/ui-react 的 Input/Textarea(外层由 InputShell 托管描边),确需自绘请加 stroke-exempt: <理由>`,
      )
    }
  }
}

if (violations.length === 0) {
  console.log(
    `[check-border-system] ✅ 描边体系 ${ROLES.length} 角色 + 三档宽度白名单通过(${isStaged ? '索引面' : '工作树'})`,
  )
  process.exit(0)
}
console.error(`[check-border-system] ❌ 发现 ${violations.length} 条描边违规:`)
const shown = violations.slice(0, 200)
for (const v of shown) {
  console.error(`  ${v.rule} ${v.file}${v.line ? `:${v.line}` : ''} — ${v.detail}`)
}
if (violations.length > shown.length)
  console.error(`  … 另有 ${violations.length - shown.length} 条`)
console.error(
  '修复:页面层只认 7 个线型(border-line-*/ring-line-*/outline-line-*;divider/container/container-strong/inverse/focus/selected/danger,契约表 line-roles.ts);组件层(packages/ui-react、ui-native、design-tokens)保留 stroke 角色(subtle/default/strong/inverse/focus/selected/danger)。描边禁叠 /N(淡边用浅底色 bg-xxx/N + 图标/文字色,不画描边),宽度只认三档(STROKE_WIDTH / border / border-2 / 2rpx / 4rpx)。',
)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
