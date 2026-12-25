#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全项目图片 / 视频 / 二维码描边单一真相源守门(零存量,新增即红)。
 *
 * 2026-12-17 李总定档:
 * - 所有图片/视频(封面、缩略图、生成图、截图、Logo、任务素材、附件预览、直播画面)一律无描边;
 * - 二维码统一走共享 QrImage(Web/扩展:白底 + 静区留白 p-2、无描边)或 RN 平台白底容器(无描边);
 * - 白底证照/票据/证书扫描件统一走共享 DocumentImage,只允许最轻 border-line-divider(1px);
 * - 卡片/输入框/按钮等界面容器描边体系不在本门射程。
 *
 * 判据(纯 AST,不靠正则猜):
 *   I1 Web/扩展图片/视频/二维码直贴描边:img/Image/video/canvas/QRCodeSVG/QRCodeCanvas/
 *      QrImage/DocumentImage/ImageViewer/VideoPlayer/PDFViewer/ThreeDViewer 自身 className/style
 *      带 border/ring/outline;<QrImage>/<DocumentImage> 调用点额外叠加 border/ring/rounded-full。
 *   I2 Web/扩展纯媒体容器描边:只包一个图片/视频/画布/二维码(可带绝对定位遮罩/条件渲染的
 *      纯媒体)的 div/span/figure/a/button 等原生标签带 border/ring/outline;二维码专用
 *      外框常量(如 QR_PANEL_BOX)带描边直接判红。卡片容器含文字/标题/按钮时不判。
 *   I3 RN 图片/视频/二维码描边:AppImage/Image/ImageBackground/FastImage/VideoPlayer/
 *      AiWorldBrandImage 等媒体组件自身 style/className 解析出 borderWidth>0 或非透明
 *      borderColor;纯媒体 View/Tappable 等容器描边;coverItem/mediaTile/thumb 等媒体瓦片
 *      及 qrBox/qrWrap/qrCanvas 等二维码专用容器描边(条件分支里的空态占位虚线框不算)。
 *   I4 共享组件退化:QrImage 必须白底 + p-2 静区且无 border/ring/rounded-full;
 *      DocumentImage(Web/RN)只允许 1px 线型 divider(border-line-divider / tk.line.divider) + rounded-md + 白底。
 *   I5 二维码恒白底/静区退化:Web 原始 QRCodeSVG/QRCodeCanvas 必须自带白底 + marginSize,
 *      或包在 bg-white + 内距容器里;RN QRCode/QRCodeSvg 必须显式恒白 backgroundColor,
 *      qrImage/qrImg 样式必须恒白底(禁止跟随暗色主题翻转)。
 *
 * 行内豁免:同一行或上一行写 `image-border-exempt: <不少于6字的原因>` 方可豁免(验过才免,会过期)。
 *
 * 取材纪律:--staged 判索引面、默认 HEAD、--worktree 仅人工;取不到一律 exit 2。
 * 用法:
 *   node scripts/check-image-border-single-source.mjs
 *   node scripts/check-image-border-single-source.mjs --staged
 *   node scripts/check-image-border-single-source.mjs --worktree
 *   node scripts/check-image-border-single-source.mjs --self-test
 *
 * 应急:HUSKY_SKIP_IMAGE_BORDER_SINGLE_SOURCE=1(须在提交信息写定向说明)。
 */

import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import {
  Undetermined,
  listFaceFiles,
  readContentsOf,
  selectFace,
  hideComments,
} from './lib/face-reader.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const require = createRequire(import.meta.url)
const ts = require('typescript')

const ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'apps/extension/entrypoints',
  'apps/extension/src',
  'apps/extension/lib',
  'packages/ui-react/src',
  'packages/ui-native/src',
  'packages/app/src',
  'apps/mobile-rn/src',
]

const SHARED_WEB_DOC = 'packages/ui-react/src/components/document-image.tsx'
const SHARED_WEB_QR = 'packages/ui-react/src/components/qr-image.tsx'
const SHARED_RN_DOC = 'packages/ui-native/src/document-image.tsx'

const RULES = [
  {
    id: 'I1',
    label: 'Web/扩展图片/视频直贴描边',
    fix: '直接去掉图片/视频自身的 border/ring/outline;证照票据改走 DocumentImage,二维码改走 QrImage',
  },
  {
    id: 'I2',
    label: 'Web/扩展纯媒体容器描边',
    fix: '纯包图片/视频的容器去掉 border/ring/outline;卡片容器请保留文字语义而非给图片描边',
  },
  {
    id: 'I3',
    label: 'RN 图片/视频/二维码描边',
    fix: '媒体组件/纯媒体容器/二维码专用容器去掉 borderWidth 与 borderColor;证照走 DocumentImage,二维码保持恒白底',
  },
  {
    id: 'I4',
    label: '共享二维码/证照组件规范退化',
    fix: '恢复 QrImage 白底静区无描边、DocumentImage 仅最轻 subtle 边界',
  },
  {
    id: 'I5',
    label: '二维码恒白底/静区退化',
    fix: '原始二维码组件加白底 + 静区(Web bg-white+p-* 或 bgColor+marginSize;RN 显式 backgroundColor 恒白)',
  },
]

const isCandidate = (p) => {
  if (!/\.(tsx?|jsx?)$/.test(p)) return false
  if (!ROOTS.some((r) => p.startsWith(r + '/'))) return false
  if (p.includes('/__tests__/') || p.includes('/e2e/') || p.includes('/stories/')) return false
  if (/\.(test|spec|stories)\./.test(p) || /\.d\.ts$/.test(p)) return false
  if (p.includes('/node_modules/') || p.includes('/.next')) return false
  return true
}

function isRnFile(file) {
  return (
    file.startsWith('apps/mobile-rn/') ||
    file.startsWith('packages/app/') ||
    file.startsWith('packages/ui-native/')
  )
}

/** 去掉 Tailwind 状态/响应式变体前缀(如 hover:、dark:、focus-visible:),返回基础工具类。 */
function baseUtility(token) {
  let depth = 0
  let last = -1
  for (let i = 0; i < token.length; i++) {
    const ch = token[i]
    if (ch === '[') depth++
    else if (ch === ']') depth = Math.max(0, depth - 1)
    else if (ch === ':' && depth === 0) last = i
  }
  return (last >= 0 ? token.slice(last + 1) : token).replace(/^!+/, '')
}

const SKIP_BORDER = new RegExp(
  '^(?:' +
    [
      'border(?:-(?:0|none|transparent|collapse|separate|solid|dashed|dotted|double|hidden))?',
      'border-(?:spacing|radius)(?:-.*)?',
      'border-[trblxy]-(?:0|none|transparent)',
      'ring(?:-(?:0|inset|transparent))?',
      'ring-offset(?:-.*)?',
      'outline(?:-(?:none|0|hidden))?',
      'outline-offset(?:-.*)?',
    ].join('|') +
    ')$',
)

/** 从 className 文本中提取真实描边类;wrapper 模式忽略 outline(聚焦无障碍环)。 */
function borderTokens(text, mode = 'media') {
  if (!text) return []
  const out = []
  for (const raw of text.split(/[\s"'`]+/)) {
    const token = raw.trim()
    if (!token || token.includes('${')) continue
    const hasState = token !== baseUtility(token)
    const base = baseUtility(token)
    if (!/^(?:border|ring|outline)(?:-[a-zA-Z0-9_/[\]%().#-]+)*$/.test(base)) continue
    if (SKIP_BORDER.test(base)) continue
    if (base.startsWith('outline')) {
      if (mode === 'wrapper') continue
      // 聚焦无障碍环不是图片描边
      if (/focus-visible|focus:/.test(token) || hasState) continue
    }
    if (base.startsWith('ring-offset')) continue
    if (!out.includes(token)) out.push(token)
  }
  return out
}

function analyzeText(text, file = '') {
  const isRn = isRnFile(file)
  const sf = ts.createSourceFile(
    file || 'fixture.tsx',
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const hits = []
  const push = (rule, node, detail) => {
    hits.push({
      rule,
      line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
      detail,
    })
  }

  // 共享组件自身规范检查(I4)
  const rawBody = hideComments(text)
  if (file === SHARED_WEB_QR) {
    const okBase =
      rawBody.includes('bg-white') && rawBody.includes('p-2') && rawBody.includes('rounded-md')
    const bad =
      /\b(?:border(?:-[a-z0-9/[\]]+)?|ring(?:-[a-z0-9/[\]]+)?|rounded-full|rounded-pill)\b/.test(
        rawBody,
      )
    if (!okBase || bad)
      hits.push({
        rule: 'I4',
        line: 1,
        detail: 'QrImage 必须白底+p-2 静区+rounded-md,禁止描边/正圆',
      })
  }
  if (file === SHARED_WEB_DOC) {
    const okBase =
      rawBody.includes('border-line-divider') &&
      rawBody.includes('rounded-md') &&
      rawBody.includes('bg-white')
    const bad =
      /border-line-(?:container|container-strong|inverse|focus|selected|danger)|rounded-full|rounded-pill/.test(
        rawBody,
      )
    if (!okBase || bad)
      hits.push({
        rule: 'I4',
        line: 1,
        detail: 'Web DocumentImage 只允许 border-line-divider+rounded-md+白底',
      })
  }
  if (file === SHARED_RN_DOC) {
    const okBase =
      rawBody.includes('STROKE_WIDTH.base') &&
      rawBody.includes('tk.line.divider') &&
      rawBody.includes('rnRadius.md') &&
      rawBody.includes('rnCssLight.surfaceLight')
    const bad =
      /line\.(?:container|containerStrong|inverse|focus|selected|danger)|rounded-full|RADIUS_FULL/.test(
        rawBody,
      )
    if (!okBase || bad)
      hits.push({
        rule: 'I4',
        line: 1,
        detail: 'RN DocumentImage 只允许 1px subtle+rnRadius.md+恒白底',
      })
  }

  const importMap = new Map()
  sf.forEachChild((n) => {
    if (ts.isImportDeclaration(n) && n.importClause) {
      const mod = n.moduleSpecifier.text || ''
      const clause = n.importClause
      if (clause.name) importMap.set(clause.name.text, mod)
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        clause.namedBindings.elements.forEach((e) => importMap.set(e.name.text, mod))
      }
    }
  })

  const constMap = new Map()
  const styleSheets = new Map()
  function collectDecls(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      constMap.set(node.name.text, node.initializer)
      if (ts.isCallExpression(node.initializer)) {
        const callee = node.initializer.expression.getText(sf)
        if (/StyleSheet.*create$|\.create$/.test(callee) || /StyleSheet/.test(callee)) {
          const arg = node.initializer.arguments[0]
          if (arg && ts.isObjectLiteralExpression(arg)) {
            const map = new Map()
            for (const prop of arg.properties) {
              if (ts.isPropertyAssignment(prop)) {
                const key = prop.name.getText(sf).replace(/['"]/g, '')
                map.set(key, prop.initializer)
              }
            }
            if (map.size > 0) styleSheets.set(node.name.text, map)
          }
        }
      }
      if (ts.isObjectLiteralExpression(node.initializer)) {
        const map = new Map()
        for (const prop of node.initializer.properties) {
          if (ts.isPropertyAssignment(prop)) {
            const key = prop.name.getText(sf).replace(/['"]/g, '')
            map.set(key, prop.initializer)
          }
        }
        if (map.size > 0 && /styles/i.test(node.name.text)) styleSheets.set(node.name.text, map)
      }
    }
    ts.forEachChild(node, collectDecls)
  }
  collectDecls(sf)

  function tagNameOf(el) {
    if (ts.isJsxSelfClosingElement(el)) return el.tagName.getText(sf)
    if (ts.isJsxElement(el)) return el.openingElement.tagName.getText(sf)
    return ''
  }
  function openElOf(el) {
    return ts.isJsxElement(el) ? el.openingElement : el
  }
  function getAttr(openEl, name) {
    for (const p of openEl.attributes.properties) {
      if (ts.isJsxAttribute(p) && p.name.getText(sf) === name) return p
    }
    return null
  }

  /** 判断颜色文本是否为恒白色;不接受跟随主题的 token。 */
  function isWhiteColorText(text) {
    if (!text) return false
    return /^(?:#(?:fff|ffffff)|white|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))$/i.test(
      text.trim().replace(/^['"]|['"]$/g, ''),
    )
  }
  function isWhiteRnColorExpr(expr) {
    const e = unwrapExpr(expr)
    if (!e) return false
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) {
      return isWhiteColorText(e.text)
    }
    const text = e.getText(sf)
    if (ts.isIdentifier(e) && text === 'QR_SURFACE_COLOR') return true
    return /\brnCssLight\.(?:surfaceLight|card)\b|\brnLightTokens\.surface\.light\b|\brnLightTokens\.surfaceLight\b/.test(
      text,
    )
  }
  function attrText(openEl, name) {
    const p = getAttr(openEl, name)
    if (!p || !p.initializer) return ''
    if (ts.isStringLiteral(p.initializer)) return p.initializer.text
    if (ts.isJsxExpression(p.initializer) && p.initializer.expression) {
      return p.initializer.expression.getText(sf)
    }
    return ''
  }
  function attrPositiveNumber(openEl, name) {
    const p = getAttr(openEl, name)
    if (!p || !p.initializer) return false
    let raw = ''
    if (ts.isStringLiteral(p.initializer)) raw = p.initializer.text
    else if (ts.isJsxExpression(p.initializer) && p.initializer.expression) {
      const e = unwrapExpr(p.initializer.expression)
      if (e && ts.isNumericLiteral(e)) raw = e.text
    }
    return Number(raw) > 0
  }
  function attrTruthy(openEl, name) {
    const p = getAttr(openEl, name)
    if (!p) return false
    if (!p.initializer) return true
    if (ts.isJsxExpression(p.initializer) && p.initializer.expression) {
      const e = unwrapExpr(p.initializer.expression)
      if (e && e.kind === ts.SyntaxKind.FalseKeyword) return false
      if (e && ts.isNumericLiteral(e) && Number(e.text) === 0) return false
      if (e && ts.isStringLiteral(e) && !e.text) return false
    }
    return true
  }
  function hasWhitePadClass(openEl) {
    const cls = getClassText(openEl)
    if (!/\bbg-white\b/.test(cls)) return false
    const pads = cls
      .split(/\s+/)
      .filter(Boolean)
      .filter(
        (t) =>
          /^(?:p|px|py|pt|pb|pl|pr|ps|pe)-(?:\[[^\]]+\]|\d+(?:\.\d+)?)$/.test(t) &&
          !/^[a-z]+-0(?:\.0+)?$/.test(t),
      )
    const full = pads.some((t) => /^p-/.test(t))
    const vert = full || pads.some((t) => /^(?:py|pt|pb)-/.test(t))
    const horiz = full || pads.some((t) => /^(?:px|pl|pr|ps|pe)-/.test(t))
    return vert && horiz
  }
  function hasWhitePadSelfOrAncestor(node) {
    if (hasWhitePadClass(openElOf(node))) return true
    let p = node.parent
    while (p) {
      if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p)) {
        if (hasWhitePadClass(openElOf(p))) return true
      }
      p = p.parent
    }
    return false
  }

  function collectClassText(expr, depth = 0, seen = new Set()) {
    if (!expr || depth > 8) return ''
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return expr.text
    if (ts.isTemplateExpression(expr)) {
      let s = expr.head.text
      for (const sp of expr.templateSpans) {
        s += ' ' + collectClassText(sp.expression, depth + 1, seen) + ' ' + sp.literal.text
      }
      return s
    }
    if (
      ts.isParenthesizedExpression(expr) ||
      ts.isAsExpression(expr) ||
      ts.isNonNullExpression(expr) ||
      ts.isSatisfiesExpression(expr)
    ) {
      return collectClassText(expr.expression, depth + 1, seen)
    }
    if (ts.isConditionalExpression(expr)) {
      return (
        collectClassText(expr.whenTrue, depth + 1, seen) +
        ' ' +
        collectClassText(expr.whenFalse, depth + 1, seen)
      )
    }
    if (ts.isBinaryExpression(expr)) {
      const k = expr.operatorToken.kind
      if (
        k === ts.SyntaxKind.PlusToken ||
        k === ts.SyntaxKind.QuestionQuestionToken ||
        k === ts.SyntaxKind.BarBarToken ||
        k === ts.SyntaxKind.AmpersandAmpersandToken
      ) {
        return (
          collectClassText(expr.left, depth + 1, seen) +
          ' ' +
          collectClassText(expr.right, depth + 1, seen)
        )
      }
      return ''
    }
    if (ts.isCallExpression(expr)) {
      return expr.arguments.map((a) => collectClassText(a, depth + 1, seen)).join(' ')
    }
    if (ts.isArrayLiteralExpression(expr)) {
      return expr.elements.map((e) => collectClassText(e, depth + 1, seen)).join(' ')
    }
    if (ts.isIdentifier(expr)) {
      if (seen.has(expr.text)) return ''
      const init = constMap.get(expr.text)
      if (!init) return ''
      seen.add(expr.text)
      const s = collectClassText(init, depth + 1, seen)
      seen.delete(expr.text)
      return s
    }
    if (ts.isPropertyAccessExpression(expr)) {
      // 允许 styles.foo / shellStyles.foo 解析到类字符串常量
      const name = expr.name.text
      const init = constMap.get(name)
      if (init) return collectClassText(init, depth + 1, seen)
      const obj = expr.expression
      if (ts.isIdentifier(obj)) {
        const key = `${obj.text}.${name}`
        const init2 = constMap.get(key)
        if (init2) return collectClassText(init2, depth + 1, seen)
      }
      return ''
    }
    if (ts.isObjectLiteralExpression(expr)) {
      // clsx({ 'border': cond }) 形式:只看键名
      return expr.properties
        .filter((p) => ts.isPropertyAssignment(p))
        .map((p) => p.name.getText(sf).replace(/['"]/g, ''))
        .join(' ')
    }
    return ''
  }

  function getClassText(openEl, attrName = 'className') {
    const p = getAttr(openEl, attrName)
    if (!p || !p.initializer) return ''
    if (ts.isStringLiteral(p.initializer)) return p.initializer.text
    if (ts.isJsxExpression(p.initializer) && p.initializer.expression) {
      return collectClassText(p.initializer.expression)
    }
    return ''
  }

  function exprIdentifiers(expr) {
    const out = []
    if (!expr) return out
    const walk = (n) => {
      if (ts.isIdentifier(n)) {
        out.push(n.text)
        return
      }
      ts.forEachChild(n, walk)
    }
    walk(expr)
    return out
  }

  function classNameIdents(openEl) {
    const p = getAttr(openEl, 'className')
    if (!p || !p.initializer || !ts.isJsxExpression(p.initializer)) return []
    return exprIdentifiers(p.initializer.expression)
  }

  /** 二维码纯外框类名常量(如 QR_PANEL_BOX / qrBoxClass);状态提示卡(STATE/CARD/TEXT)不在内。 */
  function isQrFrameIdent(name) {
    if (!/qr/i.test(name)) return false
    if (!/(?:box|panel|frame|wrap|container|canvas|image|class)/i.test(name)) return false
    if (/(?:state|card|text|title|desc|button|action|msg|hint|label|tab)/i.test(name)) return false
    return true
  }

  function isWebMediaTag(tag) {
    const base = tag.split('.').pop()
    if (
      [
        'img',
        'picture',
        'video',
        'canvas',
        'iframe',
        'object',
        'embed',
        'QRCodeSVG',
        'QRCodeCanvas',
        'QrImage',
        'DocumentImage',
        'ImageViewer',
        'VideoPlayer',
        'PDFViewer',
        'ThreeDViewer',
        'CoverImage',
        'FileImage',
        'MarkdownImage',
        'MarkdownVideo',
      ].includes(base)
    )
      return true
    if (base === 'Image') {
      const mod = importMap.get('Image')
      if (mod && /lucide/.test(mod)) return false
      return true
    }
    return false
  }
  function isRnMediaTag(tag) {
    const base = tag.split('.').pop()
    if (
      [
        'AppImage',
        'ImageBackground',
        'FastImage',
        'ExpoImage',
        'VideoPlayer',
        'WebView',
        'CameraView',
        'AiWorldBrandImage',
        'ImagePreviewModal',
        'DocumentImage',
      ].includes(base)
    )
      return true
    if (base === 'Image' || base === 'Video') {
      const mod = importMap.get(base)
      if (mod && /lucide/.test(mod)) return false
      return true
    }
    return false
  }
  function isRnQrTag(tag) {
    const base = tag.split('.').pop()
    return base === 'QRCode' || base === 'QRCodeSvg'
  }

  // ── RN style 解析 ────────────────────────────────────────────────────────
  function unwrapExpr(expr) {
    let e = expr
    while (
      e &&
      (ts.isParenthesizedExpression(e) ||
        ts.isAsExpression(e) ||
        ts.isSatisfiesExpression(e) ||
        ts.isNonNullExpression(e))
    ) {
      e = e.expression
    }
    return e
  }
  function isNumericZero(expr) {
    const e = unwrapExpr(expr)
    if (!e) return false
    if (ts.isNumericLiteral(e)) return Number(e.text) === 0
    if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken) return true
    return false
  }
  function isTransparentColor(expr) {
    const e = unwrapExpr(expr)
    if (!e) return false
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) {
      return /^\s*(?:transparent|rgba?\([^)]*,\s*0(?:\.0+)?\)|#[0-9a-f]{8}$)/i.test(e.text) &&
        /transparent|#00000000/i.test(e.text)
        ? true
        : /^\s*transparent\s*$/i.test(e.text)
    }
    return false
  }
  function rnStyleTokens(expr, depth = 0, seen = new Set()) {
    const tokens = []
    const e = unwrapExpr(expr)
    if (!e || depth > 8) return tokens
    const add = (t) => {
      if (!tokens.includes(t)) tokens.push(t)
    }
    if (ts.isConditionalExpression(e)) {
      // 条件分支常是「有图/空态占位」:只认无条件部分,避免误伤空态虚线占位框
      return tokens
    }
    if (ts.isArrayLiteralExpression(e)) {
      for (const el of e.elements) {
        for (const t of rnStyleTokens(el, depth + 1, seen)) add(t)
      }
      return tokens
    }
    if (ts.isObjectLiteralExpression(e)) {
      for (const prop of e.properties) {
        if (!ts.isPropertyAssignment(prop)) continue
        const name = prop.name.getText(sf).replace(/['"]/g, '')
        if (!/^border(?:Top|Right|Bottom|Left)?(?:Width|Color)$/.test(name)) continue
        if (/Width$/.test(name)) {
          if (!isNumericZero(prop.initializer)) add(name)
        } else {
          if (!isTransparentColor(prop.initializer)) add(name)
        }
      }
      return tokens
    }
    if (ts.isPropertyAccessExpression(e)) {
      const key = e.name.text
      const obj = e.expression
      if (ts.isIdentifier(obj)) {
        const sheet = styleSheets.get(obj.text)
        if (sheet && sheet.has(key)) {
          const marker = `${obj.text}.${key}`
          if (seen.has(marker)) return tokens
          seen.add(marker)
          return rnStyleTokens(sheet.get(key), depth + 1, seen)
        }
      }
      return tokens
    }
    if (ts.isIdentifier(e)) {
      if (seen.has(e.text)) return tokens
      const init = constMap.get(e.text)
      if (!init) return tokens
      seen.add(e.text)
      return rnStyleTokens(init, depth + 1, seen)
    }
    if (ts.isElementAccessExpression(e)) return tokens
    return tokens
  }
  function stylePropKey(openEl) {
    const p = getAttr(openEl, 'style')
    if (!p || !p.initializer || !ts.isJsxExpression(p.initializer) || !p.initializer.expression)
      return ''
    const raw = p.initializer.expression.getText(sf)
    const m = raw.match(/\b\w+\.(qr[A-Za-z0-9_]+)/)
    return m ? m[1] : ''
  }
  function stylePropKeys(openEl) {
    const p = getAttr(openEl, 'style')
    if (!p || !p.initializer || !ts.isJsxExpression(p.initializer) || !p.initializer.expression)
      return []
    const keys = new Set()
    const walk = (n) => {
      if (
        ts.isPropertyAccessExpression(n) &&
        ts.isIdentifier(n.expression) &&
        /styles?$/i.test(n.expression.text)
      ) {
        keys.add(n.name.text)
      }
      ts.forEachChild(n, walk)
    }
    walk(p.initializer.expression)
    return [...keys]
  }

  // ── 纯媒体子树分析 ───────────────────────────────────────────────────────
  function analyzeChildren(children, fileRn) {
    const state = { hasMedia: false, hasText: false, hasOther: false }
    const mediaCheck = (tag) => {
      if (fileRn) return isRnMediaTag(tag) || isRnQrTag(tag)
      return isWebMediaTag(tag)
    }
    function scanElement(el) {
      const tag = tagNameOf(el)
      const base = tag.split('.').pop()
      if (mediaCheck(tag)) {
        state.hasMedia = true
        return
      }
      if (base === 'Fragment') {
        if (ts.isJsxElement(el)) el.children.forEach(scanChild)
        return
      }
      // 绝对定位遮罩(如二维码过期图标、图片角标)不改变「纯媒体容器」语义
      const elCls = getClassText(openElOf(el))
      if (/\b(?:absolute|pointer-events-none)\b/.test(elCls)) {
        return
      }
      // 嵌套的非媒体元素:这张卡片有标题/按钮/占位图标等业务语义,不算纯媒体容器
      state.hasOther = true
    }
    function hasConditionalSpinner(el) {
      const walk = (children) => {
        for (const ch of children) {
          if (ts.isJsxElement(ch) || ts.isJsxSelfClosingElement(ch)) {
            const base = tagNameOf(ch).split('.').pop()
            if (/^(?:Loader2|LoaderCircle|Loading|Spinner|Skeleton|ScreenSkeleton)$/.test(base))
              return true
            if (/\banimate-(?:spin|pulse)\b/.test(getClassText(openElOf(ch)))) return true
            if (ts.isJsxElement(ch) && walk(ch.children)) return true
          }
        }
        return false
      }
      return ts.isJsxElement(el) ? walk(el.children) : false
    }
    function isConditionalStatusBranch(el) {
      const tag = tagNameOf(el)
      const base = tag.split('.').pop()
      if (base !== 'span' && base !== 'p' && base !== 'div') return false
      const open = openElOf(el)
      if (attrText(open, 'role') === 'alert') return true
      const cls = getClassText(open)
      if (/(?:muted-foreground|destructive|loading|error|hint|placeholder|status)/i.test(cls))
        return true
      return base === 'div' && hasConditionalSpinner(el)
    }
    function scanExpr(expr, depth = 0, conditional = false) {
      const e = unwrapExpr(expr)
      if (!e || depth > 8) return
      if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e)) {
        // 媒体容器里的条件状态文案(加载中/加载失败)不是业务内容,不把纯媒体容器降级成卡片
        if (conditional && isConditionalStatusBranch(e)) return
        scanElement(e)
        return
      }
      if (ts.isJsxFragment(e)) {
        e.children.forEach(scanChild)
        return
      }
      if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) {
        if (e.text.trim()) state.hasText = true
        return
      }
      if (ts.isNumericLiteral(e)) return
      if (
        e.kind === ts.SyntaxKind.TrueKeyword ||
        e.kind === ts.SyntaxKind.FalseKeyword ||
        e.kind === ts.SyntaxKind.NullKeyword ||
        e.kind === ts.SyntaxKind.UndefinedKeyword
      )
        return
      if (ts.isConditionalExpression(e)) {
        scanExpr(e.whenTrue, depth + 1, true)
        scanExpr(e.whenFalse, depth + 1, true)
        return
      }
      if (ts.isBinaryExpression(e)) {
        const k = e.operatorToken.kind
        if (k === ts.SyntaxKind.AmpersandAmpersandToken) {
          // 条件表达式左侧是布尔条件(如 expired && 遮罩),不是业务内容
          scanExpr(e.right, depth + 1, true)
          return
        }
        if (k === ts.SyntaxKind.BarBarToken || k === ts.SyntaxKind.QuestionQuestionToken) {
          scanExpr(e.left, depth + 1)
          scanExpr(e.right, depth + 1)
          return
        }
      }
      if (ts.isCallExpression(e)) {
        const callee = e.expression.getText(sf)
        if (/qr|image|photo|cover|banner|thumb|avatar/i.test(callee)) {
          state.hasMedia = true
          return
        }
        state.hasOther = true
        return
      }
      if (ts.isIdentifier(e)) {
        const init = constMap.get(e.text)
        if (
          init &&
          (ts.isJsxElement(init) ||
            ts.isJsxSelfClosingElement(init) ||
            ts.isConditionalExpression(init))
        ) {
          const before = state.hasOther
          state.hasOther = before
          scanExpr(init, depth + 1)
          return
        }
        // 运行时变量(文案/URL)无法静态判断,按有业务内容处理,避免误报
        state.hasOther = true
        return
      }
      state.hasOther = true
    }
    function scanChild(child) {
      if (ts.isJsxText(child)) {
        if (child.text.trim()) state.hasText = true
        return
      }
      if (ts.isJsxExpression(child)) {
        if (child.expression) scanExpr(child.expression)
        return
      }
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
        scanElement(child)
        return
      }
      if (ts.isJsxFragment(child)) {
        child.children.forEach(scanChild)
        return
      }
      state.hasOther = true
    }
    children.forEach(scanChild)
    return state
  }

  function webInlineStyleHasBorder(expr, depth = 0, seen = new Set()) {
    const e = unwrapExpr(expr)
    if (!e || depth > 6) return false
    if (ts.isObjectLiteralExpression(e)) {
      for (const prop of e.properties) {
        if (!ts.isPropertyAssignment(prop)) continue
        const name = prop.name.getText(sf).replace(/['"]/g, '')
        if (!/^border(?:Width|Color|Style|Top|Right|Bottom|Left)?$/.test(name)) continue
        const init = unwrapExpr(prop.initializer)
        if (init && ts.isStringLiteral(init) && /^(?:0|0px|none|transparent)$/i.test(init.text))
          continue
        if (init && ts.isNumericLiteral(init) && Number(init.text) === 0) continue
        return true
      }
      return false
    }
    if (ts.isArrayLiteralExpression(e))
      return e.elements.some((x) => webInlineStyleHasBorder(x, depth + 1, seen))
    if (ts.isConditionalExpression(e)) {
      return (
        webInlineStyleHasBorder(e.whenTrue, depth + 1, seen) ||
        webInlineStyleHasBorder(e.whenFalse, depth + 1, seen)
      )
    }
    if (ts.isIdentifier(e)) {
      if (seen.has(e.text)) return false
      const init = constMap.get(e.text)
      if (!init) return false
      seen.add(e.text)
      return webInlineStyleHasBorder(init, depth + 1, seen)
    }
    return false
  }

  function visit(node) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const openEl = openElOf(node)
      const tag = tagNameOf(node)
      const base = tag.split('.').pop()
      const lineNode = node

      if (!isRn) {
        // Web / 扩展:图片/视频直贴
        if (isWebMediaTag(tag)) {
          const cls = getClassText(openEl)
          const toks = borderTokens(cls, 'media')
          const styleAttr = getAttr(openEl, 'style')
          let inlineBorder = false
          if (
            styleAttr &&
            styleAttr.initializer &&
            ts.isJsxExpression(styleAttr.initializer) &&
            styleAttr.initializer.expression
          ) {
            inlineBorder = webInlineStyleHasBorder(styleAttr.initializer.expression)
          }
          if (toks.length > 0 || inlineBorder) {
            push(
              'I1',
              lineNode,
              `${tag}${toks.length ? ' ' + toks.join(',') : ''}${inlineBorder ? ' style-border' : ''}`,
            )
          }
          // 原始二维码组件必须恒白底 + 静区:自带 bgColor+marginSize,或包在 bg-white+p-* 容器里
          if (base === 'QRCodeSVG' || base === 'QRCodeCanvas') {
            const selfWhite =
              isWhiteColorText(attrText(openEl, 'bgColor')) &&
              (attrPositiveNumber(openEl, 'marginSize') || attrTruthy(openEl, 'includeMargin'))
            if (!selfWhite && !hasWhitePadSelfOrAncestor(node)) {
              push('I5', lineNode, `${tag} 缺少恒白底/静区`)
            }
          }
        }
        // QrImage / DocumentImage 调用点不得外挂 rounded-full/pill(描边由 I1 媒体直贴统一拦)
        if (base === 'QrImage' || base === 'DocumentImage') {
          const cls = getClassText(openEl)
          const rounded = cls.match(/\brounded-(?:full|pill)\b/)
          if (rounded) push('I1', lineNode, `${tag} ${rounded[0]}`)
        }
        // Web 纯媒体容器
        if (
          ts.isJsxElement(node) &&
          /^[a-z]/.test(base) &&
          !isWebMediaTag(tag) &&
          file !== SHARED_WEB_DOC
        ) {
          const cls = getClassText(openEl)
          const toks = borderTokens(cls, 'wrapper')
          const styleAttr = getAttr(openEl, 'style')
          const inlineBorder =
            !!(
              styleAttr &&
              styleAttr.initializer &&
              ts.isJsxExpression(styleAttr.initializer) &&
              styleAttr.initializer.expression
            ) && webInlineStyleHasBorder(styleAttr.initializer.expression)
          const roleAttr = getAttr(openEl, 'role')
          const roleText =
            roleAttr && roleAttr.initializer && ts.isStringLiteral(roleAttr.initializer)
              ? roleAttr.initializer.text
              : ''
          if (toks.length > 0 || inlineBorder) {
            const qrFrameByIdent = classNameIdents(openEl).some(isQrFrameIdent)
            const st = analyzeChildren(node.children, false)
            if (
              roleText === 'application' ||
              qrFrameByIdent ||
              (st.hasMedia && !st.hasText && !st.hasOther)
            ) {
              push(
                'I2',
                lineNode,
                `${tag}${roleText ? ' role=application' : ''} ${toks.join(',')}${inlineBorder ? ' style-border' : ''}`.trim(),
              )
            }
          }
        }
      } else {
        // RN 图片/视频直贴
        if (isRnMediaTag(tag) && file !== SHARED_RN_DOC) {
          const styleAttr = getAttr(openEl, 'style')
          let toks = []
          if (
            styleAttr &&
            styleAttr.initializer &&
            ts.isJsxExpression(styleAttr.initializer) &&
            styleAttr.initializer.expression
          ) {
            toks = rnStyleTokens(styleAttr.initializer.expression)
          }
          const cls = getClassText(openEl)
          const classToks = borderTokens(cls, 'media')
          if (toks.length > 0 || classToks.length > 0) {
            push('I3', lineNode, `${tag} ${[...toks, ...classToks].join(',')}`)
          }
        }
        // RN 二维码组件必须显式恒白底(禁止跟随暗色主题翻面)
        if (isRnQrTag(tag)) {
          const bgAttr = getAttr(openEl, 'backgroundColor')
          let white = false
          if (bgAttr && bgAttr.initializer) {
            if (ts.isStringLiteral(bgAttr.initializer)) {
              white = isWhiteColorText(bgAttr.initializer.text)
            } else if (ts.isJsxExpression(bgAttr.initializer) && bgAttr.initializer.expression) {
              white = isWhiteRnColorExpr(bgAttr.initializer.expression)
            }
          }
          if (!white) push('I5', lineNode, `${tag} 缺少恒白 backgroundColor`)
        }
        // RN 容器:纯媒体容器或二维码专用容器
        if (
          ts.isJsxElement(node) &&
          !isRnMediaTag(tag) &&
          !isRnQrTag(tag) &&
          /^(?:View|Tappable|Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|Animated\.View)$/.test(
            tag,
          ) &&
          file !== SHARED_RN_DOC
        ) {
          const styleAttr = getAttr(openEl, 'style')
          let toks = []
          if (
            styleAttr &&
            styleAttr.initializer &&
            ts.isJsxExpression(styleAttr.initializer) &&
            styleAttr.initializer.expression
          ) {
            toks = rnStyleTokens(styleAttr.initializer.expression)
          }
          const classToks = borderTokens(getClassText(openEl), 'wrapper')
          const allToks = [...new Set([...toks, ...classToks])]
          if (allToks.length > 0) {
            const st = analyzeChildren(node.children, true)
            const keys = stylePropKeys(openEl)
            const qrBoxKey = keys.find((k) =>
              /^qr(?:Box|Wrap|Canvas|NodeBox|Image|ImageBox|Frame|Container)$/i.test(k),
            )
            const mediaTileKey = keys.find((k) =>
              /^(?:coverItem|coverTile|coverOption|coverImage|thumb(?:nail)?|photo|media(?:Box|Frame|Tile|Wrap|Preview)|image(?:Box|Frame|Tile|Wrap|Preview|Container))$/i.test(
                k,
              ),
            )
            if (
              (st.hasMedia && !st.hasText && !st.hasOther) ||
              ((qrBoxKey || mediaTileKey) && st.hasMedia)
            ) {
              const key = qrBoxKey || mediaTileKey || keys[0] || stylePropKey(openEl)
              push('I3', lineNode, `${tag}${key ? ' styles.' + key : ''} ${allToks.join(',')}`)
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  // RN 二维码图片样式必须自身恒白底(qrImage/qrImg 不得用主题色)
  // 直接遍历 AST 对象属性,覆盖 StyleSheet.create / 普通对象 / createStyles(tk) 返回对象
  if (isRn) {
    const checkQrImageObjects = (n) => {
      if (
        ts.isPropertyAssignment(n) &&
        n.initializer &&
        ts.isObjectLiteralExpression(n.initializer)
      ) {
        const styleName = n.name.getText(sf).replace(/['"]/g, '')
        if (/^(?:qr(?:image|img)|qr|qrcode)$/i.test(styleName)) {
          let bg = null
          for (const prop of n.initializer.properties) {
            if (
              ts.isPropertyAssignment(prop) &&
              prop.name.getText(sf).replace(/['"]/g, '') === 'backgroundColor'
            ) {
              bg = prop.initializer
              break
            }
          }
          if (!bg || !isWhiteRnColorExpr(bg)) {
            push('I5', bg || n.initializer, `styles.${styleName} 缺少恒白底`)
          }
        } else if (/canvas(?:surface|container|wrap|view|box|frame|stage|area)/i.test(styleName)) {
          const toks = rnStyleTokens(n.initializer)
          if (toks.length > 0) push('I3', n.initializer, `styles.${styleName} ${toks.join(',')}`)
        }
      }
      ts.forEachChild(n, checkQrImageObjects)
    }
    checkQrImageObjects(sf)
  }
  return hits
}

function isExempt(rawText, line) {
  const lines = rawText.split(/\r?\n/)
  const cur = lines[line - 1] ?? ''
  const prev = lines[line - 2] ?? ''
  return /image-border-exempt:\s*\S{6,}/.test(cur) || /image-border-exempt:\s*\S{6,}/.test(prev)
}

function selfTest() {
  const cases = [
    {
      name: 'I1 捕获 img 描边',
      text: '<img src="/a.png" alt="" className="h-10 w-10 rounded-md border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 捕获 video 描边',
      text: '<video src="/a.mp4" className="w-full rounded-md border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 普通无描边图片不误报',
      text: '<img src={url} alt="" className="h-auto w-full rounded-md object-contain" />',
      rule: 'I1',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获纯媒体容器描边',
      text: '<div className="overflow-hidden rounded-md border border-line-container"><img src={url} alt="" /></div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 卡片容器含标题不误报',
      text: '<div className="rounded-lg border border-line-container p-3"><img src={url} alt="" /><h2>标题</h2></div>',
      rule: 'I2',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 聚焦 outline 不误报',
      text: '<button className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-line-focus"><img src={url} alt="" /></button>',
      rule: 'I2',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I3 捕获 RN 图片样式描边',
      text: "const styles = StyleSheet.create({ cover: { width: '100%', borderWidth: 1, borderColor: '#000' } })\nconst A = () => <AppImage source={{ uri: x }} style={styles.cover} />",
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN 内联数组样式描边',
      text: 'const A = () => <AppImage source={{ uri: x }} style={[styles.shot, { borderWidth: 1, borderColor: "#fff" }]} />',
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN 纯媒体 View 描边',
      text: '<View style={{ borderWidth: 1, borderColor: "#ccc" }}><AppImage source={{ uri: x }} /></View>',
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 条件空态占位框不误报',
      text: "const styles = StyleSheet.create({ btn: { width: 80 }, empty: { borderWidth: 1, borderColor: '#000', borderStyle: 'dashed' } })\nconst A = ({ v }) => <Tappable style={[styles.btn, v ? null : styles.empty]}><AppImage source={{ uri: v }} /></Tappable>",
      rule: 'I3',
      want: 0,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获二维码专用盒描边',
      text: "const shellStyles = StyleSheet.create({ qrNodeBox: { width: 200, borderWidth: 1, borderColor: '#000' } })\nconst A = () => <View style={shellStyles.qrNodeBox}><QRCode value={x} /></View>",
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 无边框二维码盒不误报',
      text: "const shellStyles = StyleSheet.create({ qrNodeBox: { width: 200, backgroundColor: '#fff' } })\nconst A = () => <View style={shellStyles.qrNodeBox}><QRCode value={x} /></View>",
      rule: 'I3',
      want: 0,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I1 捕获 QrImage 外挂描边',
      text: '<QrImage src={url} alt="qr" size="lg" className="border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I4 捕获 QrImage 规范退化',
      text: 'export function QrImage() { return <span className="bg-white p-2 border border-line-container" /> }',
      rule: 'I4',
      want: 1,
      file: SHARED_WEB_QR,
    },
    {
      name: 'I4 正常 QrImage 不误报',
      text: 'export function QrImage() { return <span className="inline-flex rounded-md bg-white p-2"><img src={src} alt={alt} /></span> }',
      rule: 'I4',
      want: 0,
      file: SHARED_WEB_QR,
    },
    {
      name: 'I1 捕获 canvas 描边',
      text: '<canvas width={200} height={200} className="rounded-md border border-line-container bg-muted" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 捕获 iframe 直贴描边',
      text: '<iframe src={u} title="preview" className="h-40 w-full rounded-md border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获 iframe + 条件加载占位容器描边',
      text: 'const A = ({ loading, src }) => <div className="overflow-hidden rounded-md border border-line-divider bg-white">{loading || !src ? <div className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin" /></div> : <iframe src={src} title="p" className="h-40 w-full" />}</div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 iframe 卡片带标题按钮不误报',
      text: '<div className="rounded-lg border border-line-container"><div><span>预览</span><button>打开画布</button></div><iframe src={u} title="p" className="w-full" /></div>',
      rule: 'I2',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 捕获 ImageViewer 外挂描边',
      text: '<ImageViewer src={url} alt="x" className="max-h-[480px] border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 捕获 VideoPlayer 外挂描边',
      text: '<VideoPlayer src={url} className="aspect-video border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 捕获二维码 SVG 自身描边',
      text: '<QRCodeSVG value={v} size={200} className="border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获二维码 SVG 纯容器描边',
      text: '<div className="rounded-md border border-line-container-strong bg-white p-3"><QRCodeSVG value={v} size={200} /></div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获二维码专用外框常量描边',
      text: "const QR_PANEL_BOX = 'relative rounded-md border border-line-container bg-white'\nconst A = () => <div className={QR_PANEL_BOX}><iframe /></div>",
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获带绝对遮罩的二维码容器描边',
      text: '<div className="rounded-md border border-line-container bg-white p-3"><QRCodeSVG value={v} size={200} />{expired && <div className="absolute inset-0 flex items-center justify-center"><XCircle /></div>}</div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获画布型预览容器描边',
      text: '<div role="application" tabIndex={0} className="h-[60vh] overflow-auto border border-line-container outline-none"><div dangerouslySetInnerHTML={{ __html: svg }} /></div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 捕获纯媒体容器 inline style 描边',
      text: '<div style={{ border: \'1px solid red\' }}><img src={u} alt="" /></div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I2 二维码加文案的卡片容器不误报',
      text: '<div className="rounded-md border border-line-container bg-card p-3"><QrImage src={u} alt="qr" /><p>请扫码</p></div>',
      rule: 'I2',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I1 扩展 src 目录同样受管',
      text: '<img src={u} alt="" className="rounded-md border border-line-container" />',
      rule: 'I1',
      want: 1,
      file: 'apps/extension/src/components/Test.tsx',
    },
    {
      name: 'I3 捕获 RN VideoPlayer 自身描边',
      text: "const styles = StyleSheet.create({ v: { borderWidth: 1, borderColor: '#000' } })\nconst A = () => <VideoPlayer source={x} style={styles.v} />",
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN AiWorldBrandImage 自身描边',
      text: "const styles = StyleSheet.create({ v: { borderWidth: 1, borderColor: '#000' } })\nconst A = () => <AiWorldBrandImage uri={u} style={styles.v} />",
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN 封面瓦片选中描边',
      text: "const styles = StyleSheet.create({ coverItem: { width: '48%', borderWidth: 2, borderColor: '#000' }, coverItemActive: { borderColor: '#fff' } })\nconst A = ({ c, sel }) => <Tappable style={[styles.coverItem, sel && styles.coverItemActive]}><AppImage source={{ uri: c.url }} /><Text>{c.label}</Text></Tappable>",
      rule: 'I3',
      want: 1,
      file: 'packages/app/src/features/aigc-cover/Test.tsx',
    },
    {
      name: 'I3 RN 二维码卡片容器含文案不误报',
      text: "const styles = StyleSheet.create({ qrCard: { borderWidth: 1, borderColor: '#000' } })\nconst A = () => <View style={styles.qrCard}><Text>扫码</Text><Image source={{ uri: u }} /><Text>提示</Text></View>",
      rule: 'I3',
      want: 0,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN 纯媒体容器 className 描边',
      text: '<View className="rounded-md border border-line-container"><AppImage source={{ uri: u }} /></View>',
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I5 捕获 Web 原始二维码无白底静区',
      text: '<div className="flex gap-4"><QRCodeSVG value={v} size={160} /></div>',
      rule: 'I5',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I5 Web 原始二维码包 bg-white+p-3 容器不误报',
      text: '<div className="rounded-lg bg-white p-3"><QRCodeSVG value={v} size={160} /></div>',
      rule: 'I5',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I5 捕获 Web 原始二维码白底缺横向静区(仅 py-2)',
      text: '<div className="rounded-lg bg-white py-2"><QRCodeSVG value={v} size={160} /></div>',
      rule: 'I5',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I5 Web 原始二维码 bg-white+px-3+py-2 不误报',
      text: '<div className="rounded-lg bg-white px-3 py-2"><QRCodeSVG value={v} size={160} /></div>',
      rule: 'I5',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I5 Web 原始二维码自带 bgColor+marginSize 不误报',
      text: '<QRCodeSVG value={v} size={160} bgColor="#ffffff" marginSize={3} />',
      rule: 'I5',
      want: 0,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I5 捕获 RN 二维码组件缺恒白 backgroundColor',
      text: '<View style={styles.qrWrap}><QRCode value={v} size={180} /></View>',
      rule: 'I5',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I5 RN 二维码组件显式恒白不误报',
      text: '<QRCode value={v} size={180} backgroundColor={rnCssLight.surfaceLight} />',
      rule: 'I5',
      want: 0,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I5 捕获 createStyles 返回对象 qrImage 缺恒白底',
      text: 'function createStyles(tk) { return { qrImage: { width: 180, height: 180 } } }\nconst A = () => null',
      rule: 'I5',
      want: 1,
      file: 'packages/app/src/features/Test.tsx',
    },
    {
      name: 'I5 捕获 RN qrImage 样式缺恒白底',
      text: 'const styles = StyleSheet.create({ qrImage: { width: 180, height: 180 } })\nconst A = () => <Image source={x} style={styles.qrImage} />',
      rule: 'I5',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I5 RN qrImage 样式恒白底不误报',
      text: 'const styles = StyleSheet.create({ qrImage: { width: 180, height: 180, backgroundColor: rnCssLight.surfaceLight } })\nconst A = () => <Image source={x} style={styles.qrImage} />',
      rule: 'I5',
      want: 0,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I5 捕获 RN qr/code 裸二维码图片样式缺恒白底',
      text: 'const styles = StyleSheet.create({ qr: { width: 200, height: 200 }, qrcode: { width: 176, height: 176 } })\nconst A = () => <Image source={x} style={styles.qr} />',
      rule: 'I5',
      want: 2,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I5 RN qrcode 样式恒白底不误报',
      text: 'const styles = StyleSheet.create({ qrcode: { width: 176, height: 176, backgroundColor: rnCssLight.surfaceLight } })\nconst A = () => <Image source={x} style={styles.qrcode} />',
      rule: 'I5',
      want: 0,
      file: 'packages/app/src/features/recruitment/Test.tsx',
    },
    {
      name: 'I2 捕获含条件加载/报错状态的画布容器描边',
      text: 'const A = ({ loading, err }) => <div className="rounded-lg border border-line-container bg-muted/40 p-2"><canvas width={200} height={200} />{loading && <span className="text-muted-foreground">加载中</span>}{err && <span role="alert" className="text-destructive">加载失败</span>}</div>',
      rule: 'I2',
      want: 1,
      file: 'apps/web/src/components/Test.tsx',
    },
    {
      name: 'I3 捕获 RN 画布 Surface 样式描边',
      text: 'const styles = StyleSheet.create({ canvasSurface: { flex: 1, borderRadius: 8, borderWidth: STROKE_WIDTH.base, borderColor: tk.line.container } })\nconst A = () => <View style={styles.canvasSurface}><Svg /></View>',
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 RN 画布 Surface 无描边不误报',
      text: 'const styles = StyleSheet.create({ canvasSurface: { flex: 1, borderRadius: 8, backgroundColor: tk.surface.card } })\nconst A = () => <View style={styles.canvasSurface}><Svg /></View>',
      rule: 'I3',
      want: 0,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN WebView 直贴描边',
      text: 'const A = () => <WebView source={u} style={{ width: "100%", height: 300, borderWidth: STROKE_WIDTH.base, borderColor: tk.line.container }} />',
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
    {
      name: 'I3 捕获 RN CameraView 直贴描边',
      text: 'const A = () => <CameraView style={{ flex: 1, borderWidth: STROKE_WIDTH.base, borderColor: tk.line.container }} />',
      rule: 'I3',
      want: 1,
      file: 'apps/mobile-rn/src/screens/Test.tsx',
    },
  ]
  let failed = 0
  for (const c of cases) {
    const hits = analyzeText(c.text, c.file).filter((h) => h.rule === c.rule)
    if (hits.length !== c.want) {
      failed += 1
      console.error(`❌ 自检失败「${c.name}」: want=${c.want} got=${hits.length}`)
    }
  }
  if (failed > 0) {
    console.error(`❌ 自检 ${failed}/${cases.length} 例失败`)
    process.exit(1)
  }
  console.log(`✅ 自检通过(${cases.length} 例)`)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    selfTest()
    return
  }
  let picked
  try {
    picked = faceFromArgvOf(argv, { def: 'head' })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`❌ 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }
  if (picked.error) {
    console.error(`❌ 未判定:${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  let files
  let texts
  try {
    files = listFaceFiles(ROOT, face, { paths: ROOTS }).filter(isCandidate)
    texts = readContentsOf(ROOT, face, files, { chunk: 200, maxBuffer: 512 * 1024 * 1024 })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`❌ 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const missing = files.filter((p) => texts[p] === null || texts[p] === undefined)
  if (missing.length > 0) {
    console.error(`❌ 未判定:${face} 面有 ${missing.length} 个文件取不到(首:${missing[0]})`)
    process.exit(2)
  }
  const hits = []
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  for (const p of files) {
    const raw = texts[p]
    const found = analyzeText(raw, p).filter((h) => !isExempt(raw, h.line))
    for (const h of found) {
      if (!(h.rule in totals)) continue
      totals[h.rule] += 1
      hits.push({ file: p, ...h })
    }
  }
  const summary = RULES.map((r) => `${r.id} ${totals[r.id]}`).join(' / ')
  console.log(`[image-border-single-source] 面=${face} 文件=${files.length} ${summary}`)
  if (hits.length > 0) {
    hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
    console.error('\n❌ 发现图片/视频/二维码描边或共享组件退化:')
    for (const h of hits) {
      const rule = RULES.find((r) => r.id === h.rule)
      console.error(`  ${h.rule} ${h.file}:${h.line} — ${rule?.label} (${h.detail})`)
      console.error(`    改法:${rule?.fix}`)
    }
    process.exit(1)
  }
  console.log(
    '✅ 全项目图片/视频/二维码无描边,二维码恒白底静区,共享 QrImage/DocumentImage 规范完好',
  )
}

if (
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1].endsWith('check-image-border-single-source.mjs'))
) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
