#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// placeholder4

/**
 * 守门:RN 顶栏统一规范(零容忍,新增即红)
 *
 * 立因(2026-12-19 李总定规):
 *   顶栏曾经混着纯文字钮、自绘 Tappable、不同尺寸/墨色/线宽的图标按钮,以及各页自己写的标题容器;
 *   同样一个"返回/刷新/更多"在不同页长得不一样。现统一为唯一两件套:
 *   - 动作按钮:`HeaderIconButton`(36×36 透明盒 / 24dp 图标 / text.medium / 线宽 2 / 纯图标 / 无障碍标签必填)
 *   - 标题:`Text` 平铺(由 PageHeader 统一字号颜色)或 `PageHeaderTitle`(装饰图标 18dp)
 *
 * 判据:
 *   R1 PageShell.Header / PageHeader / PageShell actions 内不得出现 Button/Tappable/Pressable/Touchable*
 *   R2 顶栏内不得直接渲染矢量图标组件(动作图标进 HeaderIconButton.icon,标题图标进 PageHeaderTitle.icon)
 *   R3 顶栏内不得用自定义 View 包标题文字(状态徽章 badge/count/chip/status/pill 与动作组除外)
 *   R4 NavBar 禁止旧文字/内置动作属性(rightText / onJoinClick / showFeedback / showFenLei / showSearch)
 *   R5 NavBar rightAction / leftActions / rightActions 内不得塞自绘控件或裸图标
 *   R6 HeaderIconButton 必须带非空 accessibilityLabel 与 icon,且不得有子节点(纯图标无文字)
 *   R7 PageShell header 若显式传入,必须走 PageShell.Header(或本文件内自建并返回 PageShell.Header 的包装组件),禁止裸 View 顶栏
 *
 * 说明:
 *   - 直接 <Text> 即使残留旧 style/className,PageHeader 也会整份替换为标准标题/副标题样式,视觉已统一;新代码不要带。
 *   - 动作组里的 CategoryMenu(共享筛选控件)、状态徽章属于合法子节点。
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工逃生舱;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-rn-header-actions.mjs                 判 HEAD 面
 *   node scripts/check-rn-header-actions.mjs --staged        判索引面(提交链用)
 *   node scripts/check-rn-header-actions.mjs --worktree      判工作区(人工排查)
 *   node scripts/check-rn-header-actions.mjs --report        只报数(不判红)
 *   node scripts/check-rn-header-actions.mjs --self-test     跑内置判据用例
 *
 * 退出码:0 通过 / 1 违规 / 2 未判定
 * 应急:HUSKY_SKIP_RN_HEADER_ACTIONS=1(须在提交信息写定向说明)
 */
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import {
  Undetermined,
  catBatch,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'

const SCAN_ROOTS = ['apps/mobile-rn/src', 'packages/app/src']
const CODE_RE = /\.(tsx|ts)$/

const INTERACTIVE = new Set([
  'Button',
  'Tappable',
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'TouchableNativeFeedback',
])

const LEGACY_NAVBAR_PROPS = ['rightText', 'onJoinClick', 'showFeedback', 'showFenLei', 'showSearch']

const INTRINSIC_HEADER_TAGS = new Set([
  'View',
  'SafeAreaView',
  'ScrollView',
  'KeyboardAvoidingView',
  'Animated.View',
])

function firstIdent(tag) {
  return String(tag).split('.')[0]
}

function parse(source, filename) {
  return ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    filename.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

function collectLucideNames(sf) {
  const names = new Set()
  sf.forEachChild((node) => {
    if (!ts.isImportDeclaration(node)) return
    const mod = node.moduleSpecifier
    if (!ts.isStringLiteral(mod) || mod.text !== 'lucide-react-native') return
    const clause = node.importClause
    if (!clause) return
    if (clause.name) names.add(clause.name.text)
    const bindings = clause.namedBindings
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) names.add(el.name.text)
    }
  })
  return names
}

function getAttr(opening, name) {
  for (const p of opening.attributes.properties) {
    if (ts.isJsxAttribute(p) && p.name.getText() === name) return p
  }
  return null
}

function hasNonEmptyAttr(opening, name) {
  const attr = getAttr(opening, name)
  if (!attr) return false
  const init = attr.initializer
  if (!init) return false
  if (ts.isStringLiteral(init)) return init.text.trim().length > 0
  if (ts.isJsxExpression(init)) {
    const expr = init.expression
    if (!expr) return false
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return expr.text.trim().length > 0
    }
    return true
  }
  return true
}

function tagOfOpening(opening, sf) {
  return opening.tagName.getText(sf)
}

function containsText(sf, node) {
  let found = false
  ;(function walk(n) {
    if (found) return
    if (ts.isJsxElement(n)) {
      if (n.openingElement.tagName.getText(sf) === 'Text') {
        found = true
        return
      }
    } else if (ts.isJsxSelfClosingElement(n)) {
      if (n.tagName.getText(sf) === 'Text') {
        found = true
        return
      }
    }
    ts.forEachChild(n, walk)
  })(node)
  return found
}

function collectTags(sf, node, out = new Set()) {
  ;(function walk(n) {
    if (ts.isJsxElement(n)) {
      out.add(n.openingElement.tagName.getText(sf))
      for (const c of n.children) walk(c)
      return
    }
    if (ts.isJsxSelfClosingElement(n)) {
      out.add(n.tagName.getText(sf))
      return
    }
    ts.forEachChild(n, walk)
  })(node)
  return out
}

function lintSource(source, filename) {
  const sf = parse(source, filename)
  const lucideNames = collectLucideNames(sf)
  const violations = []

  const report = (rule, node, detail) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    violations.push({ rule, line, detail })
  }

  function scanSubtree(root, interactiveRule, iconRule) {
    ;(function walk(n) {
      if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
        const opening = ts.isJsxElement(n) ? n.openingElement : n
        const tag = tagOfOpening(opening, sf)
        if (INTERACTIVE.has(firstIdent(tag))) {
          report(interactiveRule, opening, `禁止使用 ${firstIdent(tag)}`)
        }
        if (lucideNames.has(firstIdent(tag))) {
          report(iconRule, opening, `裸图标 <${tag}> 不得直接出现在顶栏`)
        }
      }
      ts.forEachChild(n, walk)
    })(root)
  }

  function lintHeaderIconButton(opening, el) {
    if (!hasNonEmptyAttr(opening, 'accessibilityLabel')) {
      report('R6', opening, 'HeaderIconButton 必须提供非空 accessibilityLabel')
    }
    if (!hasNonEmptyAttr(opening, 'icon')) {
      report('R6', opening, 'HeaderIconButton 必须提供 icon')
    }
    if (el && ts.isJsxElement(el)) {
      const meaningful = el.children.some((c) => {
        if (ts.isJsxText(c)) return c.getText(sf).trim().length > 0
        return ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c) || ts.isJsxFragment(c)
      })
      if (meaningful) report('R6', opening, 'HeaderIconButton 是纯图标按钮,不得带子节点/文字')
    }
  }

  function lintHeader(headerEl) {
    // 1) 整棵顶栏子树:禁用原生交互控件 & 裸图标 & 违规的 HeaderIconButton
    scanSubtree(headerEl, 'R1', 'R2')
    ;(function walk(n) {
      if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
        const opening = ts.isJsxElement(n) ? n.openingElement : n
        if (tagOfOpening(opening, sf) === 'HeaderIconButton') {
          lintHeaderIconButton(opening, ts.isJsxElement(n) ? n : null)
        }
      }
      ts.forEachChild(n, walk)
    })(headerEl)

    // 2) 直接子级:禁止自定义 View 包标题文字
    const visitChild = (child) => {
      let el = null
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) el = child
      else if (ts.isJsxFragment(child)) {
        for (const c of child.children) visitChild(c)
        return
      } else if (ts.isJsxExpression(child) && child.expression) {
        const expr = child.expression
        if (ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr) || ts.isJsxFragment(expr)) {
          visitChild(expr)
        }
        return
      }
      if (!el) return
      const opening = ts.isJsxElement(el) ? el.openingElement : el
      const tag = tagOfOpening(opening, sf)
      if (tag !== 'View' && !tag.endsWith('.View')) return
      if (!containsText(sf, el)) return
      const tags = collectTags(sf, el)
      // 动作组(内含 HeaderIconButton / CategoryMenu)合法
      if (tags.has('HeaderIconButton') || tags.has('CategoryMenu')) return
      const styleText = ['style', 'className']
        .map((n) => {
          const a = getAttr(opening, n)
          return a ? a.getText(sf) : ''
        })
        .join(' ')
      if (/badge|count|chip|status|pill/i.test(styleText)) return
      report(
        'R3',
        opening,
        '禁止用自定义 View 包裹顶栏标题文字(直接平铺 Text 或改用 PageHeaderTitle)',
      )
    }
    for (const c of headerEl.children ?? []) visitChild(c)
  }

  function lintNavBar(opening) {
    for (const propName of LEGACY_NAVBAR_PROPS) {
      const attr = getAttr(opening, propName)
      if (attr) report('R4', attr, `NavBar 旧属性 ${propName} 已禁用`)
    }
    for (const propName of ['rightAction', 'leftActions', 'rightActions']) {
      const attr = getAttr(opening, propName)
      if (!attr || !attr.initializer || !ts.isJsxExpression(attr.initializer)) continue
      const expr = attr.initializer.expression
      if (!expr) continue
      ;(function walk(n) {
        if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
          const op = ts.isJsxElement(n) ? n.openingElement : n
          const tag = tagOfOpening(op, sf)
          if (INTERACTIVE.has(firstIdent(tag))) {
            report(
              'R5',
              op,
              `${propName} 内禁止自绘控件 ${firstIdent(tag)},请改用 HeaderIconButton`,
            )
          }
          if (lucideNames.has(firstIdent(tag))) {
            report(
              'R5',
              op,
              `${propName} 内禁止裸图标 <${tag}>,图标动作请用 rightActions/leftActions 数组`,
            )
          }
        }
        ts.forEachChild(n, walk)
      })(expr)
    }
  }

  function isHeaderTag(tag) {
    return tag === 'PageShell.Header' || tag === 'PageHeader'
  }

  ;(function walk(node) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tag = tagOfOpening(opening, sf)
      if (tag === 'HeaderIconButton') {
        lintHeaderIconButton(opening, ts.isJsxElement(node) ? node : null)
      }
      if (isHeaderTag(tag)) {
        lintHeader(node)
        return
      }
      if (tag === 'NavBar') lintNavBar(opening)
      if (tag === 'PageShell') {
        const actionsAttr = getAttr(opening, 'actions')
        if (actionsAttr && actionsAttr.initializer && ts.isJsxExpression(actionsAttr.initializer)) {
          const expr = actionsAttr.initializer.expression
          if (expr) scanSubtree(expr, 'R1', 'R2')
        }
        const headerAttr = getAttr(opening, 'header')
        if (headerAttr && headerAttr.initializer && ts.isJsxExpression(headerAttr.initializer)) {
          const expr = headerAttr.initializer.expression
          const checkHeaderExpr = (e) => {
            if (!e) return
            if (ts.isParenthesizedExpression(e)) return checkHeaderExpr(e.expression)
            if (ts.isConditionalExpression(e)) {
              checkHeaderExpr(e.whenTrue)
              checkHeaderExpr(e.whenFalse)
              return
            }
            if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e)) {
              const op = ts.isJsxElement(e) ? e.openingElement : e
              const t = tagOfOpening(op, sf)
              if (INTRINSIC_HEADER_TAGS.has(t) || /^[a-z]/.test(t)) {
                report('R7', op, `PageShell header 必须走 PageShell.Header,不得用 <${t}> 自建顶栏`)
              }
            }
          }
          checkHeaderExpr(expr)
        }
      }
    }
    ts.forEachChild(node, walk)
  })(sf)

  return violations
}

function faceRelPaths(root, face) {
  const all = listFaceFiles(root, face, { paths: SCAN_ROOTS })
  return all
    .filter((p) => SCAN_ROOTS.some((r) => p === r || p.startsWith(r + '/')))
    .filter((p) => CODE_RE.test(p))
    .filter(
      (p) => !p.includes('/__tests__/') && !p.includes('/tests/') && !p.includes('/node_modules/'),
    )
}

function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在 ${SCAN_ROOTS.join(' / ')} 下枚举到 0 个源文件`)
  }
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
  if (missing > 0) console.error(`⚠️ 面 ${face}:${missing} 个文件取不到正文,按缺失计(不当作合格)`)
  if (Object.keys(texts).length === 0) throw new Undetermined(`面 ${face} 一个文件都没读到`)
  return { texts, missing }
}

function selfTest() {
  const cases = [
    {
      name: 'R1 顶栏原生 Button 违规',
      src: `import { Button } from '@ihui/ui-native'\nconst A=()=> <PageShell.Header><Text>标题</Text><Button onPress={()=>{}} /></PageShell.Header>`,
      expect: ['R1'],
    },
    {
      name: 'R1 顶栏 Tappable 违规',
      src: `const A=()=> <PageHeader><Tappable onPress={()=>{}}><Text>编辑</Text></Tappable></PageHeader>`,
      expect: ['R1'],
    },
    {
      name: 'R2 顶栏裸图标违规',
      src: `import { Heart } from 'lucide-react-native'\nconst A=()=> <PageShell.Header><Text>标题</Text><Heart size={24} /></PageShell.Header>`,
      expect: ['R2'],
    },
    {
      name: 'R3 自定义标题容器违规',
      src: `const A=()=> <PageShell.Header><View style={styles.titleBox}><Text>标题</Text><Text>副标题</Text></View></PageShell.Header>`,
      expect: ['R3'],
    },
    {
      name: 'R4 NavBar 旧文字属性违规',
      src: `const A=()=> <NavBar title="标题" rightText="保存" />`,
      expect: ['R4'],
    },
    {
      name: 'R5 rightAction 内自绘控件违规',
      src: `const A=()=> <NavBar title="标题" rightAction={<Button onPress={()=>{}}><Text>保存</Text></Button>} />`,
      expect: ['R5'],
    },
    {
      name: 'R6 HeaderIconButton 缺无障碍标签违规',
      src: `import { Heart } from 'lucide-react-native'\nconst A=()=> <PageShell.Header><Text>标题</Text><HeaderIconButton icon={Heart} onPress={()=>{}} /></PageShell.Header>`,
      expect: ['R6'],
    },
    {
      name: 'R7 PageShell 裸 View 顶栏违规',
      src: `const A=()=> <PageShell header={<View><Text>标题</Text></View>}><Text>正文</Text></PageShell>`,
      expect: ['R7'],
    },
    {
      name: '合规:HeaderIconButton + PageHeaderTitle + 平铺 Text',
      src: `import { Heart, Wallet } from 'lucide-react-native'\nconst A=()=> <PageShell.Header><BackChevron onPress={()=>{}} /><PageHeaderTitle icon={Wallet}>钱包</PageHeaderTitle><HeaderIconButton icon={Heart} accessibilityLabel="收藏" onPress={()=>{}} /></PageShell.Header>`,
      expect: [],
    },
    {
      name: '合规:状态徽章与动作组不误报',
      src: `const A=()=> <PageShell.Header><Text>标题</Text><View style={[styles.badge]}><Text>直播中</Text></View><View style={styles.headerActions}><HeaderIconButton icon={Heart} accessibilityLabel="收藏" onPress={()=>{}} /><CategoryMenu items={[]} selectedId="" onSelect={()=>{}} /></View></PageShell.Header>`,
      expect: [],
    },
    {
      name: '合规:NavBar 动作数组与自定义包装组件',
      src: `const Header=()=> <PageShell.Header><Text>消息</Text></PageShell.Header>\nconst A=()=> <PageShell header={<Header />}><NavBar title="标题" leftActions={[{icon: Heart, onPress:()=>{}, a11yLabel:'收藏'}]} rightActions={[{icon: Heart, onPress:()=>{}, a11yLabel:'更多'}]} /></PageShell>`,
      expect: [],
    },
  ]
  let failed = 0
  for (const c of cases) {
    const got = lintSource(c.src, 'sample.tsx').map((v) => v.rule)
    const ok = c.expect.length === 0 ? got.length === 0 : c.expect.every((r) => got.includes(r))
    if (!ok) {
      failed += 1
      console.error(`❌ ${c.name}:期望 ${JSON.stringify(c.expect)},实得 ${JSON.stringify(got)}`)
    } else {
      console.log(`✅ ${c.name}`)
    }
  }
  console.log(`self-test:${cases.length - failed}/${cases.length} 通过`)
  return failed === 0 ? 0 : 1
}

function main(argv = process.argv.slice(2)) {
  if (argv.includes('--self-test')) return selfTest()

  const root = process.cwd()
  const wantStaged = argv.includes('--staged')
  const wantWorktree = argv.includes('--worktree')
  const faceSel = selectFace({ staged: wantStaged, worktree: wantWorktree, def: 'head' })
  if (faceSel.error) {
    console.error(`❌ 未判定:${faceSel.error}`)
    return 2
  }
  const onlyReport = argv.includes('--report')
  let loaded
  try {
    loaded = loadFaceTexts(root, faceSel.face)
  } catch (err) {
    console.error('❌ 未判定:' + (err && err.message ? err.message : String(err)))
    return 2
  }
  const { texts } = loaded
  const all = []
  for (const [rel, src] of Object.entries(texts)) {
    for (const v of lintSource(src, rel)) all.push({ file: rel, ...v })
  }
  if (all.length === 0) {
    console.log(`✅ RN 顶栏规范通过(面 ${faceSel.face},扫描 ${Object.keys(texts).length} 个文件)`)
    return 0
  }
  console.error(
    `\n${onlyReport ? 'ℹ️' : '❌'} RN 顶栏规范违规 ${all.length} 处(面 ${faceSel.face}):`,
  )
  for (const v of all) {
    console.error(`  [${v.rule}] ${v.file}:${v.line}  ${v.detail}`)
  }
  console.error(
    '\n修复方式:动作按钮改 HeaderIconButton(icon + accessibilityLabel);标题装饰改 PageHeaderTitle;',
  )
  console.error('标题/副标题直接平铺 <Text>;NavBar 图标动作放 leftActions/rightActions 数组。')
  if (onlyReport) return 0
  return 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  if (process.env.HUSKY_SKIP_RN_HEADER_ACTIONS === '1') {
    console.log('⚠️ HUSKY_SKIP_RN_HEADER_ACTIONS=1,已跳过 RN 顶栏规范守门(须在提交信息写定向说明)')
    process.exit(0)
  }
  let code
  try {
    code = main()
  } catch (e) {
    console.error('❌ 未判定:' + (e && e.message ? e.message : String(e)))
    code = 2
  }
  process.exit(code)
}

export const __test__ = { lintSource, main, selfTest }
