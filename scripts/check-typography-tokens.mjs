// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁:字号 / 字重 / 字体家族 / 字形只许走 design-tokens 唯一源。
 *
 * 射程:共享屏(packages/app)、RN 壳(apps/mobile-rn)、ui-native、共享 UI spec(packages/shared)、
 * 小程序(apps/miniapp-taro)、Web 管理端(apps/web/app + apps/web/src)、ui-react。
 *
 * 判据:
 *  T1 fontSize 裸数值 / px / rpx 字面量 / rpx(n) / toUnit(n) / JSX fontSize={字面量}
 *     / Tailwind 任意 text-[Npx|Nrpx]（text-[length:*] 属图标盒,不计）⇒ 红
 *  T2 `const *_FONT* = 数字` 的第二份字号真相 ⇒ 红
 *  T3 fontWeight 数值或 'bold'/'normal' 字面量 ⇒ 红
 *  T4 fontFamily 字符串字面量 ⇒ 红
 *  T5 fontStyle 字符串字面量 ⇒ 红
 *  T6 fontSize 取 rnGeometry.text* 旧入口 ⇒ 红
 *  T7 CSS 里 font-size / font-weight / font-family / font-style 裸字面量 ⇒ 红
 *     (@font-face 的字体资源元数据除外)
 *
 * 字形盒:图标 / emoji / 头像首字母 / logo / 装饰序号等不是文字号阶,但**也必须走 token**:
 * RN / 共享屏用 `GLYPH_BOX_SIZES`,CSS 用 `var(--glyph-*)`,Web 装饰序号用 `--glyph-decor-*`。
 * 裸数值不再按 style key 或 `@font-glyph` 豁免 ⇒ 字形盒豁免读数恒为 0;`@font-glyph` 仅保留
 * 为人工审计标注,不再具备消红能力。
 * 文件级 `@font-doc` 仅用于 PDF/PPTX/证书/分享图/导出 HTML 等按源文件字号保真的渲染层;
 * `@font-display` 用于品牌展示字族;`@font-config` 用于外观模式枚举值,不是字体栈;
 * `@font-runtime` 用于代码编辑器/外观面板的运行时字号上下限,不是第二套 UI 档位;
 * `@font-fallback` 用于不加载 globals 的独立错误页系统字体兜底。
 *
 * 用法:`node scripts/check-typography-tokens.mjs`(缺省判 HEAD);`--staged` 判索引(提交门),
 * `--worktree` 人工排查/迁移期使用;`--self-test` 跑固定正反样本。取不到被审面 ⇒ exit 2。
 */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  catBatch,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
  Undetermined,
} from './lib/face-reader.mjs'
import { maskComments } from './lib/code-mask.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const TARGETS = [
  'packages/app/src',
  'apps/mobile-rn/src',
  'packages/ui-native/src',
  'packages/shared/src',
  'packages/design-tokens/src/styles',
  'apps/miniapp-taro/src',
  'apps/web/app',
  'apps/web/src',
  'packages/ui-react/src',
  'apps/extension/entrypoints',
]
const FILE_RE = /\.(tsx|ts|css)$/
// `catalog*.generated.ts` 是 import-analysis 语料投影(第三方库示例正文,不是 UI 源码),
// 其中的 `font-family: 'Inter'` 属语料数据;按数据面排除,不按 UI 面豁免。
const EXCLUDE_RE =
  /(\.d\.ts$|\.test\.|__tests__[/\\]|[/\\]tests?[/\\]|node_modules|[/\\]dist[/\\]|[/\\]catalog(?:\.slim)?\.generated\.ts$)/
const RAW_FONT_SIZE =
  /\bfontSize\s*:\s*(?:'(\d+(?:\.\d+)?)(?:px|rpx)?'|"(\d+(?:\.\d+)?)(?:px|rpx)?"|(\d+(?:\.\d+)?)(?![\w.])|\s*rpx\s*\(\s*\d+(?:\.\d+)?\s*\)|\s*toUnit\s*\(\s*\d+(?:\.\d+)?\s*\))/
const RAW_FONT_SIZE_JSX =
  /\bfontSize\s*=\s*\{\s*(?:'\d+(?:\.\d+)?(?:px|rpx)?'|"\d+(?:\.\d+)?(?:px|rpx)?"|\d+(?:\.\d+)?(?![\w.])|rpx\s*\(|toUnit\s*\()/
const RAW_FONT_SIZE_EXPR_PX = /\bfontSize\s*:[^,\n}]*['"](\d+(?:\.\d+)?)px['"]/
const RAW_TEXT_CLASS = /\btext-\[(\d+(?:\.\d+)?)(px|rpx|rem)\]/
const STANDARD_TEXT_CLASS = /\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)\b/
const MAPPED_STANDARD_TEXT_CLASSES = new Set(['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl'])
const RAW_CSS_FONT_SIZE = /^\s*font-size\s*:\s*(\d+(?:\.\d+)?)\s*(px|rpx|rem|em|%|pt)\s*(?:;|!)/
const RAW_INLINE_CSS_FONT_SIZE =
  /\bfont-size\s*:\s*(\d+(?:\.\d+)?)\s*(?:px|rpx|rem|em|%|pt)(?=[;'"\s}]|$)/
const RAW_INLINE_CSS_FONT_WEIGHT =
  /\bfont-weight\s*:\s*(\d{3}|bold|bolder|lighter|normal)(?=[;'"\s}]|$)/
const RAW_INLINE_CSS_FONT_FAMILY = /\bfont-family\s*:\s*([^;}]+)/
const RAW_INLINE_CSS_FONT_SHORTHAND =
  /\bfont\s*:\s*(\d+(?:\.\d+)?(?:px|rpx|rem|em|%|pt))\s*\//
const RAW_CSS_FONT_WEIGHT = /^\s*font-weight\s*:\s*(\d{3}|bold|normal|bolder|lighter)\s*(?:;|!)/
const RAW_CSS_FONT_FAMILY = /^\s*font-family\s*:\s*([^;}]+)/
const RAW_CSS_FONT_STYLE = /^\s*font-style\s*:\s*(italic|oblique|normal)\s*(?:;|!)/
const RAW_FONT_WEIGHT =
  /\bfontWeight\s*:\s*(?:'(?:\d{3}|bold|normal|bolder|lighter)'|"(?:\d{3}|bold|normal|bolder|lighter)"|(\d{3})(?![\w.]))/
const RAW_FONT_FAMILY = /\bfontFamily\s*:\s*(?:'([^']+)'|"([^"]+)")/
const RAW_FONT_STYLE = /\bfontStyle\s*:\s*(?:'(?:italic|oblique|normal)'|"(?:italic|oblique|normal)")/
const NUMERIC_FONT_CONST =
  /^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*FONT[A-Z0-9_]*)\s*(?::\s*[^=]+)?=\s*(\d+(?:\.\d+)?)\b/
const GEOMETRY_TEXT = /\bfontSize\s*:\s*rnGeometry\.text(?:Body|Strong|Label|Caption)\b/
const WEB_TEXT_ALIASES = {
  xs: 'label',
  sm: 'body',
  base: 'title',
  lg: 'subtitle',
  xl: 'heading',
  '2xl': 'display',
  '3xl': 'display-lg',
  '4xl': 'hero-sm',
  '5xl': 'hero',
  '6xl': 'hero-lg',
}

const violations = []
let docExempt = 0
let iosExempt = 0
const AUDIT_EXEMPT = process.env.TYPOGRAPHY_AUDIT_EXEMPT === '1'

/** 字符串内联的 @font-face 块:字体资源元数据,不是页面排版字号。 */
function inInlineFontFace(rawLines, idx) {
  for (let i = idx; i >= Math.max(0, idx - 10); i -= 1) {
    if ((rawLines[i] ?? '').includes('@font-face')) return true
    if (i < idx && (rawLines[i] ?? '').includes('}')) return false
  }
  return false
}

function hasLineMarker(rawLines, idx, marker) {
  for (let i = idx; i >= Math.max(0, idx - 2); i -= 1) {
    if ((rawLines[i] ?? '').includes(marker)) return true
  }
  return false
}

function hasFileMarker(rawLines, marker) {
  return rawLines.slice(0, 30).some((line) => line.includes(marker))
}

/** 判一个文件；sink 由调用方给，便于 self-test 隔离。 */
function scanText(rel, text, sink = violations) {
  const rawLines = text.split('\n')
  const maskedLines = maskComments(text).split('\n')
  if (rawLines.length !== maskedLines.length) throw new Error(`mask line drift ${rel}`)
  if (hasFileMarker(rawLines, '@font-doc')) {
    docExempt += 1
    return
  }
  const scanFamily = !hasFileMarker(rawLines, '@font-config')
  const allowRuntime = hasFileMarker(rawLines, '@font-runtime')

  for (let i = 0; i < maskedLines.length; i += 1) {
    const line = maskedLines[i]
    const lineNo = i + 1

    const size = RAW_FONT_SIZE.exec(line)
    if (size) {
      sink.push({ file: rel, line: lineNo, kind: 'fontSize', value: size[0].trim() })
    }

    const jsxSize = RAW_FONT_SIZE_JSX.exec(line)
    if (jsxSize) {
      sink.push({ file: rel, line: lineNo, kind: 'fontSize', value: jsxSize[0].trim() })
    } else if (!size) {
      const exprPx = RAW_FONT_SIZE_EXPR_PX.exec(line)
      if (exprPx) sink.push({ file: rel, line: lineNo, kind: 'fontSize', value: exprPx[0].trim() })
    }

    const textClass = RAW_TEXT_CLASS.exec(line)
    if (textClass) {
      sink.push({ file: rel, line: lineNo, kind: 'fontClass', value: textClass[0].trim() })
    }

    const inlineSize = RAW_INLINE_CSS_FONT_SIZE.exec(line)
    const inlineFontFace = inInlineFontFace(rawLines, i)
    if (inlineSize && !inlineFontFace) {
      sink.push({ file: rel, line: lineNo, kind: 'inlineCssFontSize', value: inlineSize[0].trim() })
    }

    const inlineWeight = RAW_INLINE_CSS_FONT_WEIGHT.exec(line)
    if (inlineWeight && !inlineFontFace) {
      sink.push({ file: rel, line: lineNo, kind: 'inlineCssFontWeight', value: inlineWeight[0].trim() })
    }

    if (scanFamily && !inlineFontFace) {
      const inlineFamily = RAW_INLINE_CSS_FONT_FAMILY.exec(line)
      const inlineFamilyText = inlineFamily?.[1]?.trim() ?? ''
      if (inlineFamily && !/\bvar\(/.test(inlineFamilyText) && !/^(inherit|unset|revert)$/.test(inlineFamilyText)) {
        sink.push({ file: rel, line: lineNo, kind: 'inlineCssFontFamily', value: inlineFamily[0].trim() })
      }
    }

    const inlineShorthand = RAW_INLINE_CSS_FONT_SHORTHAND.exec(line)
    if (inlineShorthand) {
      sink.push({ file: rel, line: lineNo, kind: 'inlineCssFontShorthand', value: inlineShorthand[0].trim() })
    }
    const standardClass = STANDARD_TEXT_CLASS.exec(line)
    if (standardClass && !MAPPED_STANDARD_TEXT_CLASSES.has(standardClass[1])) {
      sink.push({ file: rel, line: lineNo, kind: 'fontClass', value: standardClass[0].trim() })
    }

    const weight = RAW_FONT_WEIGHT.exec(line)
    if (weight && !hasLineMarker(rawLines, i, '@font-fallback')) {
      sink.push({ file: rel, line: lineNo, kind: 'fontWeight', value: weight[0].trim() })
    }

    if (scanFamily) {
      const family = RAW_FONT_FAMILY.exec(line)
      const familyText = family?.[1] ?? family?.[2] ?? ''
      if (family && !/\bvar\(/.test(familyText) && !hasLineMarker(rawLines, i, '@font-display')
        && !hasLineMarker(rawLines, i, '@font-fallback')) {
        sink.push({ file: rel, line: lineNo, kind: 'fontFamily', value: family[0].trim() })
      }
    }

    const style = RAW_FONT_STYLE.exec(line)
    if (style) sink.push({ file: rel, line: lineNo, kind: 'fontStyle', value: style[0].trim() })

    const geom = GEOMETRY_TEXT.exec(line)
    if (geom) sink.push({ file: rel, line: lineNo, kind: 'geometryText', value: geom[0].trim() })

    const decl = NUMERIC_FONT_CONST.exec(line)
    if (decl && !allowRuntime && !/(MULTIPLIER|RATIO|SCALE|STEP|BOOST|LINE_HEIGHT|OPACITY)/i.test(decl[1])) {
      sink.push({ file: rel, line: lineNo, kind: 'fontConst', value: `${decl[1]} = ${decl[2]}` })
    }
  }
}

/** CSS:字号/字重/字族/字形只许 var(--*);@font-face 字体资源元数据与显式标注除外。 */
function scanCssText(rel, text, sink = violations) {
  const rawLines = text.split('\n')
  const maskedLines = maskComments(text).split('\n')
  if (rawLines.length !== maskedLines.length) throw new Error(`mask line drift ${rel}`)
  if (hasFileMarker(rawLines, '@font-doc')) {
    docExempt += 1
    return
  }

  let fontFaceDepth = 0
  for (let i = 0; i < maskedLines.length; i += 1) {
    const line = maskedLines[i]
    const opens = (line.match(/\{/g) ?? []).length
    const closes = (line.match(/\}/g) ?? []).length
    if (fontFaceDepth > 0) {
      fontFaceDepth += opens - closes
      continue
    }
    if (line.includes('@font-face')) {
      fontFaceDepth += opens - closes
      continue
    }

    const size = RAW_CSS_FONT_SIZE.exec(line)
    if (size) {
      if (hasLineMarker(rawLines, i, '@font-ios')) {
        iosExempt += 1
        if (AUDIT_EXEMPT) console.log(`IOS_EXEMPT ${rel}:${i + 1} ${line.trim()}`)
      } else {
        sink.push({ file: rel, line: i + 1, kind: 'cssFontSize', value: size[0].trim() })
      }
    }

    const weight = RAW_CSS_FONT_WEIGHT.exec(line)
    if (weight) sink.push({ file: rel, line: i + 1, kind: 'cssFontWeight', value: weight[0].trim() })

    const family = RAW_CSS_FONT_FAMILY.exec(line)
    if (family && !/\bvar\(/.test(family[1]) && !hasLineMarker(rawLines, i, '@font-display')) {
      sink.push({ file: rel, line: i + 1, kind: 'cssFontFamily', value: family[0].trim() })
    }

    const style = RAW_CSS_FONT_STYLE.exec(line)
    if (style) sink.push({ file: rel, line: i + 1, kind: 'cssFontStyle', value: style[0].trim() })
  }
}

// 单门直跑预检:固定样本证明「该红的红、该免的免」，不读仓库文件。
if (process.argv.includes('--self-test')) {
  const cases = [
    { name: 'raw number', text: 'const s = { submitText: { fontSize: 14 } }', want: 1 },
    { name: 'raw px', text: "const s = { body: { fontSize: '15px' } }", want: 1 },
    { name: 'raw rpx', text: "const s = { body: { fontSize: '28rpx' } }", want: 1 },
    { name: 'raw rpx()', text: 'const s = { body: { fontSize: rpx(28) } }', want: 1 },
    { name: 'raw toUnit()', text: 'const s = { body: { fontSize: toUnit(14) } }', want: 1 },
    { name: 'raw jsx prop', text: 'const x = <Text fontSize={14} />', want: 1 },
    { name: 'ternary px prop', text: "const s = { body: { fontSize: flag ? '13px' : '11px' } }", want: 1 },
    { name: 'ternary token prop', text: 'const s = { body: { fontSize: flag ? TYPE_STEPS.bodySm.size : TYPE_STEPS.caption.size } }', want: 0 },
    { name: 'raw text class', text: 'const x = <Text className="text-[15px]" />', want: 1 },
    { name: 'raw rpx text class', text: 'const x = <Text className="text-[26rpx]" />', want: 1 },
    { name: 'mapped standard text class', text: 'const x = <Text className="text-sm text-2xl" />', want: 0 },
    { name: 'unmapped standard text class', text: 'const x = <Text className="text-7xl" />', want: 1 },
    { name: 'icon length class', text: 'const x = <Text className="text-[length:44rpx]" />', want: 0 },
    { name: 'token size', text: 'const s = { body: { fontSize: rnType.body.size } }', want: 0 },
    { name: 'glyph key raw', text: 'const s = { stateGlyph: { fontSize: 26 } }', want: 1 },
    { name: 'glyph marker raw', text: 'const s = {\n  // @font-glyph\n  fontSize: 32,\n}', want: 1 },
    { name: 'raw weight', text: "const s = { body: { fontWeight: '600' } }", want: 1 },
    { name: 'token weight', text: 'const s = { body: { fontWeight: FONT_WEIGHTS.semibold } }', want: 0 },
    { name: 'raw family', text: "const s = { body: { fontFamily: 'monospace' } }", want: 1 },
    { name: 'token family', text: 'const s = { body: { fontFamily: RN_FONT_FAMILIES.mono } }', want: 0 },
    { name: 'raw style', text: "const s = { body: { fontStyle: 'italic' } }", want: 1 },
    { name: 'numeric font const', text: 'const TITLE_FONT_SIZE = 18', want: 1 },
    { name: 'token font const', text: 'const TITLE_FONT_SIZE = rnType.subtitle.size', want: 0 },
    { name: 'geometry text', text: 'const s = { body: { fontSize: rnGeometry.textBody } }', want: 1 },
    { name: 'non-length setting', text: "const s = { fontSize: 'medium' }", want: 0 },
    { name: 'dynamic size', text: 'const s = { body: { fontSize: Math.min(n, 48) } }', want: 0 },
    { name: 'doc file', text: "// @font-doc\nconst s = { body: { fontSize: 14, fontWeight: '700', fontFamily: 'x' } }", want: 0 },
    { name: 'config file family', text: "// @font-config\nconst s = { body: { fontFamily: 'serif' } }", want: 0 },
    { name: 'display family', text: "const s = {\n  // @font-display\n  fontFamily: 'Bahnschrift',\n}", want: 0 },
    { name: 'inline css raw size', text: "const s = 'font-size: 28rpx;'", want: 1 },
    { name: 'inline css token size', text: "const s = 'font-size: var(--text-body);'", want: 0 },
    { name: 'inline css raw weight', text: "const s = 'font-weight: 600;'", want: 1 },
    { name: 'inline css raw family', text: "const s = 'font-family: monospace;'", want: 1 },
    { name: 'inline css token family', text: "const s = 'font-family: var(--font-mono);'", want: 0 },
    { name: 'inline css shorthand', text: "const s = 'font: 12px/1.5 sans-serif;'", want: 1 },
    { name: 'inline font-face metadata', text: "const s = `@font-face {\n  font-family: 'AlimamaFangYuanTi';\n  font-weight: 100 900;\n}`", want: 0 },
  ]
  let bad = 0
  for (const c of cases) {
    const sink = []
    iosExempt = 0
    scanText('self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(`SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`)
    }
  }
  const cssCases = [
    { name: 'css raw px', text: '.btn {\n  font-size: 14px;\n}', want: 1 },
    { name: 'css raw rpx', text: '.btn {\n  font-size: 28rpx;\n}', want: 1 },
    { name: 'css raw rem', text: '.btn {\n  font-size: 0.875rem;\n}', want: 1 },
    { name: 'css raw percent', text: '.btn {\n  font-size: 80%;\n}', want: 1 },
    { name: 'css token', text: '.btn {\n  font-size: var(--text-body);\n}', want: 0 },
    { name: 'css glyph raw', text: '.empty-icon {\n  font-size: 80rpx;\n}', want: 1 },
    { name: 'css state glyph raw', text: '.ihui-state-glyph {\n  font-size: 52rpx;\n}', want: 1 },
    { name: 'css glyph token', text: '.empty-icon {\n  font-size: var(--glyph-xl);\n}', want: 0 },
    { name: 'css raw weight', text: '.btn {\n  font-weight: 600;\n}', want: 1 },
    { name: 'css token weight', text: '.btn {\n  font-weight: var(--font-weight-semibold);\n}', want: 0 },
    { name: 'css custom prop weight', text: ':root {\n  --text-body--font-weight: 400;\n}', want: 0 },
    { name: 'css raw family', text: ".btn {\n  font-family: 'monospace';\n}", want: 1 },
    { name: 'css token family', text: '.btn {\n  font-family: var(--font-mono);\n}', want: 0 },
    { name: 'css font face', text: "@font-face {\n  font-family: 'EDIX';\n  font-weight: 700;\n  font-style: normal;\n}", want: 0 },
    { name: 'css display family', text: ".font-edix {\n  /* @font-display */\n  font-family: 'EDIX';\n}", want: 0 },
    { name: 'css raw style', text: '.btn {\n  font-style: italic;\n}', want: 1 },
    { name: 'css ios size', text: 'input {\n  /* @font-ios */\n  font-size: 16px;\n}', want: 0 },
    { name: 'css doc file', text: '/* @font-doc */\n.btn {\n  font-size: 12px;\n}', want: 0 },
  ]
  for (const c of cssCases) {
    const sink = []
    iosExempt = 0
    scanCssText('self-test.css', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(`SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`)
    }
  }
  if (bad) process.exit(1)
  console.log(`SELF_TEST=PASS (${cases.length + cssCases.length} cases)`)
  process.exit(0)
}

function faceTexts(face, paths) {
  if (face === 'worktree') {
    const map = new Map()
    for (const p of paths) map.set(p, readWorktreeFile(ROOT, p))
    return map
  }
  const specs = paths.map((p) => (face === 'staged' ? `:${p}` : `HEAD:${p}`))
  return catBatch(ROOT, specs)
}

function hasFlag(name) {
  return process.argv.includes(name)
}

function main() {
  const picked = selectFace({
    staged: hasFlag('--staged'),
    worktree: hasFlag('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`TYPOGRAPHY_TOKEN=UNDETERMINED ${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  let list
  try {
    list = listFaceFiles(ROOT, face, { paths: TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`TYPOGRAPHY_TOKEN=UNDETERMINED 枚举被审面失败(face=${face}):${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const files = list.filter((p) => FILE_RE.test(p) && !EXCLUDE_RE.test(p))
  if (files.length === 0) {
    console.error(`TYPOGRAPHY_TOKEN=UNDETERMINED 枚举到 0 个候选文件(face=${face}),判死不记绿`)
    process.exit(2)
  }

  const texts = faceTexts(face, files)
  const unjudged = []
  for (const rel of files) {
    const spec = face === 'worktree' ? rel : face === 'staged' ? `:${rel}` : `HEAD:${rel}`
    const text = texts.get(spec)
    if (text === null || text === undefined) {
      unjudged.push(rel)
      continue
    }
    if (rel.endsWith('.css')) {
      if (rel === 'packages/design-tokens/src/styles/tailwind-text-aliases.css') {
        for (const [name, step] of Object.entries(WEB_TEXT_ALIASES)) {
          const alias = new RegExp(`--text-${name}\\s*:\\s*var\\(--text-${step}\\)\\s*;`)
          if (!alias.test(text)) {
            violations.push({ file: rel, line: 0, kind: 'textAlias', value: `--text-${name} → ${step}` })
          }
        }
      }
      scanCssText(rel, text)
    } else {
      scanText(rel, text)
    }
  }
  if (unjudged.length > 0) {
    console.error(`TYPOGRAPHY_TOKEN=UNDETERMINED (${unjudged.length} files unreadable, face=${face})`)
    for (const p of unjudged.slice(0, 20)) console.error(`  ${p}`)
    process.exit(2)
  }

  if (!violations.length) {
    console.log(
      `TYPOGRAPHY_TOKEN=PASS (0 raw font size/weight/family/style, 0 glyph-box exemptions, ${iosExempt} ios exemptions, ${docExempt} doc files, face=${face})`,
    )
    process.exit(0)
  }
  console.error(`TYPOGRAPHY_TOKEN=FAIL (${violations.length} raw typography values, face=${face})`)
  for (const v of violations) console.error(`  ${v.file}:${v.line}  [${v.kind}]  ${v.value}`)
  console.error(
    '统一改为 rnType/taroType.<档>.size、FONT_WEIGHTS.<档>、RN_FONT_FAMILIES.<sans|mono|monoIos>、FONT_STYLES.<normal|italic>;'
      + ' 字形盒改 GLYPH_BOX_SIZES.<档> 或 var(--glyph-*);裸字形数值不再豁免。',
  )
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
