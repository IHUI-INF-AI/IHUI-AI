#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:RN 端 UI 单源(差值棘轮,只拦新增)
 *
 * 立因(2026-12-10 实测现读):
 *   本端 706 个源文件里,基础控件几乎是手写的 —— @ihui/ui-native 的 Button 被 import 0 次、
 *   Sheet 0 次、Dialog 0 次、Avatar 0 次,而屏里散着 168 处裸 ActivityIndicator(61 文件)、
 *   65 处裸 <Modal>(47 文件)、341 处 activeOpacity(85 文件)、24 处裸 TextInput。
 *   根因不是"没人愿意复用",而是共享件的导出出口缺了组件本体(见 packages/app/src/components/index.ts),
 *   出口一打通,存量就该逐批迁走;但**不设闸的话,迁一批的同时会长出两批**。
 *
 * 判据(六档,每档都是"同一件事应当只有一个出口"):
 *   R1 <ActivityIndicator      → 区块级用 components/common/Loading;行内用 @ihui/ui-native 的 Loading
 *   R2 <Modal                  → 弹层走 BottomPops(端内事实标准,130 处引用)或 @ihui/ui-native 的 Sheet
 *   R3 activeOpacity=          → 按压反馈走 @ihui/ui-native 的 Tappable;卡片用共享 PressableCard
 *   R4 <TextInput              → 输入框用共享 TextField(49 处使用);行内极简用 ui-native 的 Input
 *   R5 屏内 empty* 样式块       → 空态用共享 EmptyState / 端内薄壳 Empty
 *   R6 可替代的裸 <Pressable>   → 同 R3 的唯一出口;函数 children 与手势类属合法形态,判据豁免
 *
 * 棘轮口径(§12e:与本次提交无关的红门不得 blocking):
 *   - 基线 = HEAD 面逐文件计数,落 scripts/data/rn-ui-single-source-baseline.json
 *   - 判定:当前某文件计数 > 基线该文件计数 ⇒ 红;**只拦新增,存量一律只报数**
 *   - 干净 HEAD 上必然 exit 0(基线就是从那上面算的)
 *   - 存量下降时不自动改基线(会把"别人还没提交的删除"记成新基线),只在提示里点名可下移
 *
 * 取材纪律(§0 规则 4):四面一律经 scripts/lib/face-reader.mjs —— 全量判 HEAD blob、
 * --staged 判索引 blob、--worktree 仅人工逃生舱;取不到一律 exit 2 显式未判定,不冒绿。
 * (2026-12-10 首版曾自己 git archive|tar 导 HEAD 面,既违取材纪律,又因把二进制当 utf8
 *  读坏了 tar 头、生成出"全 0 基线";现改为 catBatch 批量取 blob,同面同词法。)
 *
 * 用法:
 *   node scripts/check-rn-ui-single-source.mjs                  只报数(工作区,不判红)
 *   node scripts/check-rn-ui-single-source.mjs --staged          判索引面(提交链用)
 *   node scripts/check-rn-ui-single-source.mjs --worktree        判工作区(人工,含他人改动)
 *   node scripts/check-rn-ui-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-rn-ui-single-source.mjs --self-test       跑内置判据用例
 *   node scripts/check-rn-ui-single-source.mjs --report          只报数,不判红
 *
 * 退出码:0 通过(或只报数) / 1 有新增 / 2 未判定(取不到输入,绝不冒绿)
 * 应急:HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1(判据确有误报时用,须在提交信息里写定向说明)
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  Undetermined,
  catBatch,
  gitRaw,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'

const BASELINE_PATH = 'scripts/data/rn-ui-single-source-baseline.json'
const SCAN_ROOT = 'apps/mobile-rn/src'
const SCAN_PREFIX = SCAN_ROOT + '/'
const CODE_RE = /\.(ts|tsx)$/

/** 四档判据:同一件事的"唯一出口"写死在 fix 里,不让后来人再猜 */
const RULES = [
  {
    id: 'R1',
    label: '裸 ActivityIndicator',
    re: /<ActivityIndicator\b/g,
    fix: '区块级加载用 components/common/Loading;行内小转圈用 @ihui/ui-native 的 Loading',
  },
  {
    id: 'R2',
    label: '裸 <Modal>',
    re: /<Modal\b/g,
    // 2026-12-10 修正:原文案写「一律用 BottomPops」是条跑不通的出路 —— 端内 48 个文件
    // 66 处 Modal 里,多数是居中确认、全屏覆盖(图片预览)、定制版式这三种语义,塞进
    // BottomPops 的 chrome(标题栏/关闭钮/内容 padding)会叠版式。按形态给三条真出口。
    fix: '底部弹层用 components/BottomPops;确认/提示这类同签名场景用 appAlert(已走同一基座);居中或全屏覆盖档确需自绘时,在提交信息里写明形态与理由',
  },
  {
    id: 'R3',
    label: 'activeOpacity 手写按压反馈',
    re: /activeOpacity=/g,
    fix: '按压反馈用 @ihui/ui-native 的 Tappable;可点卡片用共享 PressableCard',
  },
  {
    id: 'R4',
    label: '裸 <TextInput>',
    // 2026-12-10 定档:本机关"空态文案"这一维实测判不了 —— 端内空态文案多数已进 i18n 词表
    // (`'favorite.empty': '暂无收藏'`),`>暂无` 形态全仓 0 命中,留着就是一条永不触发的死规则。
    // 换成同族里能真判的一条:输入框已有共享 TextField(49 处使用),裸 TextInput 就是第二条出口。
    // 2026-12-11 收紧:① `<TextInput>` 在泛型位是**类型引用**(`useRef<TextInput>(null)`),不是第二个出口,
    // 按前一个非空白字符是否为标识符判定并排除;② 确有合法却不可换的形态(隐藏键盘接收器/聊天多行输入/
    // 容器级描边由 useWrapFocus 承担/className(nativewind)型),用行内 `input-exempt: <原因>` 逐条豁免 ——
    // 豁免必须带原因,与 83/323/342 的行内豁免同一纪律。
    re: /<TextInput\b/g,
    count: countBareTextInput,
    fix: '输入框用共享 TextField(带清除/密码/聚焦态);行内极简输入用 @ihui/ui-native 的 Input',
  },
  {
    id: 'R5',
    label: '屏内自建空态样式块',
    // 2026-12-10 定档:空态是"同一语义必须长同一样"的典型格。此前全端 18 个文件各自
    // StyleSheet 里定义 empty/emptyText 再手拼 <View><Text>,与 shared EmptyState
    // (及端内薄壳 components/common/Empty)并存 ⇒ 同一句"没数据"在多个屏长多个样。
    // 只认「样式表里定义 empty 族键」这一形态:调用方传外部 style 不算,文案来源不限。
    re: /^\s{2}empty[A-Za-z]*:\s*\{/gm,
    fix: '空态用共享 EmptyState(整屏)或 components/common/Empty(列表内 dense);不要在屏内自建 empty 样式块',
  },
  {
    id: 'R6',
    label: '可替代却手写的裸 <Pressable>',
    // 2026-12-10 定档:按压反馈的唯一出口是 @ihui/ui-native 的 Tappable
    // (PRESSED_OPACITY=0.6,颜色/形状都由外层 style 决定)。存量 154 处里有一批是
    // **不能**换的,判据必须把它们排除,否则会逼人为了过门去改合法形态:
    //   ① 函数 children —— {({ pressed }) => ...} 靠 pressed 值自绘内层样式;
    //      Tappable 内部把 children 透传给 Pressable 并叠加自身 0.6 不透明度 ⇒ 双档淡出。
    //   ② 手势类 —— onResponder*/onPointer*/android_ripple/onLongPress,按压语义不同。
    //   ③ style 取函数 / 引用了 pressed 的写法,同上。
    // 剩下的"纯点击"才是该收编的;本判据只拦新增,存量按棘轮报数。
    re: /<(Pressable|TouchableOpacity)\b/g,
    count: countBarePressable,
    fix: '按压反馈用 @ihui/ui-native 的 Tappable;函数 children / 手势类 / 自定义 pressed 样式属合法形态,保持原样',
  },
]

/**
 * R4 专用计数:只数「真正渲染出来的」裸 <TextInput>,两类不算:
 *  ① 泛型/类型引用 —— `useRef<TextInput>(null)`、`ComponentProps<typeof TextInput>` 这类
 *     是类型位置,不是第二个输入框出口(正则字面量分不清 JSX 与泛型,只能看前一字符;
 *     JSX 前一个非空白字符必是 `{`/`(`/`>`/`=`/`,`/`?`/`:` 之一,泛型前必是标识符);
 *  ② 行内豁免 `input-exempt: <原因>` —— 合法却不可换的形态(隐藏键盘接收器、聊天多行输入、
 *     容器级描边由 useWrapFocus 承担、className(nativewind)型)。豁免必须带原因。
 */
function countBareTextInput(text) {
  const src = stripComments(text)
  const lines = src.split('\n')
  // 行号 -> 文本,用于读豁免标记(标签与标记同行或在上一行)
  const lineStarts = []
  let acc = 0
  for (const l of lines) {
    lineStarts.push(acc)
    acc += l.length + 1
  }
  const lineOf = (idx) => {
    let lo = 0
    let hi = lineStarts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (lineStarts[mid] <= idx) lo = mid
      else hi = mid - 1
    }
    return lo
  }
  let n = 0
  const re = /<TextInput\b/g
  let m
  while ((m = re.exec(src))) {
    let j = m.index - 1
    while (j >= 0 && /\s/.test(src[j])) j--
    const prev = j >= 0 ? src[j] : ''
    if (/[\w$]/.test(prev) || prev === ':' || prev === '<') continue
    const li = lineOf(m.index)
    const here = lines[li] || ''
    // ③ 块注释里的示例(`* <TextInput ...`):stripComments 只认 //,块注释行由行首 `*`/`/*` 判定
    if (/^\s*(\*|\/\*)/.test(here)) continue
    // ④ 单行 JSX 注释 `{/* ... */}` 里的示例同理
    if (/^\s*\{\/\*/.test(here)) continue
    // ⑤ 行内豁免向上看 8 行:标签常被包在 `{cond ? ( … ) : null}` 里,标记只能写在
    //    条件之前(写进括号里就是两条相邻表达式,非法 JSX),所以不能只认紧邻上一行
    let exempt = false
    for (let k = li; k >= Math.max(0, li - 8); k--) {
      if (/input-exempt:/.test(lines[k])) {
        exempt = true
        break
      }
    }
    if (exempt) continue
    n += 1
  }
  return n
}

/**
 * R6 专用计数:只数「纯点击、能被 Tappable 零风险替代」的 <Pressable> / <TouchableOpacity>,
 * 豁免函数 children、手势类、引用 pressed 的写法(见 R6 注释里的三条)。
 * TouchableOpacity 是同一件事的第三条手写通道(自带 activeOpacity 默认 0.2),同样该收编。
 */
function countBarePressable(text) {
  const src = stripComments(text)
  let n = 0
  const re = /<(Pressable|TouchableOpacity)\b/g
  let m
  while ((m = re.exec(src))) {
    const tag = m[1]
    // 跨行找标签结束的 '>'(按 {} 与引号深度;属性里的 => 不能当结束)
    let i = m.index + m[0].length
    let depth = 0
    let quote = null
    while (i < src.length) {
      const c = src[i]
      if (quote) {
        if (c === quote && src[i - 1] !== '\\') quote = null
      } else if (c === '"' || c === "'" || c === '`') quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) break
      i++
    }
    const attrs = src.slice(m.index, i)
    const selfClosing = src[i - 1] === '/'
    // 豁免①:手势/自定义按压/引用 pressed
    if (/onLongPress|onResponder|onPointer|android_ripple|\bpressed\b/.test(attrs)) continue
    if (selfClosing) {
      n += 1
      re.lastIndex = i + 1
      continue
    }
    // 豁免②:函数 children(TouchableOpacity 不吃函数 children,无需豁免)
    const tail = src.slice(i + 1, i + 64)
    if (tag === 'Pressable' && /^\s*\{\s*\(\s*\{/.test(tail)) continue
    n += 1
    re.lastIndex = i + 1
  }
  return n
}

/** 行级剥注释:注释里写示例不该被算成违规;不追求完备词法,只认行首与行内空白后的 // */
function stripComments(text) {
  return text
    .split('\n')
    .map((line) => {
      const noLead = line.replace(/^\s*\/\/.*$/, '')
      return noLead.replace(/\s\/\/\s.*$/, '')
    })
    .join('\n')
}

/** 单文件按规则计数 */
function countInText(text, rule) {
  const clean = stripComments(text)
  if (typeof rule.count === 'function') return rule.count(clean)
  const m = clean.match(rule.re)
  return m ? m.length : 0
}

/** 把 { relativePath -> text } 转成 { ruleId -> { path -> count } } 与总量 */
function tally(texts) {
  const files = {}
  const totals = {}
  for (const r of RULES) {
    files[r.id] = {}
    totals[r.id] = 0
  }
  for (const [rel, text] of Object.entries(texts)) {
    for (const r of RULES) {
      const n = countInText(text, r)
      if (n > 0) {
        files[r.id][rel] = n
        totals[r.id] += n
      }
    }
  }
  return { files, totals }
}

function repoRoot() {
  return String(gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 })).trim()
}

/** 该面待扫的相对路径(相对 SCAN_ROOT),排除测试与 node_modules */
function faceRelPaths(root, face) {
  const all = listFaceFiles(root, face, { paths: [SCAN_ROOT] })
  return all
    .filter((p) => p.startsWith(SCAN_PREFIX) && CODE_RE.test(p))
    .filter(
      (p) => !p.includes('/__tests__/') && !p.includes('/tests/') && !p.includes('/node_modules/'),
    )
    .map((p) => p.slice(SCAN_PREFIX.length))
}

/**
 * 读某一面的正文。四面同词法,差别只在"从哪儿取字节":
 *   head ⇒ catBatch('HEAD:<path>') / staged ⇒ catBatch(':<path>') / worktree ⇒ readWorktreeFile
 * 取不到的路径按 null 丢弃并计数;整面为 0 ⇒ Undetermined(调用方 exit 2)。
 */
function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在 ${SCAN_ROOT} 下枚举到 0 个源文件`)
  }
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, SCAN_PREFIX + rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) =>
      face === 'head' ? `HEAD:${SCAN_PREFIX}${rel}` : `:${SCAN_PREFIX}${rel}`,
    )
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (missing > 0) {
    console.error(`⚠️  面 ${face}:${missing} 个文件取不到正文,按缺省不计入(不当作 0 违规)`)
  }
  if (Object.keys(texts).length === 0) {
    throw new Undetermined(`面 ${face} 一个文件都没读到`)
  }
  return texts
}

function readBaseline(root) {
  const p = join(root, BASELINE_PATH)
  if (!existsSync(p)) return null
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch {
    return null
  }
}

function buildBaselineFromHead(root) {
  const texts = loadFaceTexts(root, 'head')
  const t = tally(texts)
  return {
    schema: 1,
    note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-rn-ui-single-source.mjs --update-baseline',
    generatedAt: new Date().toISOString(),
    fileCount: Object.keys(texts).length,
    rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
    totals: t.totals,
    files: t.files,
  }
}

/** 判定:返回新增清单(空数组 = 通过) */
function judge(current, baseline) {
  const added = []
  for (const r of RULES) {
    const baseFiles = baseline.files?.[r.id] ?? {}
    const curFiles = current.files[r.id] ?? {}
    for (const [file, n] of Object.entries(curFiles)) {
      const before = baseFiles[file] ?? 0
      if (n > before) added.push({ rule: r, file, before, now: n })
    }
  }
  return added
}

function selfTest() {
  const cases = [
    { text: '<ActivityIndicator size="small" />', id: 'R1', want: 1 },
    { text: '// 用 ActivityIndicator 也行\n<View />', id: 'R1', want: 0 },
    { text: '<Modal visible>', id: 'R2', want: 1 },
    { text: '// <Modal 不该出现在注释里\n', id: 'R2', want: 0 },
    { text: '<Pressable activeOpacity={0.7} />', id: 'R3', want: 1 },
    { text: '<TextInput value={v} />', id: 'R4', want: 1 },
    { text: "<TextField value={v} label={t('x')} />", id: 'R4', want: 0 },
    // R4 三类收紧(2026-12-11):泛型位是类型引用,不是第二个输入框出口
    { text: 'const ref = useRef<TextInput>(null)', id: 'R4', want: 0 },
    { text: 'type P = ComponentPropsWithoutRef<typeof TextInput>', id: 'R4', want: 0 },
    // 块注释里的示例不该算(行首 `*` 是 JSDoc 正文)
    { text: ' *   <TextInput onChangeText={on} />\nfunction f() {}', id: 'R4', want: 0 },
    // 行内豁免必须带原因才放过;没标记的真标签照拦
    {
      text: '{/* input-exempt: 隐藏键盘接收器 */}\n<TextInput ref={r} style={s} />',
      id: 'R4',
      want: 0,
    },
    { text: '<TextInput ref={r} style={s} />', id: 'R4', want: 1 },
    { text: 'style={{ opacity: 0.7 }} // activeOpacity 只是注释', id: 'R3', want: 0 },
    // R6 三例:纯点击该拦 / 函数 children 豁免 / 手势类豁免
    {
      text: '<Pressable onPress={go} style={styles.btn}>\n  <Text>去</Text>\n</Pressable>',
      id: 'R6',
      want: 1,
    },
    {
      text: '<Pressable onPress={go}>\n  {({ pressed }) => <View style={pressed ? a : b} />}\n</Pressable>',
      id: 'R6',
      want: 0,
    },
    {
      text: '<Pressable onLongPress={del} onPress={go}><Text>x</Text></Pressable>',
      id: 'R6',
      want: 0,
    },
  ]
  let bad = 0
  for (const c of cases) {
    const rule = RULES.find((r) => r.id === c.id)
    const got = countInText(c.text, rule)
    if (got !== c.want) {
      bad += 1
      console.error(`✗ 自测失败 ${c.id} 期望 ${c.want} 实得 ${got} :: ${JSON.stringify(c.text)}`)
    }
  }
  // 棘轮本身的两例:同量放行 / 增量拦下
  const base = { files: { R1: { 'a.tsx': 2 } }, totals: { R1: 2 } }
  const same = { files: { R1: { 'a.tsx': 2 } }, totals: { R1: 2 } }
  const more = { files: { R1: { 'a.tsx': 3 } }, totals: { R1: 3 } }
  if (judge(same, base).length !== 0) {
    bad += 1
    console.error('✗ 自测失败:同量必须放行')
  }
  if (judge(more, base).length !== 1) {
    bad += 1
    console.error('✗ 自测失败:增量必须拦下')
  }
  // 汇总层单测(2026-12-10 加:曾把 RegExp 当 rule 传进 countInText,match(undefined)
  // 把每个文件都算成 1 次,基线四档总量等于文件数 —— 自测只测了单函数,没测汇总,漏掉了)
  const summed = tally({
    'a.tsx': '<ActivityIndicator />\n<ActivityIndicator />',
    'b.tsx': '<View />',
  })
  if (summed.totals.R1 !== 2 || Object.keys(summed.files.R1).length !== 1) {
    bad += 1
    console.error(`✗ 自测失败:汇总层计数错 ${JSON.stringify(summed.totals)}`)
  }
  if (bad === 0) console.log(`✅ 自测通过(${cases.length + 3} 例)`)
  return bad === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  if (process.env.HUSKY_SKIP_RN_UI_SINGLE_SOURCE === '1') {
    console.log('（跳过 RN UI 单源守门:HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1,须在提交信息写定向说明）')
    return 0
  }

  let root
  try {
    root = repoRoot()
  } catch {
    console.error('❌ 未判定:取不到仓库根(git 不可用)')
    return 2
  }

  if (argv.includes('--update-baseline')) {
    let baseline
    try {
      baseline = buildBaselineFromHead(root)
    } catch (err) {
      console.error(
        '❌ 未判定:无法从 HEAD 读取扫描面 → ' + (err && err.message ? err.message : String(err)),
      )
      return 2
    }
    // 基线合理性守卫:导出/取字节一旦失败会得到"0 计数"的空基线,而空基线等于把
    // 全仓存量当新增。取不到输入宁可 exit 2(未判定),绝不写空基线冒绿。
    const fileCount = baseline.fileCount ?? 0
    const suspicious = fileCount < 100 || RULES.every((r) => (baseline.totals[r.id] ?? 0) === 0)
    if (suspicious) {
      console.error(
        `❌ 未判定:HEAD 面只扫到 ${fileCount} 个文件、各档合计 ${JSON.stringify(baseline.totals)} —— ` +
          '这不像真实仓库(正常应有数百文件),拒绝写入空基线。',
      )
      return 2
    }
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(baseline, null, 2) + '\n')
    const summary = RULES.map((r) => `${r.id} ${baseline.totals[r.id]}`).join(' / ')
    console.log(`✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:${summary}`)
    return 0
  }

  const baseline = readBaseline(root)
  if (!baseline) {
    console.error(`❌ 未判定:缺基线 ${BASELINE_PATH}(先跑 --update-baseline)`)
    return 2
  }

  const wantStaged = argv.includes('--staged')
  const faceSel = selectFace({ staged: wantStaged, worktree: !wantStaged, def: 'worktree' })
  if (faceSel.error) {
    console.error(`❌ 未判定:${faceSel.error}`)
    return 2
  }
  // 无参数 = 只报数;要判红必须显式 --staged / --worktree
  const judged = argv.includes('--staged') || argv.includes('--worktree')
  const onlyReport = argv.includes('--report')

  let current
  try {
    current = tally(loadFaceTexts(root, faceSel.face))
  } catch (err) {
    console.error('❌ 未判定:' + (err && err.message ? err.message : String(err)))
    return 2
  }

  const added = judge(current, baseline)
  const totalsLine = RULES.map(
    (r) => `${r.id} ${current.totals[r.id]}(基线 ${baseline.totals?.[r.id] ?? 0})`,
  ).join(' / ')
  console.log(`RN 端 UI 单源现状:${totalsLine}`)

  if (added.length === 0) {
    console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
    return 0
  }

  const headline = judged
    ? '❌ 本次改动新增了「同一件事的第二条出口」:'
    : 'ℹ️ 现状与基线之差(仅报数,不判红):'
  console.error('\n' + headline)
  for (const a of added) {
    console.error(`  [${a.rule.id}] ${a.file}  ${a.before} → ${a.now}  (${a.rule.label})`)
    console.error(`       改成:${a.rule.fix}`)
  }
  console.error(
    '\n如果这是把存量从 A 文件挪到 B 文件,请在提交信息里写清迁移意图并对齐基线:\n' +
      '  node scripts/check-rn-ui-single-source.mjs --update-baseline',
  )
  if (!judged || onlyReport) {
    console.log('\n（以上仅为报数:没加 --staged / --worktree,或显式 --report —— 不判红,不阻塞提交)')
    return 0
  }
  return 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  // main 是同步的(取材层那几条也是同步出口):直接取返回码,不套 then
  let code
  try {
    code = main()
  } catch (e) {
    console.error('❌ 未判定:' + (e && e.message ? e.message : String(e)))
    code = 2
  }
  process.exit(code)
}
export const __test__ = { main, tally, judge }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
