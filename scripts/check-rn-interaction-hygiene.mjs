#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 273:RN 触屏交互卫生对账(blocking;H1 命中尺寸 / H3 键盘点击穿透 / H4 内容文字缩放 = 绝对零容忍,H2 按压反馈 = 差值棘轮)
 *
 * 为什么必须有门(2026-10-31 实测):
 *  - H1 命中尺寸:`packages/design-tokens/src/geometry.js` 早有 `tapBox: 36` 这一档,端内十几个文件
 *    在用它 —— **有档、有消费方、零判据**。新写一枚 24×24 的图标钮不会编译报错、不会红任何门,
 *    只有用户点不中才发现。立门当轮已把现读存量 **22 处清零**(故 H1 才敢用绝对零容忍)。
 *  - H2 按压反馈:触屏没有 hover,"按下去什么都不变"就等于告诉用户"我没点上"。现读 HEAD 面
 *    = **342 处**(337 枚 `Pressable` 没有默认按压态 + 显式关掉默认变暗且**不是遮罩**的那几枚 +
 *    2 枚 `TouchableWithoutFeedback`);此前**无人看守**。
 *
 * 判据刻意保守(误报的代价是逼人跳门,连带废掉全部守门 §12e,所以宁窄勿宽):
 *  H1 只判**宽高都是显式数字**且「较小者 + 2×hitSlop」< 档位 的可点元素。hitSlop 按补足量算,
 *      不是"写了就免":`hitSlop={0}` 照判(那是消红写法),对象形态取四边最小值(保守),
 *      字面值取不到(变量/跨文件)⇒ 落盲区不判。
 *      `style` 解析覆盖三种本仓实际写法:内联对象、`styles.KEY`(同文件 StyleSheet.create 表)、
 *      `[styles.a, styles.b]` 数组(RN 的后者覆盖前者 ⇒ 按最后一个声明该键的对象取值)。
 *      盲区(不判,也不记通过):padding/flex/绝对定位撑出来的尺寸、跨文件样式、三元/函数形态
 *      (`style={fn}`)、`width:'100%'` 这类非数字值 —— 这些要量真机几何,静态判不了,写在这里
 *      而不是假装看过。
 *      嵌套对象整体跳过:`shadowOffset: { width: 0, height: 0 }` 不是命中尺寸,判它即凭空造违规。
 *  H2 按**原语各自的默认态**判,不数"有没有写 onPressIn":
 *      `TouchableOpacity` 默认 `activeOpacity=0.2` ⇒ 按下即变暗,本来就有反馈(只有显式
 *      `activeOpacity={1}` 才算关掉);`TouchableHighlight` 按下铺 underlay ⇒ 结构上有;
 *      `TouchableWithoutFeedback` 类名自述没有 ⇒ 判;`Pressable` 无默认态 ⇒ 必须有四形态之一
 *      (onPressIn/onPressOut、children 函数形态 `{({ pressed })`、className `active:`、
 *      props 区出现 `pressed` 的函数形态 style)。
 *      **遮罩不算缺反馈**:半透黑底(bg-black/α、rgba(0,0,0,α<1)、带 alpha 的 8 位 hex、
 *      tk.overlay.* 档)按下去的动作就是关层,再让它变暗等于全屏闪一下 —— 证据必须写在
 *      该元素自己的 props 或同文件样式键里,不透明黑底不算遮罩(否则遮罩就成了消红通道)。
 *      上一版把 957 枚 TouchableOpacity 一并算成"无反馈"—— 那是拿误报逼人补冗余代码。
 *      2026-10-31 实测再补两档同类误报(各带反向自检例,防止它们变成消红通道):
 *       - **满屏可点面** `style={StyleSheet.absoluteFill}` 且自闭合:这一层自己没有任何视觉
 *         (absoluteFill 只有 position 与四边归零),按下叠透明度一个像素都变化不出来 —— 对它提
 *         "要有反馈"是量不到东西。带 children 的、数组里追加了实底的照判。
 *       - **吞点击容器** `onPress={(e) => e.stopPropagation()}` / 空实现 `onPress={() => undefined}`:
 *         它存在的全部意义是"别把这一下冒泡给外层遮罩",按下去本来就不该有事发生。
 *         真实动作(`onPress={() => open(id)}`)照判。
 *       两档的放过数量必须出现在结论行里(静默放过 = 没量到,§0.3 同型)。
 *      2026-11-01 再补同族三格(HEAD 面现读残留 3 处全是遮罩,反证已量:整屏写法在本仓
 *      射程内只有遮罩用途;`activeOpacity={1}` 写法 12 枚里 7 枚坐真按钮上,所以**没有**
 *      按"关了默认反馈"整档放过 —— 那条路是消红通道,不走):
 *       - **遮罩表引用改名失配**(UserInfoCard:282 实证):`scrimByStyle` 原只认字面
 *         `styles.` 前缀,样式对象改名 `newStyles.` 后表键查不到。表键与 const 名无关,
 *         改为认"以 styles/style 结尾的引用名 + 表内确有该键"(G-211 同型更正)。
 *       - **证据在唯一子元素上的 TouchableWithoutFeedback**(ProfileScreen:1924 实证):
 *         TWF 按 RN 契约不接 style —— "证据写在自己的 props 区"对它字面上永远不可能;
 *         整层可见部分百分百是那枚子 View。四条同时成立才收:恰一枚子元素/实底过
 *         既有遮罩三出口/整屏铺满声明/tag 逐字 TWF。真按钮挂不上 TWF 的实底还过不了黑底尺。
 *       - **满屏透明承接层**(tooltip:111、dialog/sheet 同型):`flex-1` 且自己无任何底/框/影,
 *         根子元素 pointerEvents="none" 或自吞触摸 ⇒ 这层没有任何像素可暗,按下去=关层。
 *
 * 档位取 36 不取 44:本仓既定档就是 `tapBox: 36`(geometry.js 注明对齐 web 顶栏 `w-9`,
 * 两端已各自对齐到它)。另立一个 44 就是造第二份真相,比漏判更糟。要改档值须先改那张表。
 * 档位从**被审面**的 geometry.js 现读(与 §0.4 同基准);解析不出 ⇒ 未判定 exit 2,不猜 36。
 *
 * 口径:全量档 = 审计报告(H2 存量只报数;H1 存量 2026-10-31 已由 22 → 0,`--strict` 才问责);
 *       --staged = **H1/H3/H4 绝对零容忍**(三者的可见存量都已归零才升的档,§0.2)+ **H2 差值棘轮**
 *                  (逐文件比 索引 blob vs HEAD blob,只在"本次把违规加回来"时红,§0.5)。
 *                  H3 只判"闭标签配得平"的区间 ⇒ 配不平的候选根本不进这一维(盲区不判红,§12e)。
 *       取不到内容一律未判定 exit 2,不回落另一个面、不记绿(§0.3/§0.4)。
 *
 * 判序为什么是纯函数 `stagedVerdict`(2026-10-31 实测教训):那一轮里 `if (r.h2.length > base.h2.length)`
 * 被一次改稿吃成语句 `NaN`(ASI 合法 ⇒ 不报语法错),H2 于是**无条件报项** —— 任何改动带 H2 存量
 * 文件的提交都会红,而当时 41 组自检全绿没抓到(判序住在主流程里,自检走不到)。所以判序抽成
 * 纯函数、由自检逐维钉方向(持平/减少必须放行,变多才拦),镜像测试再钉"主流程必须委托它"。
 *
 * 用法:node scripts/check-rn-interaction-hygiene.mjs [--staged|--worktree|--strict|--self-test|--quiet]
 *       --strict 才问责存量(治理专用,默认不拦,免得成为恒红门)
 * 紧急跳过:HUSKY_SKIP_RN_INTERACTION_HYGIENE=1 git commit ...(须留痕,§0.10)
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { listScopedSourceFiles } from './lib/scan-utils.mjs'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  FACE_LABEL,
  catBatch,
  gitRaw,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'
import { maskComments } from './lib/code-mask.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_RELS = ['apps/mobile-rn/src', 'packages/app/src', 'packages/ui-native/src']
const GEO_REL = 'packages/design-tokens/src/geometry.js'
const TIER_KEY = 'tapBox'
const SKIP_ENV = 'HUSKY_SKIP_RN_INTERACTION_HYGIENE'
/**
 * 按压反馈不透明度唯一档位(H5)。三处同源,改档只许动这里再同步另两处:
 *  - 本门判据读数;
 *  - `packages/ui-native/src/tappable.tsx` 的 `PRESSED_OPACITY`(style 腿);
 *  - `button.tsx` / `switch.tsx` className 腿的 `active:opacity-60`(字符串,靠对账)。
 * 0.5 以下深色底上像"消失",0.8 以上看不出来;历史散落 0.7/0.75/0.78/0.8/0.85/0.86/
 * 0.88/0.9/0.92/0.55/0.65/0.5 等档已在 2026-12-10 整批收口到本档。
 */
const PRESSED_OPACITY = 0.6
/** 命中区判定要求两维都显式;缺一维就落盲区,不猜 */
const REQUIRE_BOTH_DIMS = true

const argv = process.argv.slice(2)
const quiet = argv.includes('--quiet')
const strict = argv.includes('--strict')
const selfTest = argv.includes('--self-test')
const { face, error: faceErr } = selectFace({
  staged: argv.includes('--staged'),
  worktree: argv.includes('--worktree'),
})

const CLICKABLE_RE =
  /<(TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|Pressable|Tappable)\b/g

/**
 * 从 `src[i]`(应为 `{`)起做括号配平,返回闭括号下标;配不平返回 -1。
 * 字符串/模板字面量内的括号不算。
 */
function matchBrace(src, i) {
  if (src[i] !== '{') return -1
  let depth = 0
  let str = null
  for (let p = i; p < src.length; p++) {
    const ch = src[p]
    if (str) {
      if (ch === '\\') {
        p++
        continue
      }
      if (ch === str) str = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      str = ch
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return p
    }
  }
  return -1
}

/**
 * 取可点元素**自己的 props 区**(从 `<` 到闭合 `>`)与其结束下标。
 * `>` 落在 `{}`/字符串里(箭头函数、比较运算)不算闭合 —— 否则 props 会被拦腰截断,
 * 后半段的 hitSlop/onPressIn 就读不到,判据会凭空造违规。
 */
function tagRegion(text, start) {
  let p = start + 1
  while (p < text.length && /[\w.$]/.test(text[p])) p++
  let depth = 0
  let str = null
  for (; p < text.length; p++) {
    const ch = text[p]
    if (str) {
      if (ch === '\\') {
        p++
        continue
      }
      if (ch === str) str = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      str = ch
      continue
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++
    else if (ch === '}' || ch === ')' || ch === ']') depth--
    else if (depth === 0 && ch === '>') return { props: text.slice(start, p), end: p + 1 }
    else if (depth === 0 && ch === '/' && text[p + 1] === '>')
      return { props: text.slice(start, p), end: p + 2 }
  }
  return { props: text.slice(start, start + 3000), end: start + 3000 }
}

/** 一个对象体里的顶层 `backgroundColor` 字符串字面量(遮罩证据要在自己的样式里,不越过标签去看别人)。 */
function topColors(body) {
  const out = []
  let depth = 0
  let str = null
  let line = ''
  for (let i = 0; i <= body.length; i++) {
    const ch = i < body.length ? body[i] : ','
    if (str) {
      line += ch
      if (ch === '\\') {
        const nx = body[i + 1]
        if (nx !== undefined) {
          line += nx
          i++
        }
        continue
      }
      if (ch === str) str = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      str = ch
      line += ch
      continue
    }
    if (ch === '{' || ch === '(' || ch === '[') {
      depth++
      continue
    }
    if (ch === '}' || ch === ')' || ch === ']') {
      if (depth > 0) depth--
      continue
    }
    if (depth > 0) continue
    if (ch === ',') {
      // 收两种形态：带引号的字面量，以及 rnCssLight.black20 / tk.overlay.modal 这样的裸标识符链
      const m = /^\s*backgroundColor\s*:\s*(["'`][^"'`]*["'`]|[A-Za-z_$][\w$]*(?:\.[\w$]+)*)\s*$/.exec(line)
      if (m) out.push(m[1].replace(/^["'`]|["'`]$/g, ''))
      line = ''
      continue
    }
    line += ch
  }
  return out
}

/** 一个对象体(已剥掉最外层花括号)的**顶层** width/height 数字。
 * 嵌套 `{}`/`[]`/`()内` 整体跳过:RN 的 `shadowOffset: { width: 0, height: 0 }` 是投影偏移,
 * 不是命中尺寸;把它当尺寸就会给每张带阴影的卡片凭空造一枚违规。
 */
function topDims(body) {
  const w = []
  const h = []
  let depth = 0
  let str = null
  let line = ''
  for (let i = 0; i <= body.length; i++) {
    const ch = i < body.length ? body[i] : ','
    if (str) {
      line += ch
      if (ch === '\\') {
        const nx = body[i + 1]
        if (nx !== undefined) {
          line += nx
          i++
        }
        continue
      }
      if (ch === str) str = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      str = ch
      line += ch
      continue
    }
    if (ch === '{' || ch === '(' || ch === '[') {
      depth++
      continue
    }
    if (ch === '}' || ch === ')' || ch === ']') {
      if (depth > 0) depth--
      continue
    }
    if (depth > 0) continue
    if (ch === ',') {
      const m = /^\s*([A-Za-z_$][\w$-]*)\s*:\s*(-?\d+(?:\.\d+)?)(?![\w.%])\s*$/.exec(line)
      if (m) {
        const k = m[1].replace(/-([a-z])/gi, (_, c) => c.toUpperCase())
        if (k === 'width' || k === 'height') (k === 'width' ? w : h).push(Number(m[2]))
      }
      line = ''
      continue
    }
    line += ch
  }
  return { w, h }
}

/** `const styles = StyleSheet.create({ … })` → Map<键, {w,h}>(只认同文件这一张表)。 */
function styleTable(code) {
  const map = new Map()
  for (const cm of code.matchAll(/StyleSheet\s*\.\s*create\s*\(\s*\{/g)) {
    const open = cm.index + cm[0].length - 1
    const close = matchBrace(code, open)
    if (close < 0) continue
    let i = open + 1
    let pend = ''
    while (i < close) {
      const ch = code[i]
      if (ch === '{') {
        const km = /([A-Za-z_$][\w$]*)\s*:\s*$/.exec(pend)
        const entryClose = matchBrace(code, i)
        if (entryClose < 0) break
        if (km) {
          const entryBody = code.slice(i + 1, entryClose)
          const dims = topDims(entryBody)
          const bg = topColors(entryBody)
          const line = code.slice(0, i).split('\n').length
          const prev = map.get(km[1])
          map.set(
            km[1],
            prev
              ? {
                  w: [...prev.w, ...dims.w],
                  h: [...prev.h, ...dims.h],
                  bg: [...prev.bg, ...bg],
                  raw: prev.raw + ',' + entryBody,
                  line: prev.line,
                }
              : { w: dims.w, h: dims.h, bg, raw: entryBody, line },
          )
        }
        i = entryClose + 1
        pend = ''
        continue
      }
      pend += ch
      i++
    }
  }
  return map
}

/** 剥掉 `{{…}}` 的双层花括号,拿到真正写属性的那一层。 */
function unwrapObject(inner) {
  let cur = inner.trim()
  for (let guard = 0; guard < 3 && cur.startsWith('{'); guard++) {
    const close = matchBrace(cur, 0)
    if (close < 0) break
    cur = cur.slice(1, close === cur.length - 1 ? cur.length - 1 : close).trim()
  }
  return cur
}

/**
 * `hitSlop` 的补量:数字形态 `hitSlop={4}` 四边各 4;对象形态取四边最小值(保守)。
 * 写了 hitSlop 但取不到字面值(变量/跨文件)⇒ `unknown`,落盲区不判(宁窄勿宽)。
 * 没写 ⇒ 0。**必须量到数值**才算补过:`hitSlop={0}` 是消红写法,不是命中区。
 */
function slopOf(props) {
  if (!/\bhitSlop\s*=/.test(props)) return { slop: 0, unknown: false }
  const num = /\bhitSlop\s*=\s*\{\s*(-?\d+(?:\.\d+)?)\s*\}/.exec(props)
  if (num) return { slop: Math.max(0, Number(num[1])), unknown: false }
  const obj = /\bhitSlop\s*=\s*\{\s*\{([^}]*)\}/.exec(props)
  if (obj) {
    const vals = [...obj[1].matchAll(/\b(?:top|bottom|left|right)\s*:\s*(\d+(?:\.\d+)?)/g)].map(
      (v) => Number(v[1]),
    )
    if (vals.length === 4) return { slop: Math.min(...vals), unknown: false }
    return { slop: 0, unknown: true }
  }
  return { slop: 0, unknown: true }
}

/**
 * 解析一个可点元素的 `style` 表达式 → { hit, w, h, slop, slopUnknown, ambiguous }。
 * `hit=false` 表示"判不了"(落盲区,不记通过也不判违规)。
 */
function resolveStyle(props, table) {
  const { slop, unknown: slopUnknown } = slopOf(props)
  let w = []
  let h = []
  const segs = []
  const re = /\bstyle\s*=\s*/g
  let m
  while ((m = re.exec(props))) {
    let i = m.index + m[0].length
    while (i < props.length && /\s/.test(props[i])) i++
    if (props[i] !== '{') break
    const close = matchBrace(props, i)
    if (close < 0) break
    segs.push(props.slice(i + 1, close))
    re.lastIndex = close
  }
  if (segs.length === 0) return { hit: false, why: '无 style 属性' }
  let ambiguous = false
  for (const raw of segs) {
    const seg = unwrapObject(raw)
    if (/^\[/.test(seg)) {
      const refs = [...seg.matchAll(/styles\.([A-Za-z_$][\w$]*)/g)].map((r) => r[1])
      if (refs.length === 0) {
        const dims = topDims(seg)
        if (dims.w.length) w = dims.w
        if (dims.h.length) h = dims.h
        continue
      }
      for (const key of refs) {
        const entry = table.get(key)
        if (!entry) {
          ambiguous = true
          continue
        }
        if (entry.w.length) w = entry.w
        if (entry.h.length) h = entry.h
      }
      continue
    }
    const dims = topDims(seg)
    if (dims.w.length || dims.h.length) {
      if (dims.w.length) w = dims.w
      if (dims.h.length) h = dims.h
      continue
    }
    const refs = [...seg.matchAll(/styles\.([A-Za-z_$][\w$]*)/g)].map((r) => r[1])
    if (refs.length === 1 && !/[?:]|&&|\|\|/.test(seg)) {
      const entry = table.get(refs[0])
      if (!entry) ambiguous = true
      else {
        if (entry.w.length) w = entry.w
        if (entry.h.length) h = entry.h
      }
    } else if (refs.length > 1) ambiguous = true
  }
  if (REQUIRE_BOTH_DIMS && (!w.length || !h.length)) return { hit: false, why: '尺寸非双显式' }
  return {
    hit: true,
    w: w[w.length - 1],
    h: h[h.length - 1],
    slop,
    slopUnknown,
    ambiguous,
  }
}

// pressFeedback 不在这一列:它返回**函数**形态 style,而 cssInterop 会把注册表组件的函数形态
// 换成 `{}`(守门 131 真机定案)⇒ 认它等于给"样式整份消失"的写法发免检。按压反馈走 <Tappable>。
/**
 * props 区里"结构上就有按压反馈"的证据。
 * 刻意不含 pressed 字面量：函数形态 style 的字面里也有 pressed，而它正是守门 131 判红、
 * 实测被 cssInterop 换成 {} 使整份内联样式消失的那一型 —— 把它当"已有反馈"等于两门互相打脸
 * （一门的缺陷成了另一门的免检凭证）。children 函数形态不靠这一支，由 scanText 里独立的
 * after 窗口判据认（`{({`）。
 */
const FEEDBACK_RE = /onPressIn\s*=|onPressOut\s*=|active:\w/

/**
 * 遮罩 token 名单（由主流程从被审面注入）。默认空集 = 这一档不生效 ⇒ 判据只会更严不会更松，
 * 读不到 rn-tokens 时不会静默放过任何元素。
 */
let SCRIM_TOKENS = new Set()
export function setScrimTokens(names) {
  SCRIM_TOKENS = names instanceof Set ? names : new Set(names || [])
  return SCRIM_TOKENS.size
}

/**
 * 遮罩(scrim)不算"缺按压反馈":它按下去的**结果就是关掉整层**,若再让半透黑底跟着变暗,
 * 用户看到的是全屏闪一下 —— 那是观感缺陷,不是反馈。2026-10-31 现读 13 枚 `activeOpacity={1}`
 * 里 12 枚正是这种遮罩(`bg-black/20…50` + `onPress` 关层 + 内层 stopPropagation)。
 * 认定只按**元素自己的** props 区里的半透明黑底,证据要在 props 里,不越过标签去看别人:
 *  - NativeWind:`bg-black/<alpha>`;
 *  - RN 内联:`rgba(0,0,0,<alpha<1)` / `#000…` 带 alpha 的 8 位 hex / 取 `tk.overlay.*` 档。
 */
function isTranslucentBlack(color) {
  if (typeof color !== 'string') return false
  const rgba = /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*(0?\.\d+|1(?:\.0+)?)\s*\)/.exec(color)
  if (rgba && Number(rgba[1]) < 1) return true
  const hex8 = /^#000000([0-9a-fA-F]{2})$/.exec(color.trim())
  if (hex8 && parseInt(hex8[1], 16) < 255) return true
  // 成员引用形态(rk.black50 / rnCssLight.black30)：尾段命中现读 token 名单才算。
  // 名单取全局 SCRIM_TOKENS(主流程从被审面的 rn-tokens 注入)；名单空 ⇒ 不认(更严方向)。
  const ref = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+$/.exec(color.trim())
  if (ref && SCRIM_TOKENS.size > 0) {
    const seg = ref[0].split('.').pop()
    if (SCRIM_TOKENS.has(seg)) return true
  }
  return false
}

/** props 区自己写得出的半透明黑底(两种书写语言都认)。 */
function isScrim(props) {
  if (/className\s*=\s*"[^"]*\bbg-black\/\d+/.test(props)) return true
  if (/\b(?:tk|tokens)\.overlay\./.test(props)) return true
  const rgba = /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*(0?\.\d+|1(?:\.0+)?)\s*\)/.exec(props)
  if (rgba && Number(rgba[1]) < 1) return true
  const hex8 = /#000000([0-9a-fA-F]{2})\b/.exec(props)
  if (hex8 && parseInt(hex8[1], 16) < 255) return true
  return false
}

/**
 * props 里引用了哪个 <样式对象>.KEY,且那个键自己写着半透明黑底 ⇒ 也是遮罩。
 * 2026-11-01 更正(门 273 遮罩档第三型):取引用名原先只认字面 `styles.` —— StyleSheet.create
 * 的表键与 const 名**无关**(styleTable 只按表键建索引),样式对象改名成 `newStyles.`/`coverStyles.`
 * 就回溯不到引用,把遮罩误计成"缺反馈"(UserInfoCard:282 实证)。G-211 是同型教训:
 * "分诊尺只认 styles. 前缀 ⇒ 那 12 处'判不出'不是世界判不了,是尺子的事"。
 * 现在认"以 styles/style 结尾(任意大小写)的对象名 + 表内确有该键";查不到键照旧落空(不猜)。
 */
function scrimByStyle(props, table) {
  for (const m of props.matchAll(/(?<![0-9A-Za-z_$])[0-9A-Za-z_$]*[Ss]tyles?\.[0-9A-Za-z_$][0-9A-Za-z_$]*/g)) {
    const key = m[0].slice(m[0].lastIndexOf('.') + 1)
    const e = table.get(key)
    if (
      e &&
      Array.isArray(e.bg) &&
      e.bg.some((v) => isTranslucentBlack(v) || isScrimToken(v, SCRIM_TOKENS) || isDarkCanvas(v))
    )
      return true
  }
  return false
}

/**
 * 全屏深色画布(surface.dark):2026-12-14 纯色化后,全屏看图/视频弹层的整屏底从
 * rgba(0,0,0,.92) 改成不透明深色画布 `tokens.surface.dark` —— 与半透黑遮罩同语义:
 * 点空白关层,按下去整屏闪一下是观感缺陷不是反馈。只认这一个语义 token,不泛化到任意深色
 * (白底整屏容器等照旧判,反向例见自检 twfNoBlack)。
 */
function isDarkCanvas(v) {
  return typeof v === 'string' && /(?:^|\.)surface\.dark$|^surfaceDark$/.test(v)
}

/**
 * 从 rn-tokens.ts 现读"值为半透明黑"的 token 名（含一层嵌套，如 overlay: { modal: rgba(...) }）。
 * 为什么要有这一档：遮罩证据本来要求写在元素自己的 props 里，但本仓大量遮罩写的是
 * style={rnCssLight.black20} 或 tk.overlay.modal —— 颜色在命名常量里，
 * 旧版只解 styles 表，一跳之外的 token 认不出 ⇒ 16 枚自闭合满屏遮罩被计入"缺按压反馈"，
 * 逼人在遮罩上叠 active 变体，那正是"点空白全屏闪一下"的观感缺陷。
 * 名单必须现读，不许把颜色表抄进本门（§0.6：抄一份必然与源头漂开）。
 */
export function scrimTokenNames(text) {
  if (typeof text !== "string") return new Set()
  const names = new Set()
  const re = /(\w+)\s*:\s*['"]([^'"]+)['"]/g
  for (const m of text.matchAll(re)) {
    const color = m[2].trim()
    const rgba = /^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*(0?\.\d+|1(?:\.0+)?)\s*\)$/.exec(color)
    const hex8 = /^#000000([0-9a-fA-F]{2})$/.exec(color)
    if ((rgba && Number(rgba[1]) < 1) || (hex8 && parseInt(hex8[1], 16) < 255)) names.add(m[1])
  }
  return names
}

/** props 里出现"现读确认为半透明黑"的 token 名 ⇒ 该元素自己就把遮罩证据写在 props 里。 */
function isScrimToken(props, tokenNames) {
  if (!tokenNames || tokenNames.size === 0) return false
  for (const name of tokenNames) {
    const re = new RegExp('[.^\\w]\\s*' + name + '\\b')
    if (re.test(props)) return true
  }
  return false
}

/** 样式证据判定链(遮罩三出口共用):自己的 props 里有没有半透黑/表键解析/token 名单。 */
function scrimEvidence(props, table, tokenNames) {
  return isScrim(props) || scrimByStyle(props, table) || isScrimToken(props, tokenNames)
}

/** 整屏铺满的证据:flex-1 类 / 表或内联的 flex:1 / absoluteFill / 全 inset 归零。 */
function isFillEvidence(props, table) {
  if (/className\s*=\s*"[^"]*\bflex-1\b/.test(props)) return true
  if (/style=\{\s*StyleSheet\.absoluteFill(?:Object)?\s*\}/.test(props)) return true
  const styleEq = /style=\{([^}]*)\}/.exec(props)
  if (styleEq && /flex\s*:\s*1\b/.test(styleEq[1])) return true
  for (const m of props.matchAll(/(?<![0-9A-Za-z_$])[0-9A-Za-z_$]*[Ss]tyles?\.[0-9A-Za-z_$][0-9A-Za-z_$]*/g)) {
    const key = m[0].slice(m[0].lastIndexOf('.') + 1)
    const e = table.get(key)
    if (e && typeof e.raw === 'string' && /flex\s*:\s*1\b/.test(e.raw)) return true
  }
  if (/position\s*:\s*['"]absolute['"]/.test(props) && /\binset\s*:\s*0\b/.test(props)) return true
  return false
}

/**
 * 遮罩证据写在**唯一子元素**上的那一种(2026-11-01 补,ProfileScreen:1924 实证):
 * `TouchableWithoutFeedback` 是 RN 里唯一**结构上挂不了自己的视觉**的可点原语 ——
 * 它既不接 style 也不接 className(RN 契约),整层的可见部分百分百就是它的那一枚子 View。
 * 所以对它,"证据要在元素自己的 props 区里"这一原则在字面上永远满足不了:证据只能在子元素上,
 * 而子元素的样式**就是这层遮罩自己的样式**(不是"越过标签去看别人的按钮")。
 * 收窄到四条同时成立,缺一条即照判:
 *  ① tag 逐字 `TouchableWithoutFeedback`;② 包装层之后到配对闭标签之间**恰有一枚元素**
 *  (表达式/文本/多子一律不算);③ 那枚子元素的 props 过既有遮罩三出口(半透黑实底证据,
 *  不透明黑不算 —— 与整门的既有纪律同一把尺);④ 子元素声明整屏铺满(`isFillEvidence`)。
 * 真按钮走不到这一档:按钮的样式要么写在自己身上(原口径照判),要么根本挂不上
 * (TWF 不收 style)且实底是不透明/非黑 ⇒ ③ 不过。
 */
function scrimByChild(tag, childrenRegion, table, tokenNames) {
  if (tag !== 'TouchableWithoutFeedback') return false
  const region = String(childrenRegion || '').trim()
  if (!region) return false
  const one = /^<((?:[A-Za-z][\w$]*\.)?([A-Z][\w$]*))\b/.exec(region)
  if (!one) return false
  const el = elementRange(region, 0, one[2])
  if (!el || !el.closed) return false
  const tail = region.slice(el.end).trim()
  if (tail) return false // 父级子树里除这一枚外还有东西 ⇒ 不认
  return scrimEvidence(el.props, table, tokenNames) && isFillEvidence(el.props, table)
}

/**
 * 满屏可点面。2026-11-01 起两种形态同档(计数分桶,都要出现在结论行里 —— 静默放过=没量到):
 *  ① 自闭合的 `style={StyleSheet.absoluteFillObject?}`(原档一字不收:逐字只有这一个常量,
 *     数组追加/内联实底一律不算,那种层有自己的视觉);
 *  ② 满屏**透明**承接层:`className="flex-1"`(或 absoluteFill 非自闭合形态)且 props 里
 *     **没有任何底/框/影** —— 这层自己没有任何像素可暗;它唯一(或多枚)直接子元素要么
 *     `pointerEvents="none"` 要么自己吞下触摸(`onStartShouldSetResponder`),即"内容都不坐在
 *     这层上"。tooltip:111 实证:浮层是 pointerEvents="none" 的 absolute 气泡,叠透明度
 *     把全屏连气泡一起闪一下是观感缺陷,不是反馈。
 *     带可见底子的满屏按钮(② 的第③条不过)与带文字的自闭合面(①不收非自闭)照判。
 * 方向自证:①② 都**不要求**黑底证据(它本来就是透明的)——放过的是"量不到东西"的判据,
 * 不是"缺反馈"的豁免;真按钮必然有自己的视觉(② 第②条拦下)。
 */
/**
 * `style={styles.mask}` 这种**样式键**写法,其表内是否是「absolute + 四边全 0」的满屏层。
 * 与 `StyleSheet.absoluteFill` 等价,只是载体不同(见 isFillLayer 的立因)。
 *
 * 只在**能证明**时才返回 true:该键必须存在、其属性区必须含 `position:'absolute'`,
 * 且 top/right/bottom/left 四边都能读到 0。任何一条取不到 ⇒ false(不猜)。
 */
function fillBoxFromStyleKey(props, table) {
  if (!table) return false
  const m = props.match(/style=\{\s*styles\.([\w$]+)\s*\}/)
  if (!m) return false
  const entry = table.get(m[1])
  if (!entry) return false
  const raw = String(entry.raw ?? '')
  if (!raw) return false
  if (!/position\s*:\s*['"]absolute['"]/.test(raw)) return false
  const side = (name) => new RegExp(`\\b${name}\\s*:\\s*0\\b`).test(raw)
  return side('top') && side('right') && side('bottom') && side('left')
}

function isFillLayer(props, selfClosing, childrenRegion, table) {
  const absFill = /style=\{\s*StyleSheet\.absoluteFill(?:Object)?\s*\}/.test(props)
  if (selfClosing && absFill) return true
  // 2026-11-13 补:样式表里写成 `position:'absolute'` + 四边全 0 的**承接层**,
  // 与 `StyleSheet.absoluteFill` 是同一个东西,只是换了载体(项目里大量 Modal 遮罩这样写:
  // ChatComposer.pickerMask / ChatPanels.mask)。旧判据只认内联 `StyleSheet.absoluteFill`,
  // 于是这两处"点一下关浮层"的透明层被当成缺反馈的按钮 —— 给它叠透明度反而会造成整层闪一下。
  // 判据仍然可证伪:必须**同时**取到 absolute 定位与四边 0,缺一条就不算。
  if (selfClosing && !absFill && fillBoxFromStyleKey(props, table)) return true
  if (!selfClosing && !absFill && /className\s*=\s*"[^"]*\bflex-1\b[^"]*"/.test(props)) {
    if (/backgroundColor|border(?:Color)?\s*[:=]|shadowOffset/.test(props)) return false
    if (/className\s*=\s*"[^"]*\b(?:bg|border|shadow)-/.test(props)) return false
    // 证据只看**根子元素自己的 props 区**(子树深处的 pointerEvents 不算 —— 可能只是装饰)：
    // 要么整层内容声明"不接触摸"(pointerEvents="none"，tooltip 气泡型)，
    // 要么根子元素自己吞下触摸(onStartShouldSetResponder，dialog/sheet 卡片型)——
    // 两种都是"点击落在这层空白上=关层，内容不坐在这层上"。按下给整层叠透明度会连
    // 内容一起暗一下 —— 那正是要避免的闪屏，不是反馈。
    const kids = String(childrenRegion || '')
    if (!/^\s*</.test(kids)) return false
    const tagName = /^<\/?([A-Z][\w$]*)/.exec(kids.trim())[1]
    const el = elementRange(kids, kids.indexOf('<'), tagName)
    if (!el) return false
    const noPointer = /pointerEvents\s*=\s*(?:"none"|\{\s*"none"\s*\})/.test(el.props)
    const swallows = /onStartShouldSetResponder\s*=/.test(el.props)
    return noPointer || swallows
  }
  return false
}

/**
 * 吞点击的容器:`onPress` 只做 stopPropagation,或是空实现(`() => undefined` / `() => {}`)。
 * 它存在的全部意义是"别把这一下冒泡给外层遮罩",按下去本来就不该有事发生 ⇒ 要反馈是反的。
 * 只认这两种字面形态;`onPress={() => doIt(id)}` 那种真实动作照判。
 */
function isInertPress(props) {
  if (/onPress=\{\s*\(\s*\)\s*=>\s*(?:undefined|null|void\s+undefined|\{\s*\})\s*\}/.test(props)) return true
  return /onPress=\{\s*\(\s*[\w$]+\s*\)\s*=>\s*[\w$]+\.stopPropagation\(\s*\)\s*\}/.test(props)
}

/**
 * 按压反馈是否"由原语自带"。判错方向的代价不对称:
 *  - 把自带反馈的算成缺(上一版就是这么错的):1296 处里 957 处是 `TouchableOpacity`,
 *    它默认 `activeOpacity=0.2` ⇒ 按下即变暗,**本来就有反馈**。照判就是逼人补冗余
 *    onPressIn,甚至逼人跳门(§12e 同一句警告)。
 *  - 把没有反馈的算成有:才是本门要拦的。
 * 口径:
 *  - `TouchableOpacity`:默认有;唯一关掉它的方式是 `activeOpacity={1}` ⇒ 只在那时判。
 *  - `TouchableHighlight`:按下铺 underlay(默认黑)⇒ 结构上有反馈,不判。
 *  - `TouchableWithoutFeedback`:类名自己就说没有 ⇒ 判。
 *  - `Pressable`:RN 不给任何默认态 ⇒ 必须有四形态之一。
 */
function hasNativeFeedback(tag, props) {
  // Tappable 自己持有 pressed ⇒ 结构上就有反馈;但它身上再叠 `pressFeedback(...)` 是双重包裹,
  // 而且那正是会把样式吃掉的函数形态 ⇒ 那种写法照判,不让"换了组件"掩盖住旧机制的回潮。
  if (tag === 'Tappable') return !/pressFeedback\s*\(/.test(props)
  if (tag === 'TouchableOpacity') return !/\bactiveOpacity\s*=\s*\{\s*1(?:\.0+)?\s*\}/.test(props)
  if (tag === 'TouchableHighlight') return true
  return false
}

/**
 * H5:按压反馈**档位**漂移判据(与 H2"有没有反馈"正交)。
 *
 * 只认两条元素腿的字面值:
 *  - `activeOpacity={x}`(含三元 `cond ? x : 1` 的按压臂;不可点臂的 1 不取);
 *  - className `active:opacity-xx`(NativeWind 变体)。
 * 落到设计档 `PRESSED_OPACITY` 之外、又不是 `1`(关反馈归 H2 射程)的字面值 ⇒ 判漂移。
 * 取不到字面值(变量/函数态)落盲区,不猜;`activeOpacity={1}` 不在这一维重复判。
 * 表腿(StyleSheet 里 `xxxPressed: { opacity: x }`)由 scanText 末尾遍历样式表另收。
 * @returns {{channel: string, value: string} | null}
 */
function pressedOpacityDrift(props) {
  const ao = /activeOpacity=\{\s*([^}]*?)\s*\}/.exec(props)
  if (ao) {
    const inside = ao[1].trim()
    const tri = /^[^?]*\?\s*([0-9.]+)\s*:\s*[0-9.]+\s*$/.exec(inside)
    const v = tri ? tri[1] : /^[0-9.]+$/.test(inside) ? inside : null
    if (v !== null && Number(v) !== 1 && Number(v) !== PRESSED_OPACITY)
      return { channel: 'activeOpacity', value: v }
  }
  const cls = /active:opacity-(\d+(?:\.\d+)?)/.exec(props)
  if (cls && Number(cls[1]) / 100 !== PRESSED_OPACITY) return { channel: 'className', value: cls[1] }
  return null
}

/**
 * 纯判据(自检、镜像测试与主流程共用同一份实现,§22c 不在测试里另抄)。
 * @param {string} text 被审面上的源码
 * @param {number} minTap 命中方块下限(由调用方从**同面**的 geometry.js 现读)
 * @param {string} rel 仓库相对路径(用于 `slopOnly` 普查:跨端源里 hitSlop 只补到 RN 腿)
 */
/**
 * 函数式 `style={({ pressed }) => …}` 是否**真的**把 pressed 变成了可见变化。
 *
 * 立因(2026-11-13,本门最大的误报源):旧判据是纯形态判 —— `after` 里出现 `{({` 就当成
 * "函数形态 style,不算反馈"(README 里写作"与守门 131 同判"),于是全仓 38 处
 * `style={({ pressed }) => [styles.x, { opacity: pressed ? 0.7 : 1 }]}` 被一律点名。
 * 那不是缺陷,恰恰是本项目**推荐的**写法(§4:触屏无 hover,按压只做轻微透明度/颜色变化);
 * 判据把正解判红,唯一的出路是逼人写 `onPressIn/onPressOut` 两套 state(更笨、更容易漏),
 * 或者给真缺陷登记豁免 —— 两条都比不判更糟。
 *
 * 现在的口径(仍然可证伪,不是"看见函数就放行"):
 *  - 必须能取到标签的 props 区,且 style 值是**箭头函数**;
 *  - 该函数**形参解构里真的有 `pressed`**;
 *  - 且函数体内 `pressed` 不是只被解构出来没用(出现 `pressed ?` / `pressed &&` /
 *    `pressed ||` / 作为数组元素直接使用);
 *  - 且它影响的不是空值(排除 `pressed && null` 这类"条件成立反而什么都没有")。
 * 反例由自检钉住:`style={({ pressed }) => ({})}`、`style={() => a}`、
 * `style={({ pressed }) => [pressed && null]}` 都必须照判。
 */
function pressStateStyle(tag, props, _text, _end) {
  // 1) 必须能取到函数式 style:形参解构里含 pressed
  const m = props.match(/style\s*=\s*\{\s*\(\s*\{([^}]*)\}\s*\)\s*=>/)
  if (!m) return false
  if (!/\bpressed\b/.test(m[1])) return false
  // 2) 取箭头函数体。props 在 tagRegion 里已含整段属性区,从 `=>` 起算即可。
  const arrowAt = props.indexOf('=>', m.index)
  if (arrowAt < 0) return false
  const body = props.slice(arrowAt + 2)
  if (!/\bpressed\b/.test(body)) return false
  // 3) 必须条件化使用(三元 / 逻辑与 / 逻辑或)
  const conditional =
    /pressed\s*\?/.test(body) || /pressed\s*&&/.test(body) || /pressed\s*\|\|/.test(body)
  // 4) 条件成立却什么都不给的两型不算
  if (/pressed\s*&&\s*(?:null|undefined|false)/.test(body)) return false
  if (/pressed\s*\?\s*(?:null|undefined|false)\s*:/.test(body)) return false
  return conditional
}

function scanText(text, minTap, rel = '') {
  const stripped = maskComments(String(text ?? ''))
  const table = styleTable(stripped)
  const h1 = []
  const h2 = []
  const slopOnly = []
  const skipped = []
  const fillLayers = []
  const inertPresses = []
  const childScrims = []
  const h5 = []
  const crossEnd = !rel.startsWith('apps/mobile-rn/')
  for (const m of stripped.matchAll(CLICKABLE_RE)) {
    const line = stripped.slice(0, m.index).split('\n').length
    const tag = m[1]
    const { props, end } = tagRegion(stripped, m.index)
    const r = resolveStyle(props, table)
    if (r.hit && !r.ambiguous && !r.slopUnknown) {
      const box = Math.min(r.w, r.h)
      const eff = box + 2 * r.slop
      if (eff < minTap) h1.push({ line, tag, size: `${r.w}×${r.h}`, eff })
      else if (crossEnd && box < minTap && r.slop > 0)
        // hitSlop 是 RN 原语,Taro 无对应机制(端内 Sheet.tsx 头注自述"本端不设")
        // ⇒ 跨端源里靠 slop 过关的,小程序腿其实没被补上。本门不判它红(那是小程序自己的账),
        //   但必须点名进 slopOnly 普查,免得"RN 侧过关"被读成"两端都过关"。
        slopOnly.push({ line, tag, size: `${r.w}×${r.h}`, eff })
    }
    if (!r.hit) skipped.push(r.why)
    const after = stripped.slice(end, end + 160)
    // 父元素的配对闭标签：子树证据一律切到 `</tag>` 之前，免得把兄弟节点读进来
    const par = elementRange(stripped, m.index, tag)
    const childrenInner =
      par && !par.selfClosing && par.closed
        ? stripped.slice(end, Math.max(end, par.end - (tag.length + 3)))
        : ''
    const scrimSelf = isScrim(props) || scrimByStyle(props, table) || isScrimToken(props, SCRIM_TOKENS)
    const scrimKid = !scrimSelf && scrimByChild(tag, childrenInner, table, SCRIM_TOKENS)
    const scrim = scrimSelf || scrimKid
    // 自闭合的信号在标签闭合处(props 区不含 `/`),所以按 stripped 的 end-2 取
    const selfClosing = stripped[end - 2] === '/'
    const fillLayer = !scrim && isFillLayer(props, selfClosing, childrenInner, table)
    const inert = !scrim && !fillLayer && isInertPress(props)
    if (scrimKid) childScrims.push({ line, tag })
    if (fillLayer) fillLayers.push({ line, tag, kind: selfClosing ? 'absoluteFill' : 'transparentHitLayer' })
    if (inert) inertPresses.push({ line, tag })
    // H5:非豁免元素的按压档位必须落在 PRESSED_OPACITY;遮罩/承接层/吞点击容器同 H2 豁免。
    if (!scrim && !fillLayer && !inert) {
      const drift = pressedOpacityDrift(props)
      if (drift) h5.push({ line, tag, channel: drift.channel, value: drift.value })
    }
    if (
      !scrim &&
      !fillLayer &&
      !inert &&
      !hasNativeFeedback(tag, props) &&
      !FEEDBACK_RE.test(props) &&
      !pressStateStyle(tag, props, stripped, end) &&
      // children 函数形态 `{({ pressed }) => …}` 也是反馈(守门 131 的合法写法):
      // 判据只看标签**之后**紧邻的 `{({` —— 那是 children 位置的函数,不是 style 位置
      // (style 位置的函数由上面的 pressStateStyle 精确判,不能混用同一条形态判据,
      //  否则 style 位置的"解构了 pressed 却不用"会被 children 判据误放行)。
      !/\{\s*\(\s*\{/.test(after)
    )
      h2.push({ line, tag })
  }
  const h3 = scanKeyboard(text)
  const h4 = scanFontLock(text)
  // H5 表腿:StyleSheet 里键名含 press 的按压态条目,其 opacity 必须落本档;
  // 静态键(计数徽章/禁用态/阴影)键名不含 press,不进这一维;shadowOpacity 前缀有 w,负向后顾排除。
  for (const [key, entry] of table) {
    if (!/press/i.test(key)) continue
    const op = /(?<![\w])opacity\s*:\s*([0-9.]+)/.exec(entry.raw ?? '')
    if (op && Number(op[1]) !== PRESSED_OPACITY)
      h5.push({ line: entry.line, tag: `styles.${key}`, channel: 'styleSheet', value: op[1] })
  }
  return { h1, h2, h5, skipped, slopOnly, h3, h4, fillLayers, inertPresses, childScrims }
}

/**
 * 提交链口径(纯函数,自检与主流程共用同一份实现,§22c 不在测试里另抄)。
 * 五维各有档位,而**档位写错的方向恰好是"该拦的不拦 / 不该拦的全拦"**,所以判序必须能被自检逐维钉住。
 * @param rel 被审文件(只用于文案点名)
 * @param r 本次面(索引 blob)的扫描结果
 * @param base 该文件 HEAD 自身的扫描结果(新文件传各桶皆空的骨架)
 * @returns 违规文案数组;空数组 = 该文件本次无新增
 */
function stagedVerdict(rel, r, base) {
  const out = []
  /**
   * H1 = **绝对零容忍**(2026-10-31 存量 22 → 0 后升档,§0.2:升 blocking 的前置是存量归零)。
   *   命中区是"点不中"级缺陷,量出来就是 12 枚真控件,没有"存量太大所以只能棘轮"的余地。
   */
  if (r.h1.length)
    out.push(
      `${rel} 命中尺寸不足 ${r.h1.length} 处(绝对零容忍):` +
        r.h1
          .slice(0, 4)
          .map((v) => `L${v.line} <${v.tag}> ${v.size}→实得 ${v.eff}`)
          .join(' / '),
    )
  /**
   * H3 = **绝对零容忍**(2026-10-31 把可信候选 34 → 0 后升档)。
   * 区间配不平的候选**不进这一维**(那是尺子的盲区,判它红等于逼人跳门),只进盲区计数。
   */
  if (r.h3.length)
    out.push(
      `${rel} 滚动容器含输入框却没写 keyboardShouldPersistTaps ${r.h3.length} 处(绝对零容忍):` +
        r.h3.map((v) => `L${v.line} <${v.tag}> ${v.why}`).join(' / '),
    )
  /**
   * H4 = 内容文字**绝对零容忍**(2026-10-31 把 26 处接进 scaleText 后归零才升的档,§0.2)。
   * 图标字形桶不判:× ✓ emoji 坐在定宽盒里,放大即破版 —— 那一桶合法,判它就是把人逼去跳门。
   */
  if (r.h4.content.length)
    out.push(
      `${rel} 内容文字钉死系统字号缩放 ${r.h4.content.length} 处(绝对零容忍):` +
        r.h4.content.map((v) => `L${v.line}【${v.sample}】`).join(' / '),
    )
  /**
   * H5 = 按压档位**绝对零容忍**(2026-12-10 存量 660+ 处杂值收口到 PRESSED_OPACITY 后升档)。
   * 与 H2 正交:H2 管"有没有反馈",H5 管"反馈深浅是不是本档"。遮罩/承接层/吞点击容器同 H2 豁免。
   */
  if (r.h5.length)
    out.push(
      `${rel} 按压档位漂移 ${r.h5.length} 处(必须 ${PRESSED_OPACITY}):` +
        r.h5
          .slice(0, 4)
          .map((v) => `L${v.line} <${v.tag}> ${v.channel}=${v.value}`)
          .join(' / '),
    )
  /** H2 = 差值棘轮(存量按 §12e 不做成恒红门;**只在变多时**拦,持平/减少一律放行)。 */
  if (r.h2.length > base.h2.length)
    out.push(
      `${rel} 无按压反馈 ${base.h2.length} → ${r.h2.length}(新增 ${r.h2.length - base.h2.length})`,
    )
  return out
}

/** 被审面上的 geometry.js → tapBox 数值;读不出给 null(调用方落未判定,不猜)。 */
function tierFromSource(src, key = TIER_KEY) {
  if (typeof src !== 'string') return null
  const code = maskComments(src)
  const body = code.match(/GEOMETRY_PX\s*=\s*\{([\s\S]*?)\n\}/)
  if (!body) return null
  const m = new RegExp(`^\\s*${key}\\s*:\\s*(\\d+(?:\\.\\d+)?)`, 'm').exec(body[1])
  return m ? Number(m[1]) : null
}

function listFiles(f) {
  return listScopedSourceFiles(ROOT, SRC_RELS, f)
}

/**
 * 取一个 JSX 元素的范围:{props, end}(end = 闭标签之后;自闭合则为开标签末)。
 * 同名嵌套按深度配平;`style={{…}}` 里的 `>` 由花括号深度挡住,不会提前收尾 ——
 * 上一版探针拿 `+3000 字` 窗口当子树,把兄弟节点的输入框算给了前一个列表(实测误报 2 处),
 * 这条判据的方向必须是"看不见就不判",而不是"看不见就当有"。
 */
function elementRange(text, start, tag) {
  const openRe = new RegExp(`</?${tag}(?![\\w-])`, 'g')
  const findPropsEnd = (from) => {
    let d = 0
    for (let i = from; i < text.length; i++) {
      const c = text[i]
      if (c === '{') d++
      else if (c === '}') d--
      else if (c === '>' && d === 0) return i
    }
    return -1
  }
  const nameEnd = start + 1 + tag.length
  const propsEnd = findPropsEnd(nameEnd)
  if (propsEnd < 0) return null
  const props = text.slice(start, propsEnd + 1)
  if (text[propsEnd - 1] === '/') return { props, end: propsEnd + 1, selfClosing: true, closed: true }
  let depth = 1
  openRe.lastIndex = propsEnd + 1
  let m
  while ((m = openRe.exec(text))) {
    if (m[0].startsWith('</')) {
      depth--
      if (depth <= 0) {
        const gt = text.indexOf('>', m.index)
        return { props, end: (gt < 0 ? text.length : gt + 1), selfClosing: false, closed: true }
      }
      continue
    }
    const pe = findPropsEnd(m.index + m[0].length)
    if (pe < 0) break
    if (text[pe - 1] === '/') continue // 同名自闭标签不加深
    depth++
  }
  return { props, end: text.length, selfClosing: false, closed: false }
}

const LIST_SCROLLER_RE = /<(ScrollView|FlatList|SectionList|KeyboardAwareScrollView)(?![\w-])/g


/**
 * H3:滚动容器里会出现输入框时,必须写 `keyboardShouldPersistTaps`。
 * 默认值 `'never'` 让键盘弹起后的**第一下点击只收键盘、不触发按钮** —— 用户在浮层里填完码/参数
 * 再点"提交",第一下像没反应,正是"符合使用习惯"的直接反面。
 * 判"里面有输入框"只按两条静态可证的口径:
 *  ① 该容器直接承载 `{children}`(内容是谁传的看不见 ⇒ 按构造就必须安全);
 *  ② 该容器**自己的子树**里出现 `<TextInput` / `<TextField`(已核实 TextField 包的就是 TextInput)。
 * 声明的盲区(不判,也不记通过):列表引用了"另一个函数渲染输入框"的组件(如 ModelConfigDialog 的
 * ModelParamsBody)—— 上一版试图用 `[\s\S]{0,4000}?<TextInput` 从组件定义名一路搜,结果把**别的
 * 函数**里的输入框算给了前一个组件,HEAD 面凭空报 52 处,故整条撤掉;那种站点靠人逐屏看,不靠坏尺子。
 * 看不见输入框就放过:跨文件传进来的组件同样在盲区里,本门的绿只覆盖上面两条。
 */
function scanKeyboard(text) {
  const code = maskComments(String(text ?? ''))
  const out = []
  for (const m of code.matchAll(LIST_SCROLLER_RE)) {
    const tag = m[1]
    const r = elementRange(code, m.index, tag)
    if (!r || r.closed === false) continue // 闭标签配不平 ⇒ 区间不可信,落盲区不判
    if (/keyboardShouldPersistTaps\s*=/.test(r.props)) continue
    const subtree = code.slice(m.index, r.end)
    const after = code.slice(m.index + r.props.length, r.end)
    const directChildren = /^\s*\{\s*children\s*[,)}\n]/.test(after)
    const hasInput = /<(?:TextInput|TextField)(?![\w-])/.test(subtree)
    if (directChildren || hasInput)
      out.push({
        line: code.slice(0, m.index).split('\n').length,
        tag,
        why: directChildren ? '承载 children' : '子树含输入框',
      })
  }
  return out
}

/**
 * H4 普查(只报数):`allowFontScaling={false}` 把系统字号缩放通道关了。
 * 分两桶是因为**两类都有合法用途**,一刀切判红就是逼人跳门:
 *  - 字形桶:children 是单字符字面量/`{'×'}`/✓ 之类 —— 图标坐在定宽盒里,放大即破版;
 *  - 内容桶:children 带 `t(`、插值、单词 —— 那是正文/按钮/提示文字,关掉就等于
 *    "用户在系统里把字号调到最大,这里仍然不给放大"(FloatBox 那一格已按 useFontMultiplier 同比放大修掉)。
 * 升级前置:内容桶必须逐格改成"字号+行高同比放大"后归零(见 apps/mobile-rn/tests/rn-floatbox-font-scale.test.tsx)。
 */
function scanFontLock(text) {
  const code = maskComments(String(text ?? ''))
  const glyph = []
  const content = []
  const scaledOut = []
  for (const m of code.matchAll(/allowFontScaling\s*=\s*\{\s*false\s*\}/g)) {
    const line = code.slice(0, m.index).split('\n').length
    const tail = code.slice(m.index, m.index + 320)
    const gt = tail.indexOf('>')
    const after = gt < 0 ? '' : tail.slice(gt + 1)
    const closeAt = after.search(/<\//)
    const inner = (closeAt < 0 ? after.slice(0, 60) : after.slice(0, closeAt)).trim()
    // 已经自己按倍率放大字号+行盒的(如 FloatBox),不再算"关掉缩放";窗口取前后是因为
    // style 覆盖通常写在 allowFontScaling 之前。普查口径,判红权不在这一维。
    const win = code.slice(Math.max(0, m.index - 420), m.index + 320)
    const scaled = /fontScale|maxFontSizeMultiplier|scaleText\(/.test(win)
    const bare = inner.replace(/^\{\s*|\s*\}$/g, '').trim()
    const decoded = bare.startsWith("'") || bare.startsWith('"') || bare.startsWith('`')
      ? bare
          .slice(1, -1)
          .replace(/\\u([\da-fA-F]{4})/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
          .replace(/\\./g, (c) => c[1])
      : bare
    const isGlyph =
      inner === '' ||
      (decoded.length > 0 && decoded.length <= 2 && bare !== decoded) ||
      /^(?:[A-Za-z_$][\w$]*\.)?[A-Za-z_$]*_(?:ICON|GLYPH|MARK|SYMBOL|CHAR)$/.test(bare) ||
      /(?:icon|glyph|mark|emoji|symbol|char)/i.test(bare)
    ;(scaled ? scaledOut : isGlyph ? glyph : content).push({ line, sample: inner.slice(0, 26) })
  }
  return { glyph, content, scaled: scaledOut }
}

function runSelfTest() {
  const fails = []
  let asserted = 0
  const ok = (c, m) => {
    asserted += 1
    if (!c) fails.push(m)
  }
  const T = 36
  const scan = (t) => scanText(t, T)

  const small = scan('<TouchableOpacity style={{ width: 24, height: 24 }} onPress={go} />')
  ok(small.h1.length === 1, 'H1 失效:24×24 的可点元素必须被点名')
  ok(
    small.h2.length === 0,
    'H2 过头:TouchableOpacity 默认 activeOpacity=0.2 自带按压变暗,不该判成没有反馈',
  )
  const noDim = scan(
    '<TouchableOpacity activeOpacity={1} style={{ width: 44, height: 44 }} onPress={go} />',
  )
  ok(noDim.h2.length === 1, 'H2 失守:activeOpacity={1} 就是把默认反馈关了,必须判')
  const without = scan(
    '<TouchableWithoutFeedback onPress={go}><View style={{ width: 44, height: 44 }} /></TouchableWithoutFeedback>',
  )
  ok(without.h2.length === 1, 'H2 失守:TouchableWithoutFeedback 类名自述无反馈')
  const pressable = scan('<Pressable style={{ width: 44, height: 44 }} onPress={go} />')
  ok(pressable.h2.length === 1, 'H2 失守:Pressable 没有默认按压态,必须点名')
  const highlight = scan(
    '<TouchableHighlight onPress={go}><Text style={{}} /></TouchableHighlight>',
  )
  ok(highlight.h2.length === 0, 'H2 过头:TouchableHighlight 按下铺 underlay,结构上有反馈')

  const slop = scan(
    '<TouchableOpacity hitSlop={8} style={{ width: 24, height: 24 }} onPress={go} />',
  )
  ok(slop.h1.length === 0, 'H1 误报:hitSlop=8 把 24 补到 40 ≥ 36,已补足命中区不该判')

  const slopZero = scan(
    '<TouchableOpacity hitSlop={0} style={{ width: 24, height: 24 }} onPress={go} onPressIn={p} />',
  )
  ok(slopZero.h1.length === 1, 'H1 失守:hitSlop={0} 是消红写法不是命中区,必须照判')

  const slopShort = scan(
    '<TouchableOpacity hitSlop={2} style={{ width: 28, height: 28 }} onPress={go} onPressIn={p} />',
  )
  ok(slopShort.h1.length === 1, 'H1 失守:28+2×2=32 仍不足 36,补不够也要判')

  const slopObj = scan(
    '<TouchableOpacity hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ width: 16, height: 16 }} onPress={go} onPressIn={p} />',
  )
  ok(slopObj.h1.length === 0, 'H1 误报:对象形态四边各 10,16+20=36 恰好到档')

  const slopObjSkew = scan(
    '<TouchableOpacity hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }} style={{ width: 16, height: 16 }} onPress={go} onPressIn={p} />',
  )
  ok(slopObjSkew.h1.length === 1, 'H1 失守:对象形态取四边最小值(横向只补 2)⇒ 20 不足 36')

  const slopVar = scan(
    '<TouchableOpacity hitSlop={insets} style={{ width: 16, height: 16 }} onPress={go} onPressIn={p} />',
  )
  ok(slopVar.h1.length === 0, 'H1 过头:hitSlop 是变量取不到字面值 ⇒ 落盲区,不猜')

  const big = scan('<Pressable style={{ width: 44, height: 44 }} onPress={go} onPressIn={p} />')
  ok(big.h1.length === 0 && big.h2.length === 0, '放行失效:够大且有反馈的不该判')

  const childFn = scan(
    '<Pressable style={{ width: 28, height: 28 }} onPress={go}>{({ pressed }) => <View />}</Pressable>',
  )
  ok(childFn.h2.length === 0, 'H2 误报:children 函数形态就是按压反馈(守门 131 的合法写法)')

  const cls = scan('<TouchableOpacity className="active:bg-gray-100" onPress={go} />')
  ok(cls.h2.length === 0, 'H2 误报:className active: 变体算有反馈')

  // —— H5 按压档位漂移:反馈深浅必须落 PRESSED_OPACITY;杂值档判红,本档/遮罩/静态键放行。
  const driftLit = scan('<TouchableOpacity activeOpacity={0.85} style={{ width: 44, height: 44 }} onPress={go} />')
  ok(driftLit.h5.length === 1, 'H5 失效:activeOpacity=0.85 是档位漂移,必须点名')
  const okLit = scan('<TouchableOpacity activeOpacity={0.6} style={{ width: 44, height: 44 }} onPress={go} />')
  ok(okLit.h5.length === 0, 'H5 过头:activeOpacity=0.6 是本档,不该判')
  const driftCls = scan('<TouchableOpacity className="active:opacity-80" style={{ width: 44, height: 44 }} onPress={go} />')
  ok(driftCls.h5.length === 1, 'H5 失效:className active:opacity-80 是档位漂移')
  const okCls = scan('<TouchableOpacity className="active:opacity-60" style={{ width: 44, height: 44 }} onPress={go} />')
  ok(okCls.h5.length === 0, 'H5 过头:active:opacity-60 本档放行')
  const driftTri = scan('<TouchableOpacity activeOpacity={on ? 0.85 : 1} style={{ width: 44, height: 44 }} onPress={go} />')
  ok(driftTri.h5.length === 1, 'H5 失效:三元按压臂 0.85 是漂移(不可点臂 1 不取)')
  const ao1 = scan('<TouchableOpacity activeOpacity={1} style={{ width: 44, height: 44, backgroundColor: "#fff" }} onPress={go} />')
  ok(ao1.h5.length === 0, 'H5 重复:activeOpacity=1 归 H2 关反馈射程,H5 不重复判')
  const driftScrim = scan('<TouchableOpacity className="flex-1 bg-black/20" activeOpacity={0.85} onPress={close} />')
  ok(driftScrim.h5.length === 0, 'H5 过头:半透黑遮罩同 H2 豁免,档位不判')
  const driftSheet = scan(
    'const styles = StyleSheet.create({ cardPressed: { opacity: 0.7 }, countBadge: { opacity: 0.5 } })\n' +
      '<TouchableOpacity style={styles.cardPressed} onPress={go} />',
  )
  ok(driftSheet.h5.length === 1 && driftSheet.h5[0].value === '0.7', 'H5 失效:表键 cardPressed 的 0.7 必须点名')
  ok(!driftSheet.h5.some((v) => /countBadge/.test(v.tag)), 'H5 过头:静态计数键 countBadge 不含 press,不进这一维')

  // 2026-11-13 断言方向再次反转(这次是纠错,不是放宽):
  // 旧断言要求"函数形态 style 不得算已有反馈",把一个**正确写法**锁成了缺陷 ——
  // 全仓 38 处 `style={({pressed}) => [s, {opacity: pressed ? .7 : 1}]}` 因此被点名,
  // 而它们正是 §4 要求的按压反馈。新判据:真把 pressed 条件化成可见变化 ⇒ 算有反馈;
  // 下面三个反例保证它不是"看见函数就放行"。
  const fnStyle = scan(
    '<Pressable style={({ pressed }) => [{ width: 44, height: 44 }, pressed && a]} onPress={go} />',
  )
  ok(fnStyle.h2.length === 0, 'H2 误报:函数形态 style 里真用了 pressed 就是反馈')
  const fnObjForm = scan(
    '<Pressable style={({ pressed }) => [{ width: 44, height: 44 }, { opacity: pressed ? 0.7 : 1 }]} onPress={go} />',
  )
  ok(fnObjForm.h2.length === 0, 'H2 误报:函数形态 style 返回 pressed 条件对象的写法必须放行')
  const fnNoUse = scan(
    '<Pressable style={({ pressed }) => [{ width: 44, height: 44 }]} onPress={go} />',
  )
  ok(fnNoUse.h2.length === 1, 'H2 失守:解构了 pressed 却没用,仍是没反馈')
  const fnNullArm = scan(
    '<Pressable style={({ pressed }) => [pressed && null]} onPress={go} />',
  )
  ok(fnNullArm.h2.length === 1, 'H2 失守:pressed && null 条件成立也没有样式')
  const fnNoParam = scan(
    '<Pressable style={() => ({ width: 44, height: 44 })} onPress={go} />',
  )
  ok(fnNoParam.h2.length === 1, 'H2 失守:箭头函数没有 pressed 形参就是静态样式')

  // StyleSheet 表驱动:命中尺寸藏在同文件的 create 块里
  const sheet = scan(
    'const styles = StyleSheet.create({\n  chip: { width: 28, height: 28, shadowOffset: { width: 0, height: 0 } },\n})\n' +
      '<TouchableOpacity style={styles.chip} onPress={go} onPressIn={p} />',
  )
  ok(sheet.h1.length === 1, 'H1 失效:styles.KEY 解析出的 28×28 必须被点名')

  // 数组形态后者覆盖前者 ⇒ 60×60 不该判
  const arr = scan(
    'const styles = StyleSheet.create({\n  chip: { width: 28, height: 28 },\n  chipBig: { width: 60, height: 60 },\n})\n' +
      '<TouchableOpacity style={[styles.chip, styles.chipBig]} onPress={go} onPressIn={p} />',
  )
  ok(arr.h1.length === 0, 'H1 误报:数组覆盖后是 60×60,不该按第一枚的 28 判')

  // 嵌套 shadowOffset 的 0 不得当成尺寸(否则每张带阴影的卡片都凭空违规)
  const shadow = scan(
    '<Pressable style={{ width: 60, height: 60, shadowOffset: { width: 0, height: 0 } }} onPress={go} onPressIn={p} />',
  )
  ok(shadow.h1.length === 0, 'H1 误报:shadowOffset 里的 width/height 不是命中尺寸')

  // props 区不得越界到兄弟节点(否则后一个元素的窄尺寸会算到前一个头上)
  const spill = scan('<Pressable onPress={go} onPressIn={p} />\n<View style={{ width: 20, height: 20 }} />')
  ok(spill.h1.length === 0, 'H1 误报:props 区越界把兄弟 View 的尺寸算给了 Pressable')

  // 箭头函数里的 `>` 不能提前结束 props 区
  const arrow = scan(
    '<TouchableOpacity onPress={() => { if (a > b) { fire() } }} style={{ width: 20, height: 20 }} />',
  )
  ok(arrow.h1.length === 1, 'props 区被箭头/比较运算里的 `>` 截断,尺寸没读到')

  // 单维显式 ⇒ 落盲区,不判也不记通过
  const oneDim = scan('<Pressable style={{ width: 24 }} onPress={go} onPressIn={p} />')
  ok(oneDim.h1.length === 0, 'H1 过头:只显式 width 时高度未知,静态判不了就不判')

  // 跨文件/未知键 ⇒ 盲区
  const unknown = scan(
    '<TouchableOpacity style={styles.remote} onPress={go} onPressIn={p} />',
  )
  ok(unknown.h1.length === 0, 'H1 过头:样式表里没有这个键时必须落盲区,不得猜值')

  // 注释里的字形/标签不算
  const commented = scan('// <TouchableOpacity style={{ width: 8, height: 8 }} />\n<Pressable style={{ width: 48, height: 48 }} onPress={go} onPressIn={p} />')
  ok(commented.h1.length === 0 && commented.h2.length === 0, '注释里的可点元素被当成了代码')

  // slopOnly 普查:跨端源里只靠 hitSlop 过关的,小程序腿(Taro 无该机制)没被补上 ⇒ 点名不判红
  const badge = '<TouchableOpacity hitSlop={8} style={{ width: 20, height: 20 }} onPress={go} onPressIn={p} />'
  const cross = scanText(badge, T, 'packages/app/src/features/x/Screen.tsx')
  const rnOnly = scanText(badge, T, 'apps/mobile-rn/src/components/X.tsx')
  ok(cross.h1.length === 0 && cross.slopOnly.length === 1, 'slopOnly 失效:跨端源靠 hitSlop 过关必须进普查(不得读成两端都过关)')
  ok(rnOnly.h1.length === 0 && rnOnly.slopOnly.length === 0, 'slopOnly 过头:RN 独占源里 hitSlop 是真补上了,不该进普查')

  ok(T === tierFromSource(GEO_FIXTURE), `档位解析失效(夹具):${tierFromSource(GEO_FIXTURE)}`)
  ok(tierFromSource('export const X = 1') === null, '档位解析必须"读不出⇒null",不得给默认值冒绿')

  const geoSrc = readWorktreeFile(ROOT, GEO_REL)
  const live = tierFromSource(geoSrc)
  ok(live !== null, `阳性对照失效:现读 ${GEO_REL} 读不出 ${TIER_KEY}`)
  ok(live === T, `档位必须取自 geometry.js 的 ${TIER_KEY}(现读 ${live},夹具 ${T})`)

  // 遮罩(scrim)按下去的动作就是关层,不该再要变暗;但**不透明**黑底不算遮罩。
  const scrimCls = scan(
    '<TouchableOpacity className="flex-1 bg-black/20" activeOpacity={1} onPress={close} />',
  )
  ok(scrimCls.h2.length === 0, 'H2 过头:半透黑遮罩按下去就是关层,让全屏变暗反而是闪屏')
  const scrimSheet = scan(
    'const styles = StyleSheet.create({\n  pickerOverlay: { flex: 1, backgroundColor: \'rgba(0,0,0,0.4)\' },\n})\n' +
      '<Pressable style={styles.pickerOverlay} activeOpacity={1} onPress={close} />',
  )
  ok(scrimSheet.h2.length === 0, 'H2 过头:遮罩证据写在同文件样式键里也要认')
  // 表键值写成命名 token 的那一跳也要认（旧版只认 rgba 字面量，16 枚因此被计入）。
  setScrimTokens(new Set(['black20']))
  const scrimViaTableToken = scan(
    'const styles = StyleSheet.create({\n  mask: { position: \'absolute\', backgroundColor: rnCssLight.black20 },\n})\n' +
      '<Pressable style={styles.mask} onPress={close} />',
  )
  ok(scrimViaTableToken.h2.length === 0, 'H2 过头：表键里的遮罩色是现读确认的 token，也算自己写的证据')
  const tableTokenUnknown = scan(
    'const styles = StyleSheet.create({\n  card: { position: \'absolute\', backgroundColor: rnCssLight.brandBg },\n})\n' +
      '<Pressable style={styles.card} onPress={go} />',
  )
  ok(tableTokenUnknown.h2.length === 1, 'H2 失守：表键值是名单外 token 时不得当遮罩')
  setScrimTokens(new Set())

  const scrimHex = scan(
    '<Pressable style={{ backgroundColor: \'#00000080\' }} onPress={close} />',
  )
  ok(scrimHex.h2.length === 0, 'H2 过头:8 位 hex 带 alpha 的半透黑也是遮罩')
  const solidBlack = scan('<Pressable style={{ backgroundColor: \'#000000\' }} onPress={go} />')
  ok(solidBlack.h2.length === 1, 'H2 失守:不透明黑底不是遮罩(拿它当遮罩就等于给任何黑钮发免检)')

  // 满屏可点面 / 吞点击容器:这两档都是"按下去没有东西可看"的形态,要反馈方向是反的。
  // 反向例与放行例必须同钉 —— 带 children、追加实底、真实动作的照判,否则这两档就是消红通道。
  // 遮罩色写在命名 token 里：名单由 rn-tokens 现读；认得出才算遮罩，认不出照判（更严方向）。
  setScrimTokens(new Set([
    'black20',
    'modal',
  ]))
  const scrimToken = scan('<Pressable style={rnCssLight.black20} onPress={close} />')
  ok(scrimToken.h2.length === 0, 'H2 过头：遮罩色在现读确认的 token 里，证据仍写在元素自己的 props 上')
  const unknownToken = scan('<Pressable style={rnCssLight.brandBg} onPress={go} />')
  ok(unknownToken.h2.length === 1, 'H2 失守：名单外的 token 不得当遮罩（否则任何命名样式都成了免检）')
  setScrimTokens(new Set())
  const fillLayer = scan('<Pressable style={StyleSheet.absoluteFill} onPress={close} />')
  ok(fillLayer.h2.length === 0, 'H2 过头:absoluteFill 满屏可点面自身没有视觉,叠透明度量不到变化')
  ok(fillLayer.fillLayers.length === 1, '放过必须可计数:absoluteFill 档要能报出放过几处(静默放过=没量到)')

  // 2026-11-13 补:同一件事的**样式键载体**。项目里大量 Modal 遮罩写成
  // `const styles = StyleSheet.create({ mask: { position:'absolute', top/right/bottom/left: 0 } })`,
  // 与 StyleSheet.absoluteFill 等价;旧判据只认内联形态,把它们判成"缺反馈的按钮"。
  const fillByKey = scan(
    'const styles = StyleSheet.create({\n  mask: { position: ? },\n})\n<Pressable style={styles.mask} onPress={close} />'.replace(
      '?',
      "'absolute', top: 0, right: 0, bottom: 0, left: 0",
    ),
  )
  ok(fillByKey.h2.length === 0, 'H2 过头:样式键写成 absolute+四边0 的承接层等于 absoluteFill')
  ok(fillByKey.fillLayers.length === 1, '放过必须可计数:样式键载体的承接层也要报出放过几处')
  // 反向:缺一条边 / 不是 absolute / 带实底 ⇒ 都不得放过(否则任何全屏框都成免检)
  const key3Sides = scan(
    'const styles = StyleSheet.create({\n  mask: { position: ?, top: 0, right: 0, bottom: 0 },\n})\n<Pressable style={styles.mask} onPress={go} />'.replace(
      '?',
      "'absolute'",
    ),
  )
  ok(key3Sides.h2.length === 1, 'H2 失守:只写三条边不是满屏承接层')
  const keyNotAbs = scan(
    'const styles = StyleSheet.create({\n  mask: { position: ?, top: 0, right: 0, bottom: 0, left: 0 },\n})\n<Pressable style={styles.mask} onPress={go} />'.replace(
      '?',
      "'relative'",
    ),
  )
  ok(keyNotAbs.h2.length === 1, 'H2 失守:非 absolute 定位的框不是承接层')
  const fillWithChild = scan(
    '<Pressable style={StyleSheet.absoluteFill} onPress={close}><Text>可见内容</Text></Pressable>',
  )
  ok(fillWithChild.h2.length === 1, 'H2 失守:absoluteFill 还带 children ⇒ 层里有可见内容,照判')
  const fillPlusBg = scan(
    '<Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }]} onPress={close} />',
  )
  ok(fillPlusBg.h2.length === 1, 'H2 失守:absoluteFill 追加了实底 ⇒ 这一层有自己的视觉,照判')
  const inertStop = scan(
    '<Pressable style={styles.card} onPress={(e) => e.stopPropagation()}><View /></Pressable>',
  )
  ok(inertStop.h2.length === 0, 'H2 过头:只做 stopPropagation 的是吞点击容器,按下去本来就不该有事')
  const inertEmpty = scan('<Pressable style={styles.card} onPress={() => undefined}><View /></Pressable>')
  ok(inertEmpty.h2.length === 0, 'H2 过头:空实现 onPress 同样是吞点击,不是控件')
  const realPress = scan('<Pressable style={styles.card} onPress={() => open(id)}><View /></Pressable>')
  ok(realPress.h2.length === 1, 'H2 失守:真实动作的 onPress 不得被吞点击档放过')

  // —— 2026-11-01 三格遮罩补档,正反成对(每格一条"该放过的必须放过"、一条"不该放过的必须照判")。
  // ① 改名失配:同一张表、同一个键,引用面写成 newStyles. 也要查到(旧版只认字面 styles. —— G-211 同型)。
  const sheetTok = 'const newStyles = StyleSheet.create({\n  modalOverlay: { flex: 1, backgroundColor: rk.black50 },\n})\n'
  setScrimTokens(new Set(['black50']))
  const renamScrim = scan(
    sheetTok + '<TouchableOpacity style={newStyles.modalOverlay} activeOpacity={1} onPress={close}><Text>卡片</Text></TouchableOpacity>',
  )
  ok(renamScrim.h2.length === 0, 'H2 过头:遮罩表键被改名成 newStyles. 就不认了(表键与 const 名无关)')
  const renamSolid = scan(
    'const newStyles = StyleSheet.create({\n  modalOverlay: { flex: 1, backgroundColor: \'#000000\' },\n})\n' +
      '<TouchableOpacity style={newStyles.modalOverlay} activeOpacity={1} onPress={close}><Text>卡片</Text></TouchableOpacity>',
  )
  ok(renamSolid.h2.length === 1, 'H2 失守:改名档反例 —— 表键是不透明实底仍须判(泛化引用名不得泛化黑底尺)')
  // 反例二:整档放过 activeOpacity={1} 是消红通道(现读 12 枚里 7 枚坐真按钮上),必须仍判。
  const ao1Button = scan(
    '<TouchableOpacity activeOpacity={1} style={{ width: 60, height: 40, backgroundColor: \'#fff\' }} onPress={submit}><Text>提交</Text></TouchableOpacity>',
  )
  ok(ao1Button.h2.length === 1, 'H2 失守:activeOpacity={1} 的真按钮不得因遮罩补档被整档放过')
  // ② 证据在唯一子元素上的 TWF(RN 契约: TWF 不接 style,证据只能在子 View 上)。
  const twfScrim = scan(
    'const styles = StyleSheet.create({\n  videoModalOverlay: { flex: 1, backgroundColor: \'rgba(0,0,0,0.92)\' },\n})\n' +
      '<TouchableWithoutFeedback onPress={close}><View style={styles.videoModalOverlay}><Text>弹层内容</Text></View></TouchableWithoutFeedback>',
  )
  ok(twfScrim.h2.length === 0, 'H2 过头:TWF 结构上挂不了 style,遮罩证据在唯一子 View 上必须认')
  // 2026-12-14 纯色化:全屏看图/视频弹层的整屏底改为不透明深色画布 surface.dark(不再写半透黑)。
  const twfDarkCanvas = scan(
    'const styles = StyleSheet.create({\n  videoModalOverlay: { flex: 1, backgroundColor: tokens.surface.dark },\n})\n' +
      '<TouchableWithoutFeedback onPress={close}><View style={styles.videoModalOverlay}><Text>弹层内容</Text></View></TouchableWithoutFeedback>',
  )
  ok(twfDarkCanvas.h2.length === 0, 'H2 过头:纯色化后的深色画布(surface.dark)整屏关闭层必须认')
  const pressDarkCanvas = scan(
    'const styles = StyleSheet.create({\n  overlay: { flex: 1, backgroundColor: tokens.surface.dark },\n})\n' +
      '<Pressable style={styles.overlay} onPress={close}><Text>看图</Text></Pressable>',
  )
  ok(pressDarkCanvas.h2.length === 0, 'H2 过头:Pressable 取深色画布样式键(点空白关层)同样必须认')
  const twfTwoKids = scan(
    'const styles = StyleSheet.create({\n  videoModalOverlay: { flex: 1, backgroundColor: \'rgba(0,0,0,0.92)\' },\n})\n' +
      '<TouchableWithoutFeedback onPress={close}><View style={styles.videoModalOverlay} /><View /></TouchableWithoutFeedback>',
  )
  ok(twfTwoKids.h2.length === 1, 'H2 失守:TWF 子树多于恰一枚元素 ⇒ 不认(收窄条件 ④ 的反例)')
  const twfNoBlack = scan(
    'const styles = StyleSheet.create({\n  sheetCard: { flex: 1, backgroundColor: \'#ffffff\' },\n})\n' +
      '<TouchableWithoutFeedback onPress={close}><View style={styles.sheetCard} /></TouchableWithoutFeedback>',
  )
  ok(twfNoBlack.h2.length === 1, 'H2 失守:子元素是白底整屏容器不是遮罩,照判')
  const twfNoDim = scan(
    '<TouchableWithoutFeedback onPress={close}><View style={styles.unresolved} /></TouchableWithoutFeedback>',
  )
  ok(twfNoDim.h2.length === 1, 'H2 失守:子元素样式查不到实底证据(跨文件/未知键)⇒ 落盲区照判,不猜')
  // ③ 满屏透明承接层:自己没有底/框/影、根子元素不接触摸或自吞触摸 ⇒ 没有任何像素可暗。
  const voidHit = scan(
    '<Pressable className="flex-1" onPress={hide}><Animated.View pointerEvents="none"><View><Text>气泡</Text></View></Animated.View></Pressable>',
  )
  ok(voidHit.h2.length === 0, 'H2 过头:flex-1 全透明承接层按下量不到像素,必须放过')
  const voidSwallow = scan(
    '<Pressable className="flex-1" onPress={close}><View onStartShouldSetResponder={() => true}><Text>卡片</Text></View></Pressable>',
  )
  ok(voidSwallow.h2.length === 0, 'H2 过头:根子元素自吞触摸的满屏层(dialog/sheet 型)同样放过')
  const voidCardBtn = scan(
    '<Pressable className="flex-1 bg-card" onPress={go}><View><Text>提交</Text></View></Pressable>',
  )
  ok(voidCardBtn.h2.length === 1, 'H2 失守:带可见底子的 flex-1 是自己的视觉,满屏不是豁免(反向例)')
  const voidDeepPointer = scan(
    '<Pressable className="flex-1" onPress={go}><View><Text>提交</Text><View pointerEvents="none">装饰</View></View></Pressable>',
  )
  ok(voidDeepPointer.h2.length === 1, 'H2 失守:pointerEvents 藏在子树深处(根子元素正常接触摸)⇒ 不算承接层')
  const voidPlainBox = scan('<Pressable className="flex-1" onPress={go}><Text>提交</Text></Pressable>')
  ok(voidPlainBox.h2.length === 1, 'H2 失守:直接子是 Text(内容坐在这层上)照判')
  setScrimTokens(new Set())

  // Tappable 进可点原语表后,两个方向都要钉:自带反馈要放行,命中尺寸这一维不得对它失明。
  const tappable = scan('<Tappable style={{ width: 40, height: 40 }} onPress={go}><Text>a</Text></Tappable>')
  ok(tappable.h2.length === 0, 'H2 过头:Tappable 自己持有 pressed,结构上就有反馈')
  ok(tappable.h1.length === 0, 'H1 误报:Tappable 的 40×40 该被解析到(它已在射程内)')
  const tappableTiny = scan('<Tappable style={{ width: 20, height: 20 }} onPress={go} />')
  ok(tappableTiny.h1.length === 1, 'H1 失守:Tappable 进入射程后,20×20 的命中尺寸必须被点名')
  const tappableDouble = scan('<Tappable style={pressFeedback(styles.a)} onPress={go} />')
  ok(tappableDouble.h2.length === 1, 'H2 失守:Tappable 上再叠 pressFeedback = 函数形态回潮,必须判')

  // H3 键盘点击穿透:承载 children 的滚动容器 / 子树里有输入框的滚动容器,必须声明该属性
  const carrier = scanKeyboard(
    '<Modal visible><KeyboardAvoidingView><ScrollView style={a}>{children}</ScrollView></KeyboardAvoidingView></Modal>',
  )
  ok(carrier.length === 1 && carrier[0].why === '承载 children', 'H3 失效:承载 children 的滚动区内容看不见,必须默认安全')
  const withInput = scanKeyboard(
    '<ScrollView horizontal><View><TextInput value={v} /></View></ScrollView>',
  )
  ok(withInput.length === 1, 'H3 失效:子树里有输入框却没声明,第一下点击会被键盘吞掉')
  const declared = scanKeyboard(
    '<ScrollView keyboardShouldPersistTaps="handled"><TextInput value={v} /></ScrollView>',
  )
  ok(declared.length === 0, 'H3 误报:已声明就不该判')
  // 反向对照:输入框在兄弟节点(不在子树里)不算 —— 上一版用 +3000 字窗口就是这么误报的
  const sibling = scanKeyboard(
    '<View><ScrollView horizontal>{chips.map((c) => <Text key={c}>{c}</Text>)}</ScrollView><TextInput value={v} /></View>',
  )
  ok(sibling.length === 0, 'H3 过头:兄弟节点的输入框被算给了列表(窗口式子树匹配的病灶)')
  // 声明的盲区(不是通过):同文件里"另一个函数渲染输入框、本列表只引用它"这一型静态认不出
  // —— 上一版用 `[\s\S]{0,4000}?<TextInput` 从定义名一路搜,把**别的函数**里的输入框算给了
  // 前一个组件,HEAD 面凭空报出 52 处(实测其中多数即此型)。宁可留可见的盲区,不要拿坏尺子逼人改代码。
  const localBody = scanKeyboard(
    'function ModelParamsBody(){return <TextField value={1} />}\n<ScrollView><ModelParamsBody config={c} /></ScrollView>',
  )
  ok(localBody.length === 0, 'H3 过头:同文件组件推断已按坏尺子撤掉,这里必须读成盲区而不是命中')

  const clean = scanKeyboard('<ScrollView>{items.map((i) => <Row key={i.id} />)}</ScrollView>')
  ok(clean.length === 0, 'H3 过头:没有输入框的列表不该被要求声明该属性')

  const lock = scanFontLock(
    `<Text allowFontScaling={false}>{'×'}</Text><Text allowFontScaling={false}>{t('about.title')}</Text>`,
  )
  ok(
    lock.glyph.length === 1 && lock.content.length === 1,
    'H4 分桶失效:字形与内容必须分开报,混成一桶就是把几十处图标也判成缺陷',
  )

  // —— 判序方向锁。立因:2026-10-31 那次改稿把 `if (r.h2.length > base.h2.length)` 吃成语句 `NaN`
  // (ASI 合法 ⇒ 不报语法错),H2 于是**无条件报项**,任何触碰带 H2 存量文件的提交都会红,
  // 而当时 41 组自检全绿没抓到 —— 判序住在主流程里,自检走不到。抽成纯函数后这一族断言就是接线锁。
  const R = (o) => ({ h1: [], h2: [], h3: [], h5: [], h4: { glyph: [], content: [], scaled: [] }, ...o })
  const V = (r, base) => stagedVerdict('x.tsx', r, base)
  const many = (n) => Array.from({ length: n }, (_, i) => ({ line: i + 1, tag: 'Pressable' }))
  ok(V(R({}), R({})).length === 0, '判序失效:四维全空的改动必须放行')
  ok(
    V(R({ h2: many(5) }), R({ h2: many(5) })).length === 0,
    'H2 持平即红 ⇒ 恒红门(§12e):NaN 那一型就是这么漏进来的',
  )
  ok(
    V(R({ h2: many(4) }), R({ h2: many(9) })).length === 0,
    'H2 减少必须放行:改少了是好事,拦它等于罚整改',
  )
  ok(V(R({ h2: many(6) }), R({ h2: many(5) })).length === 1, 'H2 新增必须拦(棘轮的另一半)')
  ok(
    V(R({ h1: [{ line: 3, tag: 'TouchableOpacity', size: '24×24', eff: 24 }] }), R({})).length === 1,
    'H1 绝对零容忍失效',
  )
  ok(
    V(R({ h3: [{ line: 9, tag: 'ScrollView', why: '子树含输入框' }] }), R({})).some((s) =>
      /keyboardShouldPersistTaps/.test(s),
    ),
    'H3 绝对零容忍失效:缺该属性的滚动区没进判红清单',
  )
  ok(
    V(R({ h4: { glyph: [{ line: 1 }], content: [], scaled: [] } }), R({})).length === 0,
    'H4 字形桶不得判红:×/✓ 坐定宽盒里,放大即破版',
  )
  ok(
    V(R({ h4: { glyph: [], content: [{ line: 2, sample: '标题' }], scaled: [] } }), R({})).length ===
      1,
    'H4 内容桶必须判红',
  )
  ok(
    V(R({ h2: many(2) }), R({})).length === 1,
    '新建文件(HEAD 面无存量可宽)带 2 处无反馈必须拦 —— base 取不到不等于放行',
  )

  if (fails.length) {
    for (const f of fails) console.error(`[SELF-TEST FAIL] ${f}`)
    return 1
  }
  if (asserted === 0) {
    console.error('[SELF-TEST FAIL] 一条断言都没跑 ⇒ 自检本身失效,不得记绿')
    return 1
  }
  console.log(
    `[SELF-TEST OK] 交互卫生判据自检 ${asserted} 组通过(命中尺寸/hitSlop 补足量/按压反馈四形态/StyleSheet 表/数组覆盖/嵌套对象/盲区类,档位现读 ${live})`,
  )
  return 0
}

const GEO_FIXTURE = `export const GEOMETRY_PX = {
  /** 可点方块边长(命中区):对齐 web 顶栏 \`w-9\` */
  tapBox: 36,
  glyphMd: 20,
  /** 为什么不复用 \`tapBox\`(44):36 是命中区档 */
  controlBox: 32,
}
`

function main() {
  if (selfTest) return runSelfTest()
  if (faceErr) {
    console.error(`❌ ${faceErr}`)
    return 2
  }
  if (process.env[SKIP_ENV]) {
    console.error(`⚠️ 已跳过(${SKIP_ENV}=1)—— 按 §0.10 计入跳门留痕,不得读成已通过`)
    return 0
  }
  const files = listFiles(face)
  if (files.length === 0) {
    console.error('❌ 射程内一个文件都没枚举到 ⇒ 判死(枚举到 0 不等于没有,§0.3)')
    return 2
  }
  /** `cat-file` 规格前缀:索引面是 `:path`,HEAD 面必须是 `HEAD:path`(漏了冒号整批读成"取不到") */
  const rev = face === 'staged' ? ':' : face === 'head' ? 'HEAD:' : ''
  const specs = files.map((r) => rev + r)
  const geoSpec = rev + GEO_REL
  let texts
  try {
    if (face === 'worktree') {
      texts = new Map(files.map((r) => [r, readWorktreeFile(ROOT, r)]))
      texts.set(GEO_REL, readWorktreeFile(ROOT, GEO_REL))
    } else {
      texts = catBatch(ROOT, [...specs, geoSpec], { maxBuffer: 1 << 29, timeout: 180000 })
    }
  } catch (e) {
    console.error(`❌ 无法判定:${e?.message ?? e}`)
    return 2
  }
  const keyOf = (rel) => (face === 'worktree' ? rel : rev + rel)
  const get = (rel) => texts.get(keyOf(rel)) ?? null

  const minTap = tierFromSource(get(GEO_REL))
  if (minTap === null) {
    console.error(
      `❌ 未判定:取不到 ${FACE_LABEL[face]} 面的 ${GEO_REL} 里的 ${TIER_KEY} ⇒ 不猜档值(§0.3)`,
    )
    return 2
  }

  const perFile = new Map()
  let undetermined = 0
  let blind = 0
  let slopOnlyTotal = 0
  let fillLayerTotal = 0
  let fillAbsTotal = 0
  let fillVoidTotal = 0
  let childScrimTotal = 0
  let inertTotal = 0
  let h4Glyph = 0
  let h4Content = 0
  let h4Scaled = 0
  const TOKENS_REL = 'packages/design-tokens/src/rn-tokens.ts'
  try {
    // 复用门里已有的 keyOf(face→前缀) 取材出口。上一版手搓模板串时把 ${TOKENS_REL} 写成了
    // 字面量 ⇒ spec 变成 "HEAD:${TOKENS_REL}" 永远取不到，整档空转却只打印一句"取不到"。
    const tspec = keyOf(TOKENS_REL)
    const tokenSrc =
      face === 'worktree'
        ? readWorktreeFile(ROOT, TOKENS_REL)
        : (catBatch(ROOT, [tspec], { maxBuffer: 1 << 26, timeout: 120000 }).get(tspec) ?? null)
    if (typeof tokenSrc !== "string") throw new Error("取不到被审面的 rn-tokens")
    const n = setScrimTokens(scrimTokenNames(tokenSrc))
    if (!quiet && n === 0)
      console.log(
        "ℹ️ rn-tokens 里没现读到半透明黑 token ⇒ 遮罩 token 档不生效（判据更严方向，安全）",
      )
  } catch {
    if (!quiet) console.log('ℹ️ rn-tokens 取不到 ⇒ 遮罩 token 档不生效（判据更严方向，安全）')
  }

  for (const rel of files) {
    const text = get(rel)
    if (text === null || text === undefined) {
      undetermined += 1
      continue
    }
    const r = scanText(text, minTap, rel)
    blind += r.skipped.length
    slopOnlyTotal += r.slopOnly.length
    fillLayerTotal += r.fillLayers.length
    fillAbsTotal += r.fillLayers.filter((v) => v.kind === 'absoluteFill').length
    fillVoidTotal += r.fillLayers.filter((v) => v.kind === 'transparentHitLayer').length
    childScrimTotal += r.childScrims.length
    inertTotal += r.inertPresses.length
    h4Glyph += r.h4.glyph.length
    h4Content += r.h4.content.length
    h4Scaled += r.h4.scaled.length
    if (r.h1.length || r.h2.length || r.h3.length || r.h5.length) perFile.set(rel, r)
  }
  const totalH1 = [...perFile.values()].reduce((s, r) => s + r.h1.length, 0)
  const totalH2 = [...perFile.values()].reduce((s, r) => s + r.h2.length, 0)
  const totalH3 = [...perFile.values()].reduce((s, r) => s + r.h3.length, 0)
  const totalH5 = [...perFile.values()].reduce((s, r) => s + r.h5.length, 0)

  if (!quiet) {
    console.log(
      `[check-rn-interaction-hygiene] 面=${FACE_LABEL[face]} | ${files.length} 文件 | 档位 ${minTap}(现读 ${GEO_REL}) | 命中尺寸<${minTap}: ${totalH1} 处 / ${perFile.size} 文件;无按压反馈: ${totalH2} 处;按压档位漂移(非 ${PRESSED_OPACITY}): ${totalH5} 处;滚动容器含输入框却没写 keyboardShouldPersistTaps: ${totalH3} 处(提交链绝对零容忍,2026-10-31 存量 34→0;闭标签配不平的候选不进这一维 ⇒ 落盲区不判红);盲区(静态判不了): ${blind} 处;关系统字号缩放: ${h4Content} 处内容文字 / ${h4Glyph} 处图标字形 / ${h4Scaled} 处已按倍率同比放大(只报数,两桶各有合法用途);只靠 hitSlop 过关的跨端源: ${slopOnlyTotal} 处(小程序腿无该机制,本门不判红、进普查);满屏可点面放过 ${fillLayerTotal} 处(absoluteFill 自闭合 ${fillAbsTotal} / 透明承接层 ${fillVoidTotal}) / 遮罩证据在唯一子元素上的 TWF 放过 ${childScrimTotal} 处 / 吞点击容器放过 ${inertTotal} 处(各档均带反向自检例,带视觉、真实动作或子树多于一枚的照判)`,
    )
    if (argv.includes('--list')) {
      for (const [rel, r] of perFile)
        for (const v of r.h1)
          console.log(`   H1 ${rel}:${v.line} <${v.tag}> ${v.size}(补 hitSlop 后实得 ${v.eff})`)
      for (const [rel, r] of perFile)
        for (const v of r.h2) console.log(`   H2 ${rel}:${v.line} <${v.tag}> 无按压反馈`)
      for (const [rel, r] of perFile)
        for (const v of r.h5) console.log(`   H5 ${rel}:${v.line} <${v.tag}> ${v.channel}=${v.value}(应 ${PRESSED_OPACITY})`)
      for (const [rel, r] of perFile)
        for (const v of r.h3)
          console.log(`   H3 ${rel}:${v.line} <${v.tag}> ${v.why} ⇒ 缺 keyboardShouldPersistTaps`)
    }
    const top = [...perFile.entries()]
      .sort((a, b) => b[1].h2.length + b[1].h1.length - (a[1].h2.length + a[1].h1.length))
      .slice(0, 8)
    for (const [rel, r] of top)
      console.log(
        `   ${String(r.h1.length + r.h2.length).padStart(4)} ${rel}(尺寸 ${r.h1.length} / 无反馈 ${r.h2.length})`,
      )
    if (undetermined > 0)
      console.error(
        `⚠️ ${undetermined} 个文件取不到 ${FACE_LABEL[face]} 内容 ⇒ 该维度未判定,不记绿`,
      )
  }

  if (face !== 'staged' && strict) {
    console.error(`❌ --strict 问责存量:${totalH1} 处命中尺寸不足 + ${totalH2} 处无按压反馈`)
    return 1
  }
  if (face !== 'staged') {
    console.log(
      'ℹ️ 全量档只报数(存量按 §12e 不做成恒红门);提交链口径见 --staged:按文件 HEAD 自身存量棘轮,只拦本次新增',
    )
    return undetermined > 0 ? 2 : 0
  }

  // staged 档:与 HEAD 面逐文件比,新增才红(锚点 = 该文件 HEAD 自身违规数,§0.5)
  let headTexts
  try {
    headTexts = catBatch(ROOT, files.map((r) => `HEAD:${r}`), {
      maxBuffer: 1 << 29,
      timeout: 180000,
    })
  } catch (e) {
    console.error(`❌ 无法判定(HEAD 面对账取不到):${e?.message ?? e}`)
    return 2
  }
  const added = []
  for (const [rel, r] of perFile) {
    const headText = headTexts.get(`HEAD:${rel}`) ?? null
    const base =
      headText === null
        ? { h1: [], h2: [], h3: [], h5: [], h4: { glyph: [], content: [], scaled: [] } }
        : scanText(headText, minTap, rel)
    // 判序委托给纯函数(自检钉它;主流程里再写一遍就是两份真相)
    for (const msg of stagedVerdict(rel, r, base)) added.push(msg)
  }
  if (added.length) {
    console.error(`❌ 本次把交互卫生问题加回来了 ${added.length} 项(存量只报数,新增即拦):`)
    for (const a of added.slice(0, 12)) console.error(`   ${a}`)
    console.error(
      `   改法:命中方块取档位 rnGeometry.tapBox(${minTap})(或给既有小图标补 hitSlop);` +
        '按压反馈用 onPressIn/onPressOut、children 函数形态 `{({ pressed })` 或 className `active:` 变体' +
        '(函数形态 style 会被 cssInterop 吃掉 —— 守门 131)。',
    )
    console.error(
      '   H4 改法:`style={[styles.x, scaleText(styles.x)]}`(它按唯一口倍率同比放大 fontSize 与 lineHeight,' +
        '倍率=1 时返回 {} ⇒ 默认观感零变化);图标字形(×/✓/emoji 坐在定宽盒里)不算内容文字,不判。',
    )
    console.error(
      '   H3 改法:给滚动容器(ScrollView/FlatList/SectionList/KeyboardAwareScrollView)补 ' +
        'keyboardShouldPersistTaps="handled" —— 默认 never 会让键盘弹起后的第一下点击只收键盘、' +
        '不触发按钮(小程序 rn-compat 不认这个 RN 原语,由该层显式取用白名单挡住,不会漏进 Taro prop)。',
    )
    console.error('   确属不该管(如纯装饰可点区):在行内写明原因并登记豁免,不要跳门。')
    return 1
  }
  console.log('✅ 提交链口径无新增')
  return undetermined > 0 ? 2 : 0
}

export const __test__ = {
  scanText,
  tierFromSource,
  topDims,
  tagRegion,
  styleTable,
  hasNativeFeedback,
  pressedOpacityDrift,
  PRESSED_OPACITY,
  isScrim,
  isTranslucentBlack,
  scrimByStyle,
  scrimTokenNames,
  setScrimTokens,
  isScrimToken,
  isFillLayer,
  scrimByChild,
  isFillEvidence,
  isInertPress,
  scanKeyboard,
  elementRange,
  scanFontLock,
  stagedVerdict,
  runSelfTest,
  SKIP_ENV,
  SRC_RELS,
  GEO_REL,
  TIER_KEY,
  GEO_FIXTURE,
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  try {
    process.exit(main())
  } catch (e) {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
