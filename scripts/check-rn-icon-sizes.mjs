#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:RN / 共享屏图标尺寸统一 token(零容忍,只拦新增;2026-12-17 立,同日第二轮加固)
 *
 * 立因(李总 2026-12-17 真机反馈「图标为啥不一样大呢?为啥不是统一 token」):
 *   全项目审计发现大量图标尺寸绕开 ICON_SIZES:
 *   - 拿 `rnGeometry.glyphMd/glyphSm/controlGlyph`(第二份真相)与 `rnType.*.size`(拿字号当图标尺寸);
 *   - 本地常量/共享 spec/二维码画布/封装组件默认值散裸数字;
 *   - 顶栏动作不统一、按钮内图标不看按钮档位、Text/emoji 字形与 lucide 图标不同档;
 *   - 动态 `renderIcon({ size: 28 })` / `dense ? 22 : ...` 这类对象字面量表达式漏网。
 *   已全量收编到 `ICON_SIZES`(八档)、`DISPLAY_GLYPH_SIZES`(展示图形/二维码)与 `GLYPH_BOX_SIZES`(emoji 盒),本门防回潮。
 *
 * 判据(纯 AST,不靠正则猜):
 *   A 任何 JSX 的 `size={数字}` 一律红;lucide / Loading / Spinner / 名字带 Icon|Glyph / 自定义品牌图标
 *     及二维码组件(QRCode/QRCodeSvg)的 size 还必须整段表达式中不含数字字面量、不取 rnType.*.size / rnGeometry.*;
 *     二维码画布的 size 必须取 `DISPLAY_GLYPH_SIZES.*`;
 *   B `iconSize` / `glyphSize` / `defaultIconSize` 与图标描述对象(`{ name|color|strokeWidth, size }`)里的 size
 *     不得写死数字,不得取 rnType.*.size / rnGeometry.*;
 *   C 参数/解构默认值 `size = 数字` 必须红(头像盒等非图标默认值在 ALLOWED_SIZE_DEFAULTS 逐条留痕);
 *   D 变量声明名字含 ICON|GLYPH|QR_SIZE|EMOJI_SIZE|DIAMOND_FONT_SIZE|QR_CLOSE_FONT_SIZE 的常量不得写死数字或取 rnType.*.size;
 *   E 样式键含 Icon|Glyph|Emoji 的 `fontSize` 不得取 rnType.*.size 或数字字面量(Text/emoji 字形也走 token);
 *   F `<Button>` 内图标尺寸按按钮档位收口:mini / icon-3xs → ICON_SIZES.sm(14),
 *     icon-xl → ICON_SIZES.xl(20),其余 → ICON_SIZES.md(16);
 *     顶栏按钮不再允许 ICON_SIZES['4xl'](32),顶栏图标由 H 统一收敛到 NAVBAR_ACTION_GLYPH_PX(24)。
 *   G `<Avatar>` 的 size 是头像盒直径,组件契约允许逻辑 px 数字或 xs/sm/md/lg/xl 档,
 *     不按图标字形尺寸判(避免把头像盒当成 lucide 图标)。
 *   H 顶栏单一真相源: `<PageShell.Header>`、`PageShell` 的 `actions` / `header` 插槽与
 *     RN `<NavBar rightAction={...}>` 内的所有 JSX `size={...}` 图标尺寸必须严格为
 *     `NAVBAR_ACTION_GLYPH_PX`(24dp),唯一例外是 `<Avatar size={...}>` 头像盒;
 *     禁止 ICON_SIZES['4xl']/ICON_SIZES.md/裸数字/任何别名。
 *     这样并发提交把总管页或任意 PageShell.actions 顶栏回退成 32dp 会在
 *     pre-commit(--staged)与 guardian(HEAD)双面拦红。
 *
 * 取材纪律:与 check-rn-ui-single-source 同面 —— `--staged` 判索引面、默认 HEAD 面、
 * `--worktree` 仅人工复核;取不到输入 exit 2 显式未判定。`--dir <path>` 可对任意目录做本地审计。
 *
 * 用法:
 *   node scripts/check-rn-icon-sizes.mjs              判 HEAD 面
 *   node scripts/check-rn-icon-sizes.mjs --staged     判索引面(提交链)
 *   node scripts/check-rn-icon-sizes.mjs --worktree   判工作区(人工)
 *   node scripts/check-rn-icon-sizes.mjs --self-test  跑内置判据用例
 *   node scripts/check-rn-icon-sizes.mjs --dir <dir>  判指定目录(审计/回归用)
 *
 * 应急:HUSKY_SKIP_RN_ICON_SIZES=1(判据确有误报时用,须在提交信息写定向说明)
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import {
  Undetermined,
  catBatch,
  gitRaw,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'

export const SCAN_ROOTS = [
  'apps/mobile-rn/src',
  'packages/app/src',
  'packages/ui-native/src',
  'packages/shared/src/ui',
]
const CODE_RE = /\.(ts|tsx|jsx)$/

/** 历史盒子/角标/字体常量:名字里带 ICON/GLYPH/QR/EMOJI 但不是图标实绘尺寸,逐条留痕。 */
export const ALLOWED_NUMERIC_CONSTANTS = new Map([
  [
    'apps/mobile-rn/src/components/BottomActionBar.tsx:ICON_BUTTON_SIZE',
    '底部操作条点击热区盒(44),不是字形墨迹',
  ],
  [
    'apps/mobile-rn/src/components/ConfirmPurchasePopUp.tsx:ICON_BG_SIZE',
    '商品图标底板盒(48),不是字形墨迹',
  ],
  [
    'apps/mobile-rn/src/components/FunctionBlockColumn.tsx:ICON_SIZE',
    '功能块图标圆形底板盒(44),不是字形墨迹',
  ],
  [
    'apps/mobile-rn/src/components/GlobalFloatBox.tsx:ICON_SIZE',
    '悬浮球图标容器盒(36),不是字形墨迹',
  ],
  [
    'apps/mobile-rn/src/components/ShareSheet.tsx:ICON_TILE',
    '分享面板图标块容器盒(56),不是图标墨迹',
  ],
  [
    'packages/shared/src/ui/bottom-action-bar-spec.ts:BOTTOM_ACTION_BAR_ICON_CARD_WIDTH_PX',
    '图标卡片宽度',
  ],
  [
    'packages/shared/src/ui/bottom-action-bar-spec.ts:BOTTOM_ACTION_BAR_ICON_CARD_HEIGHT_PX',
    '图标卡片高度',
  ],
  [
    'packages/shared/src/ui/bottom-action-bar-spec.ts:BOTTOM_ACTION_BAR_ICON_CARD_LABEL_PX',
    '图标卡片标签字号',
  ],
  ['packages/shared/src/ui/empty-state-spec.ts:EMPTY_ICON_BOX_PX', '空态图标圆形底板盒(64)'],
  [
    'packages/shared/src/ui/empty-state-spec.ts:EMPTY_DENSE_GLYPH_PX',
    '空态 dense 图标圆形底板盒(44)',
  ],
  [
    'packages/shared/src/ui/input-area-spec.ts:INPUT_AREA_LEGACY_GLYPH_LINE_PX',
    '旧版字形行高,不是图标尺寸',
  ],
  [
    'packages/shared/src/ui/login-popup-spec.ts:LOGIN_POPUP_ICON_BADGE_SIZE_PX',
    '资料卡行首图标徽标底板盒(20)',
  ],
  [
    'packages/shared/src/ui/model-config-dialog-spec.ts:MODEL_CONFIG_AUDIO_MENU_ICON_PX',
    '音频菜单图标底板盒(40)',
  ],
])

/** 非图标语义的 size 默认值,逐条留痕。 */
export const ALLOWED_SIZE_DEFAULTS = new Map([
  [
    'packages/app/src/features/category-detail/AgentAvatar.tsx:size',
    '头像容器/图片尺寸(40),不是图标墨迹',
  ],
])

/** 名字带 Icon/Text 但承载的是首字母/文字徽标(不是图标字形),继续走 rnType 字体档。 */
export const ALLOWED_TEXT_STYLES = new Map([
  [
    'apps/mobile-rn/src/components/common/PaymentMethodOption.tsx:iconText',
    '图标位文本兜底:方法 emoji 或首字母,按文字排版走 rnType',
  ],
  [
    'packages/app/src/features/agent-market/AgentMarketScreen.tsx:cardIconText',
    '卡片首字母徽标,不是图标墨迹',
  ],
  [
    'packages/app/src/features/ai-group/AiGroupScreen.tsx:cardIconText',
    '卡片首字母徽标,不是图标墨迹',
  ],
  [
    'packages/app/src/features/token-value/TokenValueScreen.tsx:recordIconText',
    '充值/消耗文字徽标,不是图标墨迹',
  ],
  [
    'packages/app/src/features/model-income/ModelIncomeScreen.tsx:payIconText',
    '微信提现文字徽标,不是图标墨迹',
  ],
  [
    'packages/app/src/features/model-plaza/ModelPlazaScreen.tsx:providerTabIconText',
    '厂商首字母徽标,不是图标墨迹',
  ],
])

const require = createRequire(import.meta.url)
const ts = require('typescript')

function lineCol(sf, pos) {
  const lc = sf.getLineAndCharacterOfPosition(pos)
  return `${lc.line + 1}:${lc.character + 1}`
}

function unwrap(node) {
  let cur = node
  while (
    cur &&
    (ts.isParenthesizedExpression(cur) ||
      ts.isAsExpression(cur) ||
      ts.isNonNullExpression(cur) ||
      ts.isSatisfiesExpression?.(cur))
  )
    cur = cur.expression
  return cur
}

function numericLiteralValue(node) {
  if (!node) return null
  if (ts.isParenthesizedExpression(node)) return numericLiteralValue(node.expression)
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return -Number(node.operand.text)
  }
  return null
}

function collectNumericLiterals(node, out = []) {
  if (!node) return out
  if (ts.isNumericLiteral(node)) {
    out.push(node)
    return out
  }
  if (ts.isTypeNode(node)) return out
  ts.forEachChild(node, (c) => {
    collectNumericLiterals(c, out)
  })
  return out
}

function containsNode(node, pred) {
  if (!node) return false
  if (pred(node)) return true
  let hit = false
  ts.forEachChild(node, (c) => {
    if (!hit && containsNode(c, pred)) hit = true
  })
  return hit
}

function isRnGeometryGlyph(node) {
  const cur = unwrap(node)
  if (!cur || !ts.isPropertyAccessExpression(cur)) return false
  const obj = cur.expression
  const name = cur.name.text
  return (
    ts.isIdentifier(obj) &&
    obj.text === 'rnGeometry' &&
    ['glyphMd', 'glyphSm', 'controlGlyph'].includes(name)
  )
}

function isRnTypeSize(node) {
  const cur = unwrap(node)
  if (!cur || !ts.isPropertyAccessExpression(cur) || cur.name.text !== 'size') return false
  const obj = cur.expression
  return (
    ts.isPropertyAccessExpression(obj) &&
    ts.isIdentifier(obj.expression) &&
    obj.expression.text === 'rnType'
  )
}

function isDisplayGlyphSizesRef(node) {
  const cur = unwrap(node)
  if (!cur) return false
  if (ts.isPropertyAccessExpression(cur) || ts.isElementAccessExpression(cur)) {
    return ts.isIdentifier(cur.expression) && cur.expression.text === 'DISPLAY_GLYPH_SIZES'
  }
  return false
}

function isIconishTag(tag, lucideNames, loadingNames) {
  if (lucideNames.has(tag) || loadingNames.has(tag)) return true
  if (tag === 'Loading' || tag === 'Spinner' || tag === 'PanelLeftRounded') return true
  const base = tag.split('.').pop() || tag
  return /Icon|Glyph|Brand/.test(base)
}

function isQrTag(tag) {
  const base = tag.split('.').pop() || tag
  return /^QRCode(?:Svg|Styled)?$/.test(base)
}

function propKeyText(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
    return name.text
  return name.getText()
}

function styleKeyOfFontSize(node, sf) {
  // 找 `styleKey: { fontSize: ... }` 的 styleKey
  let cur = node.parent
  while (cur && !ts.isPropertyAssignment(cur)) cur = cur.parent
  if (!cur) return ''
  return propKeyText(cur.name)
}

const ICON_OBJECT_KEYS = new Set(['color', 'strokeWidth'])

function scanSource(rel, text) {
  const out = []
  const sf = ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const lucideNames = new Set()
  const loadingNames = new Set()
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue
    const mod = st.moduleSpecifier.text
    const clause = st.importClause
    const bindings = clause?.namedBindings
    if (!bindings || !ts.isNamedImports(bindings)) continue
    if (mod === 'lucide-react-native' || mod === 'lucide-react') {
      for (const el of bindings.elements) lucideNames.add(el.name.text)
    }
    if (mod === '@ihui/ui-native' || mod === '@ihui/rn-app') {
      for (const el of bindings.elements) {
        const imported = (el.propertyName || el.name).text
        if (imported === 'Loading') loadingNames.add(el.name.text)
        if (imported === 'Spinner') loadingNames.add(el.name.text)
      }
    }
  }
  const push = (node, msg) => out.push(`${rel}:${lineCol(sf, node.getStart(sf))} ${msg}`)

  /** 顶栏块归属:PageShell.Header 或 RN NavBar.rightAction 插槽;返回上下文名,否则空串。 */
  function topbarContextOf(node) {
    let cur = node.parent
    while (cur) {
      if (ts.isJsxElement(cur)) {
        const tag = cur.openingElement.tagName.getText(sf).replace(/\s+/g, '')
        if (tag === 'PageShell.Header') return 'PageShell.Header'
      } else if (ts.isJsxSelfClosingElement(cur)) {
        const tag = cur.tagName.getText(sf).replace(/\s+/g, '')
        if (tag === 'PageShell.Header') return 'PageShell.Header'
      } else if (ts.isJsxAttribute(cur)) {
        const attrName = cur.name.getText(sf)
        const attrs = cur.parent
        const holder = attrs ? attrs.parent : null
        if (holder && (ts.isJsxOpeningElement(holder) || ts.isJsxSelfClosingElement(holder))) {
          const rawTag = holder.tagName.getText(sf).replace(/\s+/g, '')
          const base = rawTag.split('.').pop() || ''
          if (attrName === 'rightAction' && base === 'NavBar') return 'NavBar.rightAction'
          if ((attrName === 'actions' || attrName === 'header') && rawTag === 'PageShell') {
            return `PageShell.${attrName}`
          }
        }
      }
      cur = cur.parent
    }
    return ''
  }

  function checkButtonIcons(buttonOpening) {
    const open = buttonOpening
    let sizeAttr = null
    let dynamicSize = false
    for (const a of open.attributes.properties) {
      if (ts.isJsxAttribute(a) && a.name.getText(sf) === 'size' && a.initializer) {
        if (ts.isStringLiteral(a.initializer)) sizeAttr = a.initializer.text
        else if (ts.isJsxExpression(a.initializer)) dynamicSize = true
      }
    }
    // 包装型按钮（CloseButton 等）的档位由调用方决定，静态判不出图标档位时不误报。
    if (dynamicSize) return
    const parentEl = open.parent
    if (!parentEl || !ts.isJsxElement(parentEl)) return
    const btnLabel = sizeAttr || 'default'
    const expectedIcon =
      sizeAttr === 'mini' || sizeAttr === 'icon-3xs'
        ? 'ICON_SIZES.sm'
        : sizeAttr === 'icon-xl'
          ? 'ICON_SIZES.xl'
          : 'ICON_SIZES.md'
    const visitChild = (child) => {
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
        const openNode = ts.isJsxElement(child) ? child.openingElement : child
        const tag = openNode.tagName.getText(sf)
        if (tag.split('.').pop() === 'Button') return
        if (isIconishTag(tag, lucideNames, loadingNames)) {
          for (const a of openNode.attributes.properties) {
            if (
              !ts.isJsxAttribute(a) ||
              a.name.getText(sf) !== 'size' ||
              !a.initializer ||
              !ts.isJsxExpression(a.initializer)
            )
              continue
            const expr = a.initializer.expression
            const txt = expr.getText(sf).replace(/\s+/g, '')
            const isTopbarGlyph = txt === 'NAVBAR_ACTION_GLYPH_PX'
            const ok = isTopbarGlyph || txt === expectedIcon
            if (!ok) {
              push(
                expr,
                `<Button size="${btnLabel}"> 内图标尺寸 ${txt} 与按钮档位口径不符(mini/icon-3xs→ICON_SIZES.sm,icon-xl→ICON_SIZES.xl,其余→ICON_SIZES.md;顶栏动作走 NAVBAR_ACTION_GLYPH_PX)`,
              )
            }
          }
        }
        for (const k of ts.isJsxElement(child) ? child.children : []) visitChild(k)
      } else {
        ts.forEachChild(child, visitChild)
      }
    }
    for (const ch of parentEl.children) visitChild(ch)
  }

  const visit = (node) => {
    if (ts.isPropertyAccessExpression(node)) {
      if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'rnGeometry' &&
        ['glyphMd', 'glyphSm', 'controlGlyph'].includes(node.name.text)
      ) {
        push(node, `rnGeometry.${node.name.text} 是第二份图标档,改用 ICON_SIZES.*`)
      }
    }
    const isJsx = ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)
    if (isJsx && node.attributes) {
      const tag = node.tagName.getText(sf)
      const baseTag = tag.split('.').pop() || tag
      const iconish = isIconishTag(tag, lucideNames, loadingNames)
      const qr = isQrTag(tag)
      const topbar = topbarContextOf(node)
      for (const a of node.attributes.properties) {
        if (!ts.isJsxAttribute(a) || !a.initializer || !ts.isJsxExpression(a.initializer)) continue
        const prop = a.name.getText(sf)
        const expr = a.initializer.expression
        if (!expr) continue
        if (prop === 'size') {
          // Avatar 的 size 是头像盒直径(组件契约允许逻辑 px),不是图标字形尺寸。
          if (baseTag === 'Avatar') continue
          if (topbar) {
            const topbarTxt = expr.getText(sf).replace(/\s+/g, '')
            if (topbarTxt !== 'NAVBAR_ACTION_GLYPH_PX') {
              push(
                expr,
                `${topbar} 顶栏 <${tag}> size={${expr.getText(sf)}} 必须走 NAVBAR_ACTION_GLYPH_PX(24dp),不得写死数字/取其他尺寸档`,
              )
            }
            continue
          }
          const nums = collectNumericLiterals(expr)
          const hasTypeOrGeo = containsNode(expr, (n) => isRnTypeSize(n) || isRnGeometryGlyph(n))
          if (qr) {
            if (!isDisplayGlyphSizesRef(expr)) {
              push(
                expr,
                `<${tag}> size 必须取 DISPLAY_GLYPH_SIZES.*(二维码画布统一档),不得写死数字/本地常量`,
              )
            }
          } else if (iconish) {
            if (nums.length > 0)
              push(
                expr,
                `<${tag}> size={${expr.getText(sf)}} 内含写死裸数字;交互图标取 ICON_SIZES.*,展示图形取 DISPLAY_GLYPH_SIZES.*`,
              )
            if (hasTypeOrGeo)
              push(expr, `<${tag}> size 不得取 rnType.*.size / rnGeometry.glyph*;改 ICON_SIZES.*`)
          } else {
            if (nums.length > 0)
              push(expr, `<${tag}> size={${expr.getText(sf)}} 写死数字;图标尺寸请取统一 token`)
            if (hasTypeOrGeo)
              push(expr, `<${tag}> size 不得取 rnType.*.size / rnGeometry.glyph*;改 ICON_SIZES.*`)
          }
        } else if (prop === 'iconSize' || prop === 'glyphSize' || prop === 'defaultIconSize') {
          const nums = collectNumericLiterals(expr)
          if (nums.length > 0)
            push(expr, `<${tag}> ${prop}={${expr.getText(sf)}} 写死裸数字;改 ICON_SIZES.*`)
          if (containsNode(expr, (n) => isRnTypeSize(n) || isRnGeometryGlyph(n)))
            push(expr, `<${tag}> ${prop} 不得取 rnType.*.size / rnGeometry.glyph*;改 ICON_SIZES.*`)
        }
      }
      if (baseTag === 'Button' && !topbar) checkButtonIcons(node)
    }
    if (ts.isObjectLiteralExpression(node)) {
      let sizeProp = null
      let hasIconSibling = false
      for (const p of node.properties) {
        if (!ts.isPropertyAssignment(p)) continue
        const k = propKeyText(p.name)
        if (k === 'size' || k === 'iconSize' || k === 'glyphSize' || k === 'defaultIconSize')
          sizeProp = { key: k, node: p }
        if (ICON_OBJECT_KEYS.has(k)) hasIconSibling = true
      }
      if (sizeProp && (hasIconSibling || sizeProp.key !== 'size')) {
        const init = sizeProp.node.initializer
        const nums = collectNumericLiterals(init)
        if (nums.length > 0)
          push(init, `图标描述对象 ${sizeProp.key}: ${init.getText(sf)} 写死裸数字;改 ICON_SIZES.*`)
        if (containsNode(init, (n) => isRnTypeSize(n) || isRnGeometryGlyph(n)))
          push(
            init,
            `图标描述对象 ${sizeProp.key} 不得取 rnType.*.size / rnGeometry.glyph*;改 ICON_SIZES.*`,
          )
      }
    }
    if (ts.isPropertyAssignment(node)) {
      const key = propKeyText(node.name)
      if (key === 'iconSize' || key === 'glyphSize' || key === 'defaultIconSize') {
        const nums = collectNumericLiterals(node.initializer)
        if (nums.length > 0)
          push(node, `${key}: ${node.initializer.getText(sf)} 写死裸数字;改 ICON_SIZES.*`)
        if (containsNode(node.initializer, (n) => isRnTypeSize(n) || isRnGeometryGlyph(n)))
          push(node, `${key} 不得取 rnType.*.size / rnGeometry.glyph*;改 ICON_SIZES.*`)
      }
      if (key === 'fontSize') {
        const styleKey = styleKeyOfFontSize(node, sf)
        const isIconishKey = styleKey === 'icon' || /(Icon|Glyph|Emoji)(Text)?$/i.test(styleKey)
        if (
          isIconishKey &&
          !/(Avatar|Initial|Fallback)/i.test(styleKey) &&
          !ALLOWED_TEXT_STYLES.has(`${rel}:${styleKey}`)
        ) {
          const nums = collectNumericLiterals(node.initializer)
          if (nums.length > 0)
            push(
              node,
              `样式 ${styleKey}.fontSize 写死裸数字 ${node.initializer.getText(sf)};图标/emoji 字形改 ICON_SIZES.* 或 GLYPH_BOX_SIZES.*`,
            )
          if (containsNode(node.initializer, (n) => isRnTypeSize(n)))
            push(
              node,
              `样式 ${styleKey}.fontSize 不得取 rnType.*.size(字号不是图标尺寸);改 ICON_SIZES.* 或 GLYPH_BOX_SIZES.*`,
            )
        }
      }
    }
    if (
      (ts.isParameter(node) || ts.isBindingElement(node)) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'size' &&
      node.initializer
    ) {
      const nums = collectNumericLiterals(node.initializer)
      if (nums.length > 0 && !ALLOWED_SIZE_DEFAULTS.has(`${rel}:size`)) {
        push(node, `size 默认值 ${node.initializer.getText(sf)} 写死裸数字;改 ICON_SIZES.*`)
      }
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const name = node.name.text
      if (/ICON|GLYPH|QR_SIZE|EMOJI_SIZE|DIAMOND_FONT_SIZE|QR_CLOSE_FONT_SIZE/.test(name)) {
        const allowed = ALLOWED_NUMERIC_CONSTANTS.get(`${rel}:${name}`)
        if (!allowed) {
          const n = numericLiteralValue(node.initializer)
          if (n !== null)
            push(
              node,
              `常量 ${name} 写死数字 ${n};图标尺寸改 ICON_SIZES.*,展示图形改 DISPLAY_GLYPH_SIZES.*`,
            )
          if (isRnTypeSize(node.initializer))
            push(node, `常量 ${name} 不得取 rnType.*.size(字号不是图标尺寸);改 ICON_SIZES.*`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

function walkDir(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (['__tests__', 'tests', 'node_modules', 'dist'].includes(e.name)) continue
      walkDir(join(dir, e.name), out)
    } else if (CODE_RE.test(e.name) && !/\.(test|spec)\./.test(e.name)) {
      out.push(join(dir, e.name))
    }
  }
  return out
}

function loadLocalDirTexts(dir) {
  const texts = {}
  for (const r of SCAN_ROOTS) {
    for (const abs of walkDir(join(dir, r))) {
      texts[relative(dir, abs).replace(/\\/g, '/')] = readFileSync(abs, 'utf8')
    }
  }
  return texts
}

function faceRelPaths(root, face) {
  const all = listFaceFiles(root, face, { paths: SCAN_ROOTS })
  const inScope = (p) => SCAN_ROOTS.some((r) => p.startsWith(r + '/'))
  return all
    .filter((p) => inScope(p) && CODE_RE.test(p))
    .filter(
      (p) => !p.includes('/__tests__/') && !p.includes('/tests/') && !p.includes('/node_modules/'),
    )
}

function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0)
    throw new Undetermined(`面 ${face} 在 ${SCAN_ROOTS.join(' / ')} 下枚举到 0 个源文件`)
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) => (face === 'head' ? `HEAD:${rel}` : `:${rel}`))
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (Object.keys(texts).length === 0) throw new Undetermined(`面 ${face} 一个文件都没读到`)
  return { texts, missing, rels: rels.length }
}

export function tally(texts) {
  const byFile = {}
  const all = []
  for (const [rel, text] of Object.entries(texts)) {
    const v = scanSource(rel, text)
    if (v.length) byFile[rel] = v
    all.push(...v)
  }
  return { byFile, violations: all }
}

export function __test__() {
  const cases = [
    {
      name: 'lucide 裸数字必须红',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <X size={16} />`,
      want: 1,
    },
    {
      name: 'lucide 走 ICON_SIZES 不红',
      src: `import { X } from 'lucide-react-native'\nimport { ICON_SIZES } from '@ihui/design-tokens'\nexport const A = () => <X size={ICON_SIZES.md} />`,
      want: 0,
    },
    {
      name: 'Loading 裸数字必须红',
      src: `import { Loading } from '@ihui/ui-native'\nexport const A = () => <Loading size={20} />`,
      want: 1,
    },
    {
      name: '展示图形走 DISPLAY_GLYPH_SIZES 不红',
      src: `import { XCircle } from 'lucide-react-native'\nimport { DISPLAY_GLYPH_SIZES } from '@ihui/design-tokens'\nexport const A = () => <XCircle size={DISPLAY_GLYPH_SIZES.lg} />`,
      want: 0,
    },
    {
      name: 'rnGeometry.glyphMd 必须红',
      src: `import { X } from 'lucide-react-native'\nimport { rnGeometry } from '@ihui/design-tokens'\nexport const A = () => <X size={rnGeometry.glyphMd} />`,
      want: 2,
    },
    {
      name: 'rnType.title.size 当图标尺寸必须红',
      src: `import { rnType } from '@ihui/design-tokens'\nexport const A = () => <X size={rnType.title.size} />`,
      want: 1,
    },
    {
      name: '本地 ICON_SIZE 裸数字常量必须红',
      src: `const ICON_SIZE = 24\nexport const A = () => ICON_SIZE`,
      want: 1,
    },
    {
      name: 'iconSize 对象字段裸数字必须红',
      src: `export const A = { iconSize: 13 }`,
      want: 2,
    },
    {
      name: 'defaultIconSize JSX 裸数字必须红',
      src: `export const A = () => <Category defaultIconSize={14} />`,
      want: 1,
    },
    {
      name: '允许的历史盒子常量不红',
      src: `const ICON_SIZE = 44\nexport const A = () => ICON_SIZE`,
      rel: 'apps/mobile-rn/src/components/FunctionBlockColumn.tsx',
      want: 0,
    },
    {
      name: 'size 表达式分支里的裸数字必须红',
      src: `import { X } from 'lucide-react-native'\nexport const A = ({ d }: { d: boolean }) => <X size={d ? 22 : 20} />`,
      want: 1,
    },
    {
      name: 'icon 描述对象 size 裸数字必须红',
      src: `export const A = () => renderIcon({ name: 'x', size: 28, color: '#000' })`,
      want: 1,
    },
    {
      name: 'icon 描述对象走 ICON_SIZES 不红',
      src: `import { ICON_SIZES } from '@ihui/design-tokens'\nexport const A = () => renderIcon({ name: 'x', size: ICON_SIZES['4xl'], color: '#000' })`,
      want: 0,
    },
    {
      name: 'size 默认参数裸数字必须红',
      src: `export function A({ size = 20 }: { size?: number }) { return size }`,
      want: 1,
    },
    {
      name: 'QRCode 本地常量必须红',
      src: `const QR_SIZE = 176\nexport const A = () => <QRCode value="x" size={QR_SIZE} />`,
      want: 2,
    },
    {
      name: 'QRCode 走 DISPLAY_GLYPH_SIZES 不红',
      src: `import { DISPLAY_GLYPH_SIZES } from '@ihui/design-tokens'\nexport const A = () => <QRCode value="x" size={DISPLAY_GLYPH_SIZES.qrCanvas} />`,
      want: 0,
    },
    {
      name: '图标样式 fontSize 取 rnType 必须红',
      src: `import { rnType } from '@ihui/design-tokens'\nexport const S = { iconEmoji: { fontSize: rnType.title.size } }`,
      want: 1,
    },
    {
      name: 'Button mini 内图标必须 sm',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <Button size="mini"><X size={ICON_SIZES.md} /></Button>`,
      want: 1,
    },
    {
      name: 'Button 默认档内图标必须 md',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <Button size="sm"><X size={ICON_SIZES.sm} /></Button>`,
      want: 1,
    },
    {
      name: 'Button 顶栏旧档 4xl 必须红',
      src: `import { Plus } from 'lucide-react-native'\nexport const A = () => <Button size="regular"><Plus size={ICON_SIZES['4xl']} /></Button>`,
      want: 1,
    },
    {
      name: 'Button 顶栏共享 24dp 规格例外不红',
      src: `import { Plus } from 'lucide-react-native'\nexport const A = () => <Button size="icon-lg"><Plus size={NAVBAR_ACTION_GLYPH_PX} /></Button>`,
      want: 0,
    },
    {
      name: 'PageShell.Header 顶栏统一 NAVBAR_ACTION_GLYPH_PX 不红',
      src: `import { Plus } from 'lucide-react-native'\nexport const A = () => <PageShell.Header><Button size="icon-lg"><Plus size={NAVBAR_ACTION_GLYPH_PX} /></Button></PageShell.Header>`,
      want: 0,
    },
    {
      name: 'PageShell.Header 顶栏 4xl 必须红(总管页回退形态)',
      src: `import { Plus } from 'lucide-react-native'\nexport const A = () => <PageShell.Header><Button size="icon-lg"><Plus size={ICON_SIZES['4xl']} /></Button></PageShell.Header>`,
      want: 1,
    },
    {
      name: 'PageShell.Header 顶栏 ICON_SIZES.md 必须红',
      src: `import { Loading } from '@ihui/ui-native'\nexport const A = () => <PageShell.Header><Loading size={ICON_SIZES.md} /></PageShell.Header>`,
      want: 1,
    },
    {
      name: 'PageShell.Header 顶栏裸数字必须红',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <PageShell.Header><X size={36} /></PageShell.Header>`,
      want: 1,
    },
    {
      name: 'PageShell.Header 内 Avatar 头像盒尺寸豁免',
      src: `export const A = () => <PageShell.Header><Avatar size={36} /></PageShell.Header>`,
      want: 0,
    },
    {
      name: 'NavBar rightAction 顶栏 4xl 必须红',
      src: `import { Search } from 'lucide-react-native'\nexport const A = () => <NavBar rightAction={<Button size="icon-lg"><Search size={ICON_SIZES['4xl']} /></Button>} />`,
      want: 1,
    },
    {
      name: 'NavBar rightAction 顶栏统一 NAVBAR_ACTION_GLYPH_PX 不红',
      src: `import { Search } from 'lucide-react-native'\nexport const A = () => <NavBar rightAction={<Button size="icon-lg"><Search size={NAVBAR_ACTION_GLYPH_PX} /></Button>} />`,
      want: 0,
    },
    {
      name: 'PageShell actions 顶栏统一 NAVBAR_ACTION_GLYPH_PX 不红',
      src: `import { RefreshCw } from 'lucide-react-native'\nexport const A = () => <PageShell actions={<Button size="icon-lg"><RefreshCw size={NAVBAR_ACTION_GLYPH_PX} /></Button>}>x</PageShell>`,
      want: 0,
    },
    {
      name: 'PageShell actions 顶栏 4xl 必须红',
      src: `import { RefreshCw } from 'lucide-react-native'\nexport const A = () => <PageShell actions={<Button size="icon-lg"><RefreshCw size={ICON_SIZES['4xl']} /></Button>}>x</PageShell>`,
      want: 1,
    },
    {
      name: 'PageShell header 自定义头 4xl 必须红',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <PageShell header={<View><X size={ICON_SIZES['4xl']} /></View>}>x</PageShell>`,
      want: 1,
    },
    {
      name: 'Button 顶栏动作回落 3xl 必须红',
      src: `import { Plus } from 'lucide-react-native'\nexport const A = () => <Button size="regular"><Plus size={ICON_SIZES['3xl']} /></Button>`,
      want: 1,
    },
    {
      name: 'Button icon-3xs 内图标取 sm 不红',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <Button size="icon-3xs"><X size={ICON_SIZES.sm} /></Button>`,
      want: 0,
    },
    {
      name: 'Button icon-xl 内图标取 xl 不红',
      src: `import { X } from 'lucide-react-native'\nexport const A = () => <Button size="icon-xl"><X size={ICON_SIZES.xl} /></Button>`,
      want: 0,
    },
    {
      name: 'Button 动态 size 表达式不误报',
      src: `import { X } from 'lucide-react-native'\nexport const A = ({s}) => <Button size={s}><X size={ICON_SIZES.xl} /></Button>`,
      want: 0,
    },
    {
      name: 'Avatar 逻辑 px 尺寸不按图标判',
      src: `export const A = () => <Avatar size={48} />`,
      want: 0,
    },
  ]
  let failures = 0
  for (const c of cases) {
    const got = scanSource(c.rel || 'test.tsx', c.src).length
    const ok = got === c.want
    console.log(`${ok ? '✓' : '✗'} ${c.name} (got ${got}, want ${c.want})`)
    if (!ok) failures += 1
  }
  return failures
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    const failures = __test__()
    return failures === 0 ? 0 : 1
  }
  const dirIdx = argv.indexOf('--dir')
  if (dirIdx >= 0 && argv[dirIdx + 1]) {
    const dir = argv[dirIdx + 1]
    const texts = loadLocalDirTexts(dir)
    const res = tally(texts)
    console.log(`图标尺寸扫描 ${Object.keys(texts).length} 文件,违规 ${res.violations.length}`)
    for (const v of res.violations) console.log('  ' + v)
    return res.violations.length === 0 ? 0 : 1
  }
  const root = String(
    gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 }),
  ).trim()
  const faceSel = faceFromArgvOf(argv, { def: 'head' })
  if (faceSel.error) {
    console.error('❌ 未判定:' + faceSel.error)
    return 2
  }
  let loaded
  try {
    loaded = loadFaceTexts(root, faceSel.face)
  } catch (err) {
    console.error('❌ 未判定:' + (err && err.message ? err.message : String(err)))
    return 2
  }
  const res = tally(loaded.texts)
  console.log(
    `RN 图标尺寸统一 token 守门(面 ${faceSel.face}):扫描 ${loaded.rels} 文件,违规 ${res.violations.length}`,
  )
  if (loaded.missing > 0) console.error(`⚠️  ${loaded.missing} 个文件取不到正文,按未计入处理`)
  if (res.violations.length === 0) {
    console.log('✅ 全部图标尺寸均来自统一 token')
    return 0
  }
  console.error('❌ 发现未走统一 token 的图标尺寸:')
  for (const v of res.violations) console.error('  ' + v)
  console.error(
    "改法:交互图标取 ICON_SIZES.*(八档);空态/结果页/二维码等展示图形取 DISPLAY_GLYPH_SIZES.*;emoji 盒取 GLYPH_BOX_SIZES.*;按钮图标 mini→sm、其余→md;顶栏(PageShell.Header 与 NavBar rightAction)统一取 NAVBAR_ACTION_GLYPH_PX(24dp);禁止裸数字/rnGeometry.glyph*/rnType.*.size/ICON_SIZES['4xl'] 顶栏旧档。",
  )
  return 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let code
  try {
    code = main()
  } catch (e) {
    console.error('❌ 未判定:' + (e && e.message ? e.message : String(e)))
    code = 2
  }
  process.exit(code)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
