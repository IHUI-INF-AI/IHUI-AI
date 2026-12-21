// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * design-token-blocks.mjs — `packages/design-tokens/src/styles/tokens.css` 的取块/取值**唯一实现**。
 *
 * 为什么要有这个文件(2026-09-25 立,全部由实测逼出):同一个"从 tokens.css 读 --color-* 真值"的动作
 * 原本写了两份,而且**判据不同形** ——
 *   - 守门 `scripts/check-rn-global-css-sync.mjs` 合并**所有** `@theme` + `:root` 块,但**不剥注释**;
 *     小程序那道 `scripts/check-miniapp-tokens-sync.mjs` 剥了(见其 :55-57)。同一判据两处不同形,
 *     正是本仓反复记录的成因(注释被当数据这一族已咬过两次:R6 的 `bg-muted/40` 假用量)。
 *   - 生成器 `scripts/sync-rn-global-css.mjs` 用 `/@theme\s*\{([\s\S]*?)\}/` 只取**首个非贪婪**块,
 *     漏掉 tokens.css 第 326/341/407… 行的后续 `:root` 块 —— 里面正是 `--color-*-rgb` 三元组
 *     (alpha 通道,守门 93 R6 要求每档必备)。实测:接上提交链跑一次,这 3 行被"同步"删除。
 *
 * 所以:读源只能经本文件;生成器与守门共用一份实现。两处各写一遍 = 其中一遍必然腐烂。
 */

/** 平衡括号取出某个选择器的**全部**块(按文档顺序,后者覆盖前者)。 */
import { stripBlockComments } from './scan-utils.mjs'
export function extractAllBlocks(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{`, 'g')
  const blocks = []
  let m
  while ((m = re.exec(css)) !== null) {
    const openAt = m.index + m[0].length
    let i = openAt
    let depth = 1
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth++
      else if (css[i] === '}') depth--
      i++
    }
    blocks.push(css.slice(openAt, i - 1))
    re.lastIndex = i
  }
  return blocks
}

/** 删掉块注释。注释里的 `--xxx: 说明文字` 会被变量正则当成真值,必须先处理。 */
export function stripComments(text) {
  return stripBlockComments(text)
}

/**
 * 把块注释**等长替换**成空格(换行保留),得到与原文下标一一对应的遮罩文本。
 *
 * 为什么等长而不是删:原位写回必须按命中下标切原文(值会跨行,例如 `linear-gradient(` 分多行),
 * 删注释会让下标错位。而**行级**正则根本看不见跨行声明 —— 2026-09-25 实测:那 6 个渐变档每次同步
 * 都被判成"本文件尚缺"再补一遍,幂等破功、块越写越长。遮罩 + 按 `;` 边界扫是唯一同时满足
 * "看得见跨行声明 / 不把注释当数据"的取法。
 */
export function maskComments(text) {
  let out = ''
  let inComment = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (!inComment && c === '/' && text[i + 1] === '*') {
      inComment = true
      out += '  '
      i++
      continue
    }
    if (inComment) {
      if (c === '*' && text[i + 1] === '/') {
        inComment = false
        out += '  '
        i++
        continue
      }
      out += c === '\n' ? '\n' : ' '
      continue
    }
    out += c
  }
  return out
}

/** 从块正文抽 `--xxx: value` 声明,返回 `[{ name, value }]`(值内空白归一,按出现顺序)。 */
export function collectDecls(blockText) {
  const out = []
  const re = /(--[\w-]+)\s*:\s*([^;]+);/g
  for (const match of stripComments(blockText).matchAll(re))
    out.push({ name: match[1], value: match[2].replace(/\s+/g, ' ').trim() })
  return out
}

/**
 * 按选择器集合合并出"该档案的最终真值表"(Map,同名后者覆盖前者)。
 * 用法:light = `['@theme', ':root']`,dark = `['.dark']`。
 * 必须**全量合并所有同名块**并保留文档顺序,否则后续 `:root` 块(含 `--color-*-rgb` 三元组、
 * 透明度色板、业务品牌色)会被整段漏掉。
 */
export function collectVars(css, selectors) {
  const map = new Map()
  for (const sel of selectors)
    for (const block of extractAllBlocks(css, sel))
      for (const d of collectDecls(block)) map.set(d.name, d)
  return map
}

/**
 * tokens.css 的明暗两档真值表(light / dark)。
 *
 * 「light 取 @theme + :root、dark 取 .dark 并叠加 light」这条口径在扩展同步器与
 * 小程序 chrome 同步器各抄过一份(逐字相同):两份各改各的,一边补上 :root 块、
 * 另一边没补,同一份 tokens.css 就会在两个端产出不同的底色(本仓已在
 * ":root 后续块漏并 light 档"上翻过车)。口径只留这里,消费方直接 import。
 */
export function sourceTables(tokensCssText) {
  const asValues = (m) => new Map([...m].map(([k, d]) => [k, d.value]))
  const light = asValues(collectVars(tokensCssText, ['@theme', ':root']))
  return { light, dark: new Map([...light, ...asValues(collectVars(tokensCssText, ['.dark']))]) }
}

/**
 * design-token **档名**判据:7 类前缀 color / radius / chart / font / animate / z / shadow。
 * `--radius` 可无后缀也可有后缀(`radius[\w-]*`),其余 6 类要求前缀后再有后缀。
 *
 * 为什么这一格也必须只有一份(2026-10-17 由守门 `check-miniapp-taro-design-tokens.mjs` 收口搬入):
 *   同一条"什么算 design-token"的正则此前逐字抄在 `check-design-tokens-sync.mjs` 与
 *   `check-miniapp-taro-design-tokens.mjs` 两处 —— 两份常量当时相等靠的是人工比对,
 *   而 §0.6 记过的形态正是"第二份必然漂移":一处扩了 `--ease-*` 档,另一处就把新档读成
 *   "非 token 档、不参与比对",门仍然绿。搬进本文件后第三处不得再加。
 *   **残余(如实登记,不在本次收口范围内)**:`scripts/check-design-tokens-sync.mjs` 仍持有
 *   自己那份同名常量,收它 import 本出口是那道的票,不是本门体的。
 *
 * 与 `collectVars` 的分工:`collectVars` 回答"块里有哪些声明"(全部 `--*`),本出口回答
 * "其中哪些属于 design-token 族",所以调用方是**先取声明再筛档名**,不是各写一份块解析。
 * @param {string} name 声明名(如 `--color-bg`、`--radius-md`)
 * @returns {boolean}
 */
const DESIGN_TOKEN_NAME_RE =
  /^--(?:radius[\w-]*|color-[\w-]+|chart-[\w-]+|font-[\w-]+|animate-[\w-]+|z-[\w-]+|shadow-[\w-]+)$/

export function isDesignTokenVarName(name) {
  return DESIGN_TOKEN_NAME_RE.test(String(name ?? ''))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 从 tokens.css @theme 块提取所有变量名(任意 --* 变量名,非仅 --color-*)。 */
export function extractThemeVarNames(css) {
  const tm = css.match(/@theme\s*\{([\s\S]*?)\}/)
  if (!tm) return new Set()
  const names = new Set()
  const re = /(--[\w-]+)\s*:/g
  let m
  while ((m = re.exec(tm[1])) !== null) names.add(m[1])
  return names
}

/** 从任意文本提取所有 CSS 变量名(去重,保持出现顺序)。 */
export function extractVarNames(text) {
  const names = new Set()
  const re = /(--[\w-]+)\s*:/g
  let m
  while ((m = re.exec(text)) !== null) names.add(m[1])
  return [...names]
}

/** 从 tokens.css 顶层选择器块中取原始块（check-design-tokens-sync / check-web-tokens-sync 共用）。 */
export function findTopLevelBlocks(css, selectors) {
  const blocks = []
  /** @type {{ type: string, name?: string, selector?: string }[]} */
  const stack = []
  let i = 0
  let line = 1
  while (i < css.length) {
    const ch = css[i]
    if (ch === '\n') {
      line++
      i++
      continue
    }
    // 跳过块注释 /* ... */
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      if (end === -1) break
      for (let k = i; k < end + 2; k++) if (css[k] === '\n') line++
      i = end + 2
      continue
    }
    // @at-rule 处理(@media / @layer / @container 等)
    if (ch === '@') {
      const m = css.slice(i).match(/^@(\w[\w-]*)/)
      if (m) {
        let j = i + m[0].length
        while (j < css.length && css[j] !== '{' && css[j] !== ';') {
          if (css[j] === '\n') line++
          if (css[j] === '/' && css[j + 1] === '*') {
            const end = css.indexOf('*/', j + 2)
            if (end === -1) {
              j = css.length
              break
            }
            for (let k = j; k < end + 2; k++) if (css[k] === '\n') line++
            j = end + 2
            continue
          }
          j++
        }
        if (css[j] === '{') {
          stack.push({ type: 'at-rule', name: m[1] })
          i = j + 1
          continue
        }
        if (css[j] === ';') {
          i = j + 1
          continue
        }
        i = j
        continue
      }
    }
    // 选择器块开始 {
    if (ch === '{') {
      let k = i - 1
      while (k >= 0 && /\s/.test(css[k])) k--
      const selEnd = k + 1
      while (k >= 0) {
        if (css[k] === '}' || css[k] === '{' || css[k] === ';') break
        if (css[k] === '/' && css[k - 1] === '*') {
          k -= 2
          while (k >= 0 && !(css[k] === '/' && css[k + 1] === '*')) k--
          k--
          continue
        }
        k--
      }
      const selector = css.slice(k + 1, selEnd).trim()
      const inAtRule = stack.some((s) => s.type === 'at-rule')
      if (!inAtRule && selectors.includes(selector)) {
        const bs = i + 1
        let bd = 1,
          be = bs
        const bl = line
        while (be < css.length && bd > 0) {
          if (css[be] === '/' && css[be + 1] === '*') {
            const end = css.indexOf('*/', be + 2)
            be = end === -1 ? css.length : end + 2
            continue
          }
          if (css[be] === '{') bd++
          else if (css[be] === '}') bd--
          else if (css[be] === '\n') line++
          be++
        }
        blocks.push({ selector, content: css.slice(bs, be - 1), line: bl })
      }
      stack.push({ type: 'block', selector })
      i++
      continue
    }
    if (ch === '}') {
      stack.pop()
      i++
      continue
    }
    i++
  }
  return blocks
}

/** 按选择器取原始块（不锚定行首；check-design-tokens-sync / check-cross-end-tokens 共用）。 */
export function extractSelectorBlocks(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(escaped + '\\s*\\{', 'g')
  const blocks = []
  let m
  while ((m = re.exec(css)) !== null) {
    let i = m.index + m[0].length
    let depth = 1
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth++
      else if (css[i] === '}') depth--
      i++
    }
    blocks.push(css.slice(m.index + m[0].length, i - 1))
    re.lastIndex = i
  }
  return blocks
}
