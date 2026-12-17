#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 守门:RN / 共享屏图标尺寸统一 token(零容忍,只拦新增;2026-12-17 立)
 *
 * 立因(李总 2026-12-17 真机反馈「图标为啥不一样大呢?为啥不是统一 token」):
 *   全项目审计发现 lucide 图标 1074 条 size 里 103 条绕开 ICON_SIZES:
 *   - 拿 `rnGeometry.glyphMd/glyphSm/controlGlyph`(第二份真相)与 `rnType.*.size`(拿字号当图标尺寸);
 *   - 本地常量/共享 spec 里散裸数字 10/12/13/14/15/16/18/20/22/24/26/28/35/36/44/48/56/64/200/240;
 *   - 大号展示图形(空态/结果页/二维码占位)没有独立家族,只能写裸数字。
 *   本轮已全量收编到 `ICON_SIZES`(八档)与 `DISPLAY_GLYPH_SIZES`(三档),本门防回潮。
 *
 * 判据(纯 AST,不靠正则猜):
 *   A lucide 图标 / Loading / Spinner / 名字带 Icon|Glyph 的包装组件,`size` 不得是数字字面量,
 *     也不得取 `rnType.*.size` 或 `rnGeometry.*`;
 *   B 任何 JSX 的 `size` / `iconSize` / `glyphSize` / `defaultIconSize` 不得取 `rnType.*.size`
 *     或 `rnGeometry.glyph*`,也不得是数字字面量(iconSize/glyphSize/defaultIconSize 全禁);
 *   C 对象字面量 `iconSize: 数字 / rnType.*.size / rnGeometry.*` 与 `glyphSize:` 同禁;
 *   D 变量声明里名字含 ICON|GLYPH 的常量不得写死数字或取 `rnType.*.size`,也不得取 `rnGeometry.glyph*`
 *     (盒子尺寸等历史常量在 ALLOWED_NUMERIC_CONSTANTS 逐条留痕,不搞一刀切)。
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
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { Undetermined, catBatch, gitRaw, listFaceFiles, readWorktreeFile, selectFace } from './lib/face-reader.mjs'

export const SCAN_ROOTS = [
  'apps/mobile-rn/src',
  'packages/app/src',
  'packages/ui-native/src',
  'packages/shared/src/ui',
]
const CODE_RE = /\.(ts|tsx|jsx)$/

/** 历史盒子/角标/字体常量:名字里带 ICON/GLYPH 但不是 lucide 图标实绘尺寸,逐条留痕。 */
export const ALLOWED_NUMERIC_CONSTANTS = new Map([
  ['apps/mobile-rn/src/components/BottomActionBar.tsx:ICON_BUTTON_SIZE', '底部操作条点击热区盒(44),不是字形墨迹'],
  ['apps/mobile-rn/src/components/BottomActionBar.tsx:ICON_BUTTON_EMOJI_SIZE', '底部操作条 emoji 字号,不是 lucide 图标'],
  ['apps/mobile-rn/src/components/ConfirmPurchasePopUp.tsx:ICON_BG_SIZE', '商品图标底板盒(48),不是字形墨迹'],
  ['apps/mobile-rn/src/components/FunctionBlockColumn.tsx:ICON_SIZE', '功能块图标圆形底板盒(44),不是字形墨迹'],
  ['apps/mobile-rn/src/components/GlobalFloatBox.tsx:ICON_SIZE', '悬浮球图标容器盒(36),不是字形墨迹'],
  ['apps/mobile-rn/src/components/FloatBox.tsx:ICON_FONT_SIZE', '悬浮框 emoji 字号,不是 lucide 图标'],
  ['apps/mobile-rn/src/components/ShareSheet.tsx:ICON_TILE', '分享面板图标块容器盒(56),不是图标墨迹'],
  ['packages/shared/src/ui/bottom-action-bar-spec.ts:BOTTOM_ACTION_BAR_ICON_CARD_WIDTH_PX', '图标卡片宽度'],
  ['packages/shared/src/ui/bottom-action-bar-spec.ts:BOTTOM_ACTION_BAR_ICON_CARD_HEIGHT_PX', '图标卡片高度'],
  ['packages/shared/src/ui/bottom-action-bar-spec.ts:BOTTOM_ACTION_BAR_ICON_CARD_LABEL_PX', '图标卡片标签字号'],
  ['packages/shared/src/ui/empty-state-spec.ts:EMPTY_ICON_BOX_PX', '空态图标圆形底板盒(64)'],
  ['packages/shared/src/ui/empty-state-spec.ts:EMPTY_DENSE_GLYPH_PX', '空态 dense 图标圆形底板盒(44)'],
  ['packages/shared/src/ui/input-area-spec.ts:INPUT_AREA_LEGACY_GLYPH_LINE_PX', '旧版字形行高,不是图标尺寸'],
  ['packages/shared/src/ui/login-popup-spec.ts:LOGIN_POPUP_ICON_BADGE_SIZE_PX', '资料卡行首图标徽标底板盒(20)'],
  ['packages/shared/src/ui/model-config-dialog-spec.ts:MODEL_CONFIG_AUDIO_MENU_ICON_PX', '音频菜单图标底板盒(40)'],
])

const require = createRequire(import.meta.url)
const ts = require('typescript')

function lineCol(sf, pos) {
  const lc = sf.getLineAndCharacterOfPosition(pos)
  return `${lc.line + 1}:${lc.character + 1}`
}

function numericLiteralValue(node) {
  if (!node) return null
  if (ts.isParenthesizedExpression(node)) return numericLiteralValue(node.expression)
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    return -Number(node.operand.text)
  }
  return null
}

function isRnGeometryGlyph(node) {
  if (!node) return false
  let cur = node
  while (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) || ts.isNonNullExpression(cur)) cur = cur.expression
  if (!ts.isPropertyAccessExpression(cur)) return false
  const obj = cur.expression
  const name = cur.name.text
  return ts.isIdentifier(obj) && obj.text === 'rnGeometry' && ['glyphMd', 'glyphSm', 'controlGlyph'].includes(name)
}

function isRnTypeSize(node) {
  if (!node) return false
  let cur = node
  while (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) || ts.isNonNullExpression(cur)) cur = cur.expression
  if (!ts.isPropertyAccessExpression(cur) || cur.name.text !== 'size') return false
  const obj = cur.expression
  return ts.isPropertyAccessExpression(obj) && ts.isIdentifier(obj.expression) && obj.expression.text === 'rnType'
}

function isIconishTag(tag, lucideNames, loadingNames) {
  if (lucideNames.has(tag) || loadingNames.has(tag)) return true
  if (tag === 'Loading' || tag === 'Spinner') return true
  const base = tag.split('.').pop() || tag
  return /Icon|Glyph/.test(base)
}

function scanSource(rel, text) {
  const out = []
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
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
  const visit = (node) => {
    if (ts.isPropertyAccessExpression(node)) {
      if (ts.isIdentifier(node.expression) && node.expression.text === 'rnGeometry' &&
          ['glyphMd', 'glyphSm', 'controlGlyph'].includes(node.name.text)) {
        push(node, `rnGeometry.${node.name.text} 是第二份图标档,改用 ICON_SIZES.*`)
      }
    }
    const isJsx = ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)
    if (isJsx && node.attributes) {
      const tag = node.tagName.getText(sf)
      const iconish = isIconishTag(tag, lucideNames, loadingNames)
      for (const a of node.attributes.properties) {
        if (!ts.isJsxAttribute(a) || !a.initializer || !ts.isJsxExpression(a.initializer)) continue
        const prop = a.name.getText(sf)
        const expr = a.initializer.expression
        if (!expr) continue
        if (prop === 'size') {
          if (iconish) {
            const n = numericLiteralValue(expr)
            if (n !== null) push(expr, `<${tag}> size={${n}} 写死裸数字;交互图标取 ICON_SIZES.*,展示图形取 DISPLAY_GLYPH_SIZES.*`)
            if (isRnTypeSize(expr)) push(expr, `<${tag}> size 不得取 rnType.*.size(字号不是图标尺寸);改 ICON_SIZES.*`)
          } else if (isRnTypeSize(expr) || isRnGeometryGlyph(expr)) {
            push(expr, `<${tag}> size 不得取 rnType.*.size / rnGeometry.glyph*;改 ICON_SIZES.*`)
          }
        } else if (prop === 'iconSize' || prop === 'glyphSize' || prop === 'defaultIconSize') {
          const n = numericLiteralValue(expr)
          if (n !== null) push(expr, `<${tag}> ${prop}={${n}} 写死裸数字;改 ICON_SIZES.*`)
          if (isRnTypeSize(expr)) push(expr, `<${tag}> ${prop} 不得取 rnType.*.size;改 ICON_SIZES.*`)
        }
      }
    }
    if (ts.isPropertyAssignment(node)) {
      const key = node.name.getText(sf).replace(/['"]/g, '')
      if (key === 'iconSize' || key === 'glyphSize' || key === 'defaultIconSize') {
        const n = numericLiteralValue(node.initializer)
        if (n !== null) push(node, `${key}: ${n} 写死裸数字;改 ICON_SIZES.*`)
        if (isRnTypeSize(node.initializer)) push(node, `${key} 不得取 rnType.*.size;改 ICON_SIZES.*`)
        if (isRnGeometryGlyph(node.initializer)) push(node, `${key} 不得取 rnGeometry.glyph*;改 ICON_SIZES.*`)
      }
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const name = node.name.text
      if (/ICON|GLYPH/.test(name)) {
        const allowed = ALLOWED_NUMERIC_CONSTANTS.get(`${rel}:${name}`)
        if (!allowed) {
          const n = numericLiteralValue(node.initializer)
          if (n !== null) push(node, `常量 ${name} 写死数字 ${n};图标尺寸改 ICON_SIZES.*,展示图形改 DISPLAY_GLYPH_SIZES.*`)
          if (isRnTypeSize(node.initializer)) push(node, `常量 ${name} 不得取 rnType.*.size(字号不是图标尺寸);改 ICON_SIZES.*`)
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
    .filter((p) => !p.includes('/__tests__/') && !p.includes('/tests/') && !p.includes('/node_modules/'))
}

function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) throw new Undetermined(`面 ${face} 在 ${SCAN_ROOTS.join(' / ')} 下枚举到 0 个源文件`)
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
      want: 1,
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
      want: 1,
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
  const root = String(gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 })).trim()
  const faceSel = selectFace({ staged: argv.includes('--staged'), worktree: argv.includes('--worktree'), def: 'head' })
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
  console.log(`RN 图标尺寸统一 token 守门(面 ${faceSel.face}):扫描 ${loaded.rels} 文件,违规 ${res.violations.length}`)
  if (loaded.missing > 0) console.error(`⚠️  ${loaded.missing} 个文件取不到正文,按未计入处理`)
  if (res.violations.length === 0) {
    console.log('✅ 全部图标尺寸均来自统一 token')
    return 0
  }
  console.error('❌ 发现未走统一 token 的图标尺寸:')
  for (const v of res.violations) console.error('  ' + v)
  console.error('改法:交互图标取 ICON_SIZES.*(八档);空态/结果页/二维码占位等非交互大号图形取 DISPLAY_GLYPH_SIZES.*;禁止 rnGeometry.glyph* / rnType.*.size / 裸数字。')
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
