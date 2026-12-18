// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁:Web 端弹层底栏 / 成对动作行里的取消键禁止用 `variant="outline"`。
 *
 * 依据(2026-12-19 李总定规,与 RN 端 check-rn-ui-single-source R47 同一条规则):
 *   弹层固定底栏(`DialogFooter` / 任意带 `footer` 属性的弹层)内禁止出现 outline 描边按钮;
 *   弹层/确认区内的取消、关闭族按钮与表单成对动作行的取消/次操作不得用 outline,
 *   统一走 `variant="tertiary"`(灰底无框)或 `ghost`,主操作走默认档或 `destructive`。
 *   outline 只留给工具条与独立控件。
 *
 * 判据:TypeScript AST 逐文件解析(不是正则),命中任一即计数:
 *   ① 祖先 JSX 标签名以 `Footer` 结尾,或任一祖先元素带 `footer` 属性;
 *   ② 处于 Dialog/Sheet/Drawer/Modal/Alert/Popup/Overlay/Confirm 类祖先内,且按钮文案含取消/关闭族;
 *   ③ 同一父容器内存在保存/确认/提交/删除族主按钮,且本按钮文案含取消族。
 *   行内豁免:`cancel-outline-exempt: <至少 2 字原因>`(命中行上方 8 行内),须可审计。
 *
 * 档位:零存量(2026-12-19 迁移 363 处后清零),新增即红。
 * 用法:node scripts/check-web-dialog-outline.mjs [--staged|--worktree] [--list]; --self-test。
 * 应急:HUSKY_SKIP_WEB_DIALOG_OUTLINE=1(须在提交信息写定向说明)。
 */
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { listFaceFiles, selectFace, faceTextMap, Undetermined } from './lib/face-reader.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const TARGETS = ['apps/web/app', 'apps/web/src', 'packages/ui-react/src']
const REQ = createRequire(resolve(ROOT, 'apps/web/package.json'))
const ts = REQ('typescript')
const EXCLUDE_RE =
  /(\.test\.|__tests__[/\\]|[/\\]tests?[/\\]|node_modules|[/\\]dist[/\\]|\.stories\.)/
const CANCEL_RE =
  /取消|关闭|返回|放弃|暂不|稍后|不了|Cancel|Close|Dismiss|GoBack|goBack|go-back|_back\b/i
const CONFIRM_RE =
  /保存|确认|确定|提交|删除|完成|导入|开通|支付|购买|去充值|立即|好的|知道了|Save|Confirm|Submit|Delete|Done|OK|OKAY/i
const DIALOG_TAG_RE = /Dialog|Sheet|Drawer|Modal|Alert|Popup|BottomPop|Overlay|Confirm/i
const EXEMPT_RE = /cancel-outline-exempt:\s*(\S.*)$/

function jsxName(name) {
  if (!name) return ''
  if (ts.isIdentifier(name)) return name.text
  if (name.kind === ts.SyntaxKind.JsxNamespacedName)
    return name.namespace.text + ':' + name.name.text
  return name.getText()
}
function getAttr(opening, attrName) {
  for (const a of opening.attributes.properties) {
    if (ts.isJsxAttribute(a) && a.name.getText() === attrName) return a
  }
  return null
}
function attrString(attr) {
  if (!attr) return null
  if (!attr.initializer) return 'true'
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const e = attr.initializer.expression
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
  }
  return null
}
function callText(e) {
  if (!e || !ts.isCallExpression(e)) return ''
  const callee = e.expression
  const name = ts.isIdentifier(callee)
    ? callee.text
    : ts.isPropertyAccessExpression(callee)
      ? callee.name.text
      : ''
  if (!/^(t|tc|i18n\.t|translate)$/.test(name) && !/[tT]ranslate$/.test(name)) return ''
  const a0 = e.arguments[0]
  if (a0 && (ts.isStringLiteral(a0) || ts.isNoSubstitutionTemplateLiteral(a0))) return a0.text
  return ''
}
function collectText(node, depth = 0) {
  if (depth > 8 || !node) return ''
  if (ts.isJsxText(node)) return node.text
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isJsxExpression(node)) {
    const e = node.expression
    if (!e) return ''
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text
    if (ts.isTemplateExpression(e))
      return e.head.text + e.templateSpans.map((s) => s.literal.text).join('')
    if (ts.isConditionalExpression(e))
      return collectText(e.whenTrue, depth + 1) + ' ' + collectText(e.whenFalse, depth + 1)
    if (ts.isBinaryExpression(e))
      return collectText(e.left, depth + 1) + ' ' + collectText(e.right, depth + 1)
    if (ts.isCallExpression(e)) return callText(e)
    return ''
  }
  if (ts.isJsxElement(node)) return node.children.map((c) => collectText(c, depth + 1)).join(' ')
  if (ts.isJsxFragment(node)) return node.children.map((c) => collectText(c, depth + 1)).join(' ')
  if (ts.isParenthesizedExpression(node)) return collectText(node.expression, depth + 1)
  return ''
}
function nodeLabel(opening, children) {
  const parts = []
  for (const child of children || []) parts.push(collectText(child))
  for (const attrName of ['aria-label', 'title', 'data-action']) {
    const s = attrString(getAttr(opening, attrName))
    if (s) parts.push(s)
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}
function isOutlineButton(opening) {
  return (
    /Button$/.test(jsxName(opening.tagName)) &&
    attrString(getAttr(opening, 'variant')) === 'outline'
  )
}
function hasPrimaryButtonSibling(el, ancestors) {
  const parent = ancestors[ancestors.length - 1]
  if (!parent || !parent.children) return false
  for (const c of parent.children) {
    if (c === el || !ts.isJsxElement(c)) continue
    if (!/Button$/.test(jsxName(c.openingElement.tagName))) continue
    const v = attrString(getAttr(c.openingElement, 'variant'))
    if (v === 'outline' || v === 'ghost' || v === 'bare' || v === 'link' || v === 'tertiary')
      continue
    if (CONFIRM_RE.test(nodeLabel(c.openingElement, c.children))) return true
  }
  return false
}
function isExempt(text, pos) {
  const lineStart = text.lastIndexOf('\n', pos) + 1
  const lines = text.slice(0, lineStart).split('\n')
  for (const l of lines.slice(-8)) {
    const m = l.match(EXEMPT_RE)
    if (m && m[1].trim().length >= 2) return true
  }
  return false
}

export function findViolations(rel, text) {
  if (!text.includes('outline')) return []
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out = []
  const ancestors = []
  function inspect(opening, children, node, selfClosing) {
    if (!isOutlineButton(opening)) return
    const label = nodeLabel(opening, children)
    const inFooter = ancestors.some((a) => /Footer$/.test(a.tag) || a.attrs.includes('footer'))
    const inDialog = ancestors.some((a) => DIALOG_TAG_RE.test(a.tag) || a.attrs.includes('footer'))
    if (!(
      inFooter ||
      (inDialog && CANCEL_RE.test(label)) ||
      (hasPrimaryButtonSibling(
        selfClosing ? { openingElement: opening, children: [] } : node,
        ancestors,
      ) &&
        CANCEL_RE.test(label))
    ))
      return
    if (isExempt(text, node.getStart(sf))) return
    const pos = sf.getLineAndCharacterOfPosition(node.getStart(sf))
    out.push({
      file: rel,
      line: pos.line + 1,
      reason: inFooter ? 'footer' : inDialog ? 'dialogCancel' : 'pairCancel',
      label,
    })
  }
  function visit(node) {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement
      inspect(opening, node.children, node, false)
      ancestors.push({
        tag: jsxName(opening.tagName),
        attrs: opening.attributes.properties
          .map((a) => (ts.isJsxAttribute(a) ? a.name.getText() : ''))
          .join(','),
        children: node.children,
      })
      ts.forEachChild(node, visit)
      ancestors.pop()
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      inspect(node, [], node, true)
      ancestors.push({
        tag: jsxName(node.tagName),
        attrs: node.attributes.properties
          .map((a) => (ts.isJsxAttribute(a) ? a.name.getText() : ''))
          .join(','),
        children: null,
      })
      ts.forEachChild(node, visit)
      ancestors.pop()
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

function selfTest() {
  const cases = [
    [
      'footer outline cancel',
      `<Dialog><DialogContent><DialogFooter><Button variant="outline">取消</Button><Button>保存</Button></DialogFooter></DialogContent></Dialog>`,
      1,
    ],
    [
      'footer i18n cancel',
      `<Dialog><DialogContent><DialogFooter><Button variant="outline">{t('cancel')}</Button><Button>{t('save')}</Button></DialogFooter></DialogContent></Dialog>`,
      1,
    ],
    [
      'footer tertiary ok',
      `<Dialog><DialogContent><DialogFooter><Button variant="tertiary">取消</Button><Button>保存</Button></DialogFooter></DialogContent></Dialog>`,
      0,
    ],
    [
      'footer ghost ok',
      `<Dialog><DialogContent><DialogFooter><Button variant="ghost">取消</Button><Button>保存</Button></DialogFooter></DialogContent></Dialog>`,
      0,
    ],
    ['prop footer outline', `<Modal open footer={<Button variant="outline">取消</Button>} />`, 1],
    [
      'dialog close outline',
      `<Dialog><DialogContent><Button variant="outline">{t('close')}</Button></DialogContent></Dialog>`,
      1,
    ],
    [
      'paired cancel outline',
      `<div><Button variant="outline">{t('cancel')}</Button><Button>{t('save')}</Button></div>`,
      1,
    ],
    [
      'paired cancel tertiary ok',
      `<div><Button variant="tertiary">{t('cancel')}</Button><Button>{t('save')}</Button></div>`,
      0,
    ],
    [
      'toolbar outline ok',
      `<div><Button variant="outline">筛选</Button><Button variant="outline">刷新</Button></div>`,
      0,
    ],
    [
      'exempt with reason',
      `// cancel-outline-exempt: 特殊工具条\n<DialogFooter><Button variant="outline">取消</Button></DialogFooter>`,
      0,
    ],
    [
      'exempt empty reason rejected',
      `// cancel-outline-exempt:\n<DialogFooter><Button variant="outline">取消</Button></DialogFooter>`,
      1,
    ],
    [
      'expression outline',
      `<DialogFooter><Button variant={'outline'}>取消</Button></DialogFooter>`,
      1,
    ],
    ['comment mention ignored', `// variant="outline" 取消\nconst x = 1`, 0],
  ]
  let fail = 0
  for (const [name, code, want] of cases) {
    const got = findViolations('test.tsx', code)
    if (got.length !== want) {
      console.error(`SELF_TEST_FAIL ${name}: want ${want}, got ${got.length}`)
      fail++
    }
  }
  if (fail) process.exit(1)
  console.log(`✅ 自测通过(${cases.length} 例)`)
  process.exit(0)
}

function hasFlag(name) {
  return process.argv.includes(name)
}
function specOf(face, rel) {
  return face === 'worktree' ? rel : face === 'staged' ? `:${rel}` : `HEAD:${rel}`
}
function main() {
  const picked = selectFace({
    staged: hasFlag('--staged'),
    worktree: hasFlag('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`WEB_DIALOG_OUTLINE=UNDETERMINED ${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  let list
  try {
    list = listFaceFiles(ROOT, face, { paths: TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`WEB_DIALOG_OUTLINE=UNDETERMINED 枚举被审面失败(face=${face}):${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const files = list.filter((p) => /\.tsx$/.test(p) && !EXCLUDE_RE.test(p))
  if (files.length === 0) {
    console.error(`WEB_DIALOG_OUTLINE=UNDETERMINED 枚举到 0 个候选文件(face=${face}),判死不记绿`)
    process.exit(2)
  }
  const texts = faceTextMap(face, files)
  const violations = []
  let unreadable = 0
  for (const rel of files) {
    const text = texts.get(specOf(face, rel))
    if (text === null || text === undefined) {
      unreadable++
      continue
    }
    violations.push(...findViolations(rel, text))
  }
  if (unreadable > 0) {
    console.error(`WEB_DIALOG_OUTLINE=UNDETERMINED (${unreadable} files unreadable, face=${face})`)
    process.exit(2)
  }
  if (violations.length > 0) {
    console.error(`WEB_DIALOG_OUTLINE=FAIL (${violations.length} 处, face=${face})`)
    for (const v of violations) {
      console.error(`  ${v.file}:${v.line} [${v.reason}] ${v.label || '(无文案)'}`)
    }
    console.error(
      '  💡 弹层底栏/成对动作行里的取消、关闭、次操作改 `variant="tertiary"`(灰底无框)或 `variant="ghost"`;',
    )
    console.error('     主操作保持默认档或 `destructive`;outline 只用于工具条/独立控件。')
    console.error('     确属工具条特例在命中行上方写 `cancel-outline-exempt: <原因>`。')
    process.exit(1)
  }
  console.log(`WEB_DIALOG_OUTLINE=PASS (0 处, face=${face}, 扫描 ${files.length} 个 tsx)`)
}

if (
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1].endsWith('check-web-dialog-outline.mjs'))
) {
  if (hasFlag('--self-test')) selfTest()
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
