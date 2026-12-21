#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ============================================================
// packages/app(RN 共享屏)文字/图标 token 对比度审计(**常设只读尺子,未接提交链**)
// ============================================================
//
// 立因(现读,不是假想):2026-11-14 视觉治理批次里,"把 tertiary 全量换 secondary"
// 只换了 `color: tk.text.tertiary`(style 属性形态),漏了非 style 形态:
//   · 图标 prop        `<Search color={tk.text.tertiary} />`
//   · 输入占位符        `placeholderTextColor={tk.text.tertiary}`
//   · 未选中态          `inactiveColor={tk.text.tertiary}`
//   · 字型工厂参数      `textStyles.label(tk.text.tertiary)`
//   · 函数返回值        `return tk.text.tertiary`
//   · 骨架屏 tint      `tintColor={tk.text.tertiary}`
// 于是"残留 0"的计数自证成立,实际仍有 440 处 tertiary 图标压在浅底上(2.12–2.31)。
// 本尺子钉的是**消费面的每一处 token 取值**,不分它写在 style 还是 prop 里。
//
// ── 判据(唯一)。设计原则:只判"不需要知道上下文就能断定错"的那一类。 ──
//
// 前几版尝试"猜每一处配什么底"全部失败,产生大量假红(白字配黑 CTA 算成 1.09、
// `return tk.warning.amberLight` 返回一个浅底算成 1.02)。假红比漏检更贵 ——
// 它会逼人开始跳门(AGENTS.md §0.2)。所以这里改成**承载面穷举法**:
//
//   对每一处前景 token 取值,量它在该端**全部中性承载面**上的对比度
//   (浅:surface.bg / surface.card / surface.muted;深:同三档):
//     · 只要在**任意一个**承载面上达标 ⇒ 它"有可用位置",不判红(可能只是配错,交人工);
//     · 在**全部**承载面上都不达标 ⇒ 无争议的缺陷,判红 —— 因为无论它压在哪,
//       都不可能读清。这一条不需要知道它实际压在哪,因此零假红。
//
//   门槛:文字 4.5(WCAG AA)、图标/图形 3.0(WCAG 1.4.11 非文本对比)。
//
//   分工:
//     ① failures(确定缺陷,可机器修):全承载面皆不达标。
//     ② narrow(可用位置很窄,需人工确认):至少一面达标,但另有一面不达标。
//        —— 只报告不判红;它是"这处换过底就会坏"的预警,不是当下的错误。
//   底色族(surface.* / *light* / border.* / overlay.*)不当前景判。
//   反白族(ON-* / brand.ctaForeground / text.inverse …)本就是配特定底用的,单列待确认。
//
// 三态(§0.3):0 通过 / 1 有确定缺陷 / 2 未判定。取不到被审面、token 表解不出、
// **扫到 0 处 token 取值**(消费面消失 ⇒ 尺子成摆设)一律 exit 2,不记绿也不冒红。
//
// 用法:
//   node scripts/audit-app-text-contrast.mjs [--json out.json] [--verbose] [--strict]
//   node scripts/audit-app-text-contrast.mjs --self-test
//
// 注意:本脚本**只读**,不改任何文件,也不在提交链上(接线须满足守门 89 R4)。

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { relativeLuminance } from './lib/color-luminance.mjs'
import { selectFace, listFaceFiles, Undetermined } from './lib/face-reader.mjs'
import { blobsAtFace } from './lib/gate-body-provenance.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const SCAN_DIR = 'packages/app/src'
const SCAN_DIRS = ['packages/app/src', 'apps/mobile-rn/src']
const TOKENS_SRC = 'packages/design-tokens/src/rn-tokens.ts'
const PAIRS_SRC = 'scripts/data/contrast-token-pairs.json'

const AA_TEXT = 4.5
const AA_GRAPHIC = 3.0

/** 该端全部中性承载面(这四处是所有页面/卡片/输入井的底)。 */
const SURFACES = ['surface.bg', 'surface.card', 'surface.muted']

/** 反白族:本义是压在某品牌/状态底上的字或图,单列待确认,不参与承载面穷举。 */
export const INVERSE_FG = new Set([
  'brand.ctaForeground',
  'brand.foreground',
  'surface.onBrand',
  'text.inverse',
  'selection.foreground',
  'brandAccent.foreground',
  'error.onBg',
  'success.onGreen',
  'success.deepText',
  'warning.onAmber',
  'warning.amberText',
  'danger.deepText',
])

/** 底色族:它是"底"不是"字",即使写在 return / 变量里也不当前景判。 */
export function isBackgroundFamily(field) {
  // 反白族常挂在 surface.* 下(如 surface.onBrand),命名空间像底、语义却是字。
  if (/\.(?:onBrand|onGreen|onAmber|onBg|foreground|inverse)$/.test(field)) return false
  if (/^surface\.|^border\.|^overlay\.|^glass\./.test(field)) return true
  if (/(?:^|\.)(?:bg|card|muted|chrome|inputBg)$/.test(field)) return true
  const leaf = field.split('.').pop() || ''
  if (/lightest$|lighter$|light$|Light$/.test(leaf)) return true
  return false
}

export function isInverseFamily(field) {
  return INVERSE_FG.has(field)
}

// ───────────────────────── 纯判据(可被镜像测试 import,§22c)─────────────────────────

/** 把 CSS/TS 颜色字面量解成 [r,g,b,a];解不出返回 null(调用方按"未判定"处理)。 */
export function toRgba(v) {
  const s = String(v || '').trim()
  const hex6 = s.match(/^#([0-9a-f]{6})$/i)
  if (hex6) {
    const h = hex6[1]
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      1,
    ]
  }
  const hex3 = s.match(/^#([0-9a-f]{3})$/i)
  if (hex3) {
    const h = hex3[1]
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1]
  }
  const rgba = s.match(/^rgba?\(([^)]+)\)$/i)
  if (rgba) {
    const p = rgba[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map(Number)
    if (p.length >= 3 && p.slice(0, 3).every((n) => Number.isFinite(n))) {
      return [p[0], p[1], p[2], p.length >= 4 && Number.isFinite(p[3]) ? p[3] : 1]
    }
  }
  return null
}

const relLum = relativeLuminance

/** WCAG 相对亮度比;任一解不出 ⇒ null(不得当成 0,也不得当成通过)。 */
export function contrast(fg, bg) {
  if (!fg || !bg) return null
  const a = fg[3] === undefined ? 1 : fg[3]
  const base = a >= 1 ? fg : [0, 1, 2].map((i) => Math.round(a * fg[i] + (1 - a) * bg[i]))
  const L1 = relLum(base)
  const L2 = relLum(bg)
  return +((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2)
}

/**
 * 从 rn-tokens.ts 源码里抽出 `rnLightTokens` / `rnDarkTokens` 两个对象字面量的扁平色表。
 * 必须锚定 `export const <名字>` —— 文件前面还有 `interface RnThemeTokens` 的同名
 * 字段声明,裸 indexOf 会先命中类型声明,把形状当值解析(实测踩过:解出空表)。
 */
export function parseRnTokenTables(ts) {
  const grab = (marker) => {
    const decl = new RegExp(`export\\s+const\\s+${marker}\\b[^=]*=`)
    const dm = decl.exec(ts)
    if (!dm) return null
    const braceStart = ts.indexOf('{', dm.index + dm[0].length - 1)
    if (braceStart < 0) return null
    let depth = 0
    let end = -1
    for (let i = braceStart; i < ts.length; i += 1) {
      if (ts[i] === '{') depth += 1
      else if (ts[i] === '}') {
        depth -= 1
        if (depth === 0) {
          end = i
          break
        }
      }
    }
    if (end < 0) return null
    return ts.slice(braceStart, end + 1)
  }

  const flat = (block) => {
    const out = {}
    const parseObject = (src, pos, prefix) => {
      let i = pos + 1
      while (i < src.length) {
        while (i < src.length) {
          if (/\s/.test(src[i])) {
            i += 1
            continue
          }
          if (src[i] === '/' && src[i + 1] === '/') {
            while (i < src.length && src[i] !== '\n') i += 1
            continue
          }
          if (src[i] === '/' && src[i + 1] === '*') {
            i += 2
            while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1
            i += 2
            continue
          }
          break
        }
        if (i >= src.length) break
        if (src[i] === '}') {
          i += 1
          break
        }
        if (src[i] === ',') {
          i += 1
          continue
        }
        let key = null
        const q = src[i]
        if (q === '"' || q === "'") {
          const close = src.indexOf(q, i + 1)
          if (close < 0) break
          key = src.slice(i + 1, close)
          i = close + 1
        } else {
          const k = /^[A-Za-z_$][\w$]*/.exec(src.slice(i))
          if (!k) {
            i += 1
            continue
          }
          key = k[0]
          i += k[0].length
        }
        while (i < src.length && /\s/.test(src[i])) i += 1
        if (src[i] !== ':') continue
        i += 1
        while (i < src.length && /\s/.test(src[i])) i += 1
        const full = prefix ? `${prefix}.${key}` : key
        if (src[i] === '{') {
          i = parseObject(src, i, full).pos
        } else if (src[i] === '"' || src[i] === "'") {
          const close = src.indexOf(src[i], i + 1)
          if (close < 0) break
          const val = src.slice(i + 1, close)
          if (toRgba(val)) out[full] = val
          i = close + 1
        } else {
          let d = 0
          while (i < src.length) {
            if (src[i] === '{') d += 1
            else if (src[i] === '}') {
              if (d === 0) break
              d -= 1
            } else if (src[i] === ',' && d === 0) break
            i += 1
          }
        }
      }
      return { pos: i }
    }
    parseObject(block, 0, '')
    return out
  }

  const lightBlock = grab('rnLightTokens')
  const darkBlock = grab('rnDarkTokens')
  if (!lightBlock || !darkBlock) return null
  return { light: flat(lightBlock), dark: flat(darkBlock) }
}

/** 依据调用形态判定门槛:文字 4.5 / 图形 3.0。 */
export function thresholdFor(kind) {
  return kind === 'graphic' ? AA_GRAPHIC : AA_TEXT
}

/**
 * 在一行里定位 token 取值并归类形态。
 * 返回 [{ field, kind, offset }] —— kind: 'text' | 'graphic'
 */
export function extractTokenUses(line, fileHint, prevLine) {
  const out = []
  const re = /\b([A-Za-z_$][\w$]*)\.((?:[a-zA-Z][\w$]*)(?:\.[a-zA-Z][\w$]*)*)/g
  let m
  while ((m = re.exec(line))) {
    const prefix = m[1]
    const path = m[2]
    if (!/^(tk|tokens|baseTokens|rnTokens|rnDarkTokens|rnLightTokens|theme|colors)$/.test(prefix))
      continue
    if (
      !/^(text|surface|brand|brandAccent|success|danger|warning|error|border|vip|glass|selection|modelType|agentName|gray)\./.test(
        path,
      )
    )
      continue

    // 只看"这个 token 的键"本身:回溯到最近的 `键:` / `键=`,中间不许跨越逗号/分号
    // (否则会把同一行前一个键的形态套到当前取值上 —— 实测踩过)。
    const before = line.slice(Math.max(0, m.index - 80), m.index)
    const seg = before.slice(Math.max(before.lastIndexOf(','), before.lastIndexOf(';')) + 1)
    // 取值可能被包装:`withAlpha(<token>, 0.08)`、`` `${<token>}1A` ``、`{...cond ? a : b}`
    // 都要能穿透到真正的键上,否则会把"带 alpha 的底"当成纯前景色(实测踩过)。
    const wrapped = /(?:withAlpha|rgba?|hsla?)\(\s*$/.test(seg) || /`[^`]*\$\{\s*$/.test(seg)
    const segKey = wrapped
      ? (() => {
          const b = line.slice(0, Math.max(0, m.index))
          const w = b.lastIndexOf('(')
          const t = b.lastIndexOf('`')
          const cut = Math.max(w, t)
          return b.slice(Math.max(b.lastIndexOf(',', cut), b.lastIndexOf(';', cut)) + 1, cut)
        })()
      : seg
    const keyCtx = /([A-Za-z_$][\w$]*)\s*[:=]\s*\{?\s*(?:\([^)]*\)\s*=>\s*)?$/.exec(segKey)
    // 三元/嵌套对象:`backgroundColor: cond ? A : B` 里 A、B 都是"这个底色键"的候选值。
    // 段内只要出现过底色键,且本取值不与任何前景键相邻,就按"底"处理 —— 不猜具体分支。
    const bgKeyInSeg = /(?:backgroundColor|bgColor|bg|borderColor|trackColor|fill)\s*[:=]/.test(seg)
    const fgKeyInSeg =
      /(?:^|[^A-Za-z0-9_$])(?:color|placeholderTextColor|tintColor|inactiveColor|iconColor)\s*[:=](?![A-Za-z0-9_$])/.test(
        seg,
      ) && !/trackColor\s*=/.test(seg)
    const keyName = keyCtx ? keyCtx[1] : null

    // 底色位:显式底色键 / `xxxBg` 变量名 / withAlpha 包裹 —— 它在做"底",不当前景判。
    // 注意 `fill` 不是底色:lucide 的 `fill={...}` 是图形填充色(前景),`backgroundColor` 才是底。
    const varName = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=[^;]*$/.exec(seg)
    const targetIsBg = !!varName && /(?:Bg|Background)$/.test(varName[1])
    // 纯赋值行(`const X = tk.y` / `X: tk.y` 无其它修饰)是"别名定义",不是使用处;
    // 它的角色由引用处决定 —— 在定义处判红等于把"还没决定怎么用"当成"用错了"。
    const isBareAlias =
      /^\s*(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*[A-Za-z_$][\w$]*\.[A-Za-z_$.]+\s*$/.test(line)
    const keyIsBg =
      !!keyName &&
      (/^(bg|shadowColor|border|borderColor|backgroundColor|bgColor|trackColor|thumbColor)$/.test(
        keyName,
      ) ||
        /(?:Bg|Background)$/.test(keyName))
    // 容器型底色 prop:`trackColor={{ false, true }}` 里的两个分支都是轨道色,不是字
    const inContainerBgProp =
      /(?:trackColor|thumbColor|StyleSheet)\s*=\s*\{\{/.test(line) && /trackColor/.test(line)
    if (
      isBareAlias ||
      targetIsBg ||
      keyIsBg ||
      inContainerBgProp ||
      /withAlpha\s*\(\s*$/.test(seg) ||
      (bgKeyInSeg && !fgKeyInSeg)
    ) {
      out.push({ field: path, kind: 'bg', offset: m.index })
      continue
    }

    // 豁免项:装饰性渐变/光晕、二维码模块、第三方品牌色 —— 都不属 WCAG 文本与控件对比度射程
    const isDecorativeSvg = /(?:stopColor|stop-color|fill|stroke)\s*[=:]\s*\{?\s*$/.test(seg)
    const isDecorative =
      /pointerEvents\s*=\s*"none"/.test(line) ||
      /pointerEvents\s*=\s*"none"/.test(String(prevLine || ''))
    const isQrModule = (() => {
      if (!fileHint || !/qr/i.test(fileHint)) return false
      const tail = seg.trimEnd()
      return tail.endsWith(String.fromCharCode(123)) || tail.endsWith(String.fromCharCode(61))
    })()
    const isBrandColor = /\bbrandColor\s*[:=]/.test(seg)
    if (isDecorativeSvg || isDecorative || isQrModule || isBrandColor) {
      out.push({ field: path, kind: 'exempt', offset: m.index })
      continue
    }

    let kind = 'graphic'
    if (
      keyName === 'placeholderTextColor' ||
      keyName === 'inactiveColor' ||
      keyName === 'activeColor'
    )
      kind = 'text'
    else if (keyName === 'color') kind = /color\s*=?\s*\{\s*$/.test(seg) ? 'graphic' : 'text'
    else if (
      keyName &&
      /^(tintColor|iconColor|thumbColor|trackColor|inactiveTintColor)$/.test(keyName)
    )
      kind = 'graphic'
    else if (keyName && /^(text|label|title|subtitle|placeholder|message|hint)\w*$/i.test(keyName))
      kind = 'text'
    out.push({ field: path, kind, offset: m.index })
  }
  return out
}

/**
 * 值位置追踪:`return tk.x` / `const c = tk.x` 本身不含角色,角色由**调用点**决定。
 * 先在文件内建"函数名/变量名 → 是否只作底色用"的表,再据此判定:
 *   · 函数仅用于 `backgroundColor:` 之类 ⇒ 它的返回值是底,不当前景判;
 *   · 有任一处当前景出现 ⇒ 按前景判(宁可多判一次,也不放过真缺陷);
 *   · 找不到调用点 ⇒ 记 unknown,交人工(不猜)。
 * 这不是"猜底":依据是同一文件里可读的调用点,可复核。
 */
export function buildReturnRoleMap(src) {
  const lines = src.split(/\r?\n/)
  const declared = new Set()
  const aliases = new Map() // alias -> callee
  const fgUse = new Set()
  const bgUse = new Set()

  // 收集本文件里声明过的函数 / 变量名(它们的返回值角色由调用点决定)
  for (const line of lines) {
    const fn =
      /function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(line) ||
      /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^=]*=>/.exec(line)
    if (fn) declared.add(fn[1])
    // 间接赋值:`const dotColor = f(...)` —— 角色要看 dotColor 怎么用
    const alias = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*\(/.exec(line)
    if (alias) {
      aliases.set(alias[1], alias[2])
      declared.add(alias[1])
      declared.add(alias[2])
    }
  }

  const isDefinitionLine = (line) => line.includes('function ') || line.includes('=>')
  const BG_KEYS = ['backgroundColor', 'bgColor', 'bg', 'borderColor', 'fill']

  // 从某位置往前找所属的键:跳过成对括号,停在最近的 `键:` / `键=` 上。
  const ownerKeyOf = (line, idx) => {
    let depth = 0
    for (let i = idx - 1; i >= 0; i -= 1) {
      const ch = line[i]
      if (ch === ')' || ch === ']' || ch === '}') depth += 1
      else if (ch === '(' || ch === '[' || ch === '{') {
        if (depth > 0) depth -= 1
        else break
      } else if (depth === 0 && (ch === ':' || ch === '=')) {
        const left = line.slice(0, i)
        const m = /([A-Za-z_$][\w$]*)\s*$/.exec(left)
        return m ? m[1] : null
      }
    }
    return null
  }

  // 找调用点:纯字符串匹配,不构造正则
  const callIndexOf = (line, name) => {
    for (let p = line.indexOf(name); p >= 0; p = line.indexOf(name, p + 1)) {
      const beforeCh = p > 0 ? line[p - 1] : ' '
      if (/[A-Za-z0-9_$]/.test(beforeCh)) continue
      const after = line.slice(p + name.length).replace(/^\s+/, '')
      if (after.startsWith('(')) return p
    }
    return -1
  }

  // 向上找这个键所在多行语句的开头(最多回看 6 行),用于识别
  // `键: cond\n ? f(x)\n : g(x)` 这类多行三元 —— 单看当前行会误判成前景。
  const ownerKeyAcross = (idxLine, idx) => {
    const key = ownerKeyOf(lines[idxLine], idx)
    if (key) return key
    for (let back = 1; back <= 6 && idxLine - back >= 0; back += 1) {
      const m = /([A-Za-z_$][\w$]*)\s*:\s*[^;]*$/.exec(lines[idxLine - back])
      if (m && BG_KEYS.includes(m[1])) return m[1]
    }
    return null
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (isDefinitionLine(line)) continue
    for (const name of declared) {
      const idx = callIndexOf(line, name)
      if (idx < 0) continue
      // 别名本身被赋值的行不是"使用",它的角色由 alias 的后续用法决定
      const isAliasDefinition = [...aliases.keys()].some(
        (a) => new RegExp(`\\b${a}\\s*=`).test(line) && aliases.get(a) === name,
      )
      if (isAliasDefinition) continue
      const key = ownerKeyAcross(i, idx)
      // 别名 -> 实际被调函数
      const target = aliases.has(name) ? aliases.get(name) : name
      if (key && BG_KEYS.includes(key)) bgUse.add(target)
      else fgUse.add(target)
    }
  }

  const map = new Map()
  for (const name of declared) {
    if (aliases.has(name)) continue // 别名不单列,角色归到它指向的函数
    if (fgUse.has(name)) map.set(name, 'fg')
    else if (bgUse.has(name)) map.set(name, 'bg')
    else map.set(name, 'unknown')
  }
  return map
}
/**
 * 同族声明配对:`modelType.image` 与 `modelType.imageBg` 是**命名声明的**一对
 * (父级同名 + `Bg` 后缀),它的合法承载面就是那个 Bg,不是中性承载面。
 * 这不是"猜底":配对写在 token 表里,可核对;只在两侧都定义了颜色时才认。
 */
/**
 * 给定行号,向上找它所属的函数名(同文件内)。找不到返回 null(不猜)。
 * 用于判断 `return tk.x` 的返回值角色 —— 角色由调用点定,调用点归属由函数名连起来。
 */
export function enclosingFunctionOf(src, lineIndex) {
  const lines = src.split(/\r?\n/)
  for (let i = Math.min(lineIndex, lines.length - 1); i >= 0; i -= 1) {
    const line = lines[i]
    const fn = /function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(line)
    if (fn) return fn[1]
    const arrow =
      /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.exec(line)
    if (arrow) return arrow[1]
  }
  return null
}

export function declaredPairOf(field, light, dark) {
  const dot = field.lastIndexOf('.')
  if (dot < 0) return null
  const ns = field.slice(0, dot)
  const leaf = field.slice(dot + 1)
  if (/Bg$/.test(leaf)) return null
  const cand = `${ns}.${leaf}Bg`
  return light[cand] && dark[cand] ? cand : null
}

/**
 * 承载面穷举:返回 { allFail, someFail, values } —— values 是各承载面上的比值。
 * 只有"全部承载面都不达标"才 allFail(零假红)。
 */
export function judge(field, kind, light, dark, surfaces = SURFACES) {
  const th = thresholdFor(kind)
  const fgL = light[field]
  const fgD = dark[field]
  if (!fgL || !fgD) return { allFail: false, someFail: false, undetermined: true, values: {} }
  const values = {}
  let pass = 0
  let fail = 0
  let unknown = 0
  for (const s of surfaces) {
    const bgL = light[s]
    const bgD = dark[s]
    if (!bgL || !bgD) {
      unknown += 1
      continue
    }
    const cL = contrast(fgL, bgL)
    const cD = contrast(fgD, bgD)
    if (cL === null || cD === null) {
      unknown += 1
      continue
    }
    values[s] = { light: cL, dark: cD }
    // 该承载面分浅/深两档:两档都达标才算这个承载面通过
    if (cL >= th && cD >= th) pass += 1
    else fail += 1
  }
  if (!pass && !fail)
    return { allFail: false, someFail: false, undetermined: true, values, threshold: th }
  return {
    allFail: fail > 0 && pass === 0 && unknown === 0,
    someFail: fail > 0 && pass > 0,
    undetermined: false,
    values,
    threshold: th,
  }
}

// ───────────────────────── 采集 ─────────────────────────
// 采集改走 face-aware 枚举(listFaceFiles + blobsAtFace),不再裸遍历工作区目录树。

function run() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) return selfTest()
  const verbose = args.includes('--verbose')
  const strict = args.includes('--strict')
  const jsonIdx = args.indexOf('--json')
  const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : null

  // 判面层接线(守门 312):直跑按 face 读被审面(head/staged/worktree),不再是裸读工作区。
  const { face, error } = selectFace({
    staged: args.includes('--staged'),
    worktree: args.includes('--worktree'),
    def: 'worktree',
  })
  if (error) {
    console.error(`未判定:[contrast] ${error}`)
    process.exit(2)
  }

  let files
  try {
    files = listFaceFiles(ROOT, face, { paths: SCAN_DIRS })
      .filter((rel) => /\.(tsx?)$/.test(rel) && !/\.test\.tsx?$/.test(rel) && !/\.d\.ts$/.test(rel))
      .map((rel) => rel.replace(/\\/g, '/'))
  } catch (e) {
    console.error(`未判定: 枚举不到被审面 ${SCAN_DIRS.join(', ')}(${face}) —— ${e.message}`)
    process.exit(2)
  }
  if (!files.length) {
    console.error(
      `未判定: ${SCAN_DIRS.join(', ')}(${face}) 下枚举到 0 个源码文件(消费面消失 ⇒ 尺子成摆设)`,
    )
    process.exit(2)
  }

  let ts
  try {
    ts = blobsAtFace(ROOT, face, [TOKENS_SRC]).get(TOKENS_SRC)?.text
    if (ts === null || ts === undefined) throw new Undetermined(`${TOKENS_SRC} 不在 ${face} 面`)
  } catch (e) {
    console.error(`未判定: 取不到 token 源 ${TOKENS_SRC}(${face}) —— ${e.message}`)
    process.exit(2)
  }
  const tables = parseRnTokenTables(ts)
  if (!tables) {
    console.error(`未判定: ${TOKENS_SRC} 里解不出 rnLightTokens / rnDarkTokens`)
    process.exit(2)
  }
  const light = Object.fromEntries(Object.entries(tables.light).map(([k, v]) => [k, toRgba(v)]))
  const dark = Object.fromEntries(Object.entries(tables.dark).map(([k, v]) => [k, toRgba(v)]))
  for (const s of SURFACES) {
    if (!light[s] || !dark[s]) {
      console.error(`未判定: token 表里取不到承载面 ${s}`)
      process.exit(2)
    }
  }

  // 反白族配底合同:每个反白 token 唯一合法承载面,按这一对量,不再"待确认"。
  let pairText
  try {
    pairText = blobsAtFace(ROOT, face, [PAIRS_SRC]).get(PAIRS_SRC)?.text
    if (pairText === null || pairText === undefined)
      throw new Undetermined(`${PAIRS_SRC} 不在 ${face} 面`)
  } catch (e) {
    console.error(`未判定: 取不到反白配底合同 ${PAIRS_SRC}(${face}) —— ${e.message}`)
    process.exit(2)
  }
  let pairsJson
  try {
    pairsJson = JSON.parse(pairText)
  } catch {
    console.error(`未判定: ${PAIRS_SRC} 不是合法 JSON`)
    process.exit(2)
  }
  const pairs = new Map()
  for (const p of Array.isArray(pairsJson.pairs) ? pairsJson.pairs : []) {
    if (p && typeof p.fg === 'string' && typeof p.bg === 'string') pairs.set(p.fg, p)
  }
  if (pairs.size === 0) {
    console.error(`未判定: ${PAIRS_SRC} 里没有可用 pairs`)
    process.exit(2)
  }

  let scanned = 0
  const failures = []
  const narrow = []
  const inverse = []
  const inversePaired = []
  const undetermined = []
  const seen = new Set()

  for (const file of files) {
    const rel = file.replace(/\\/g, '/')
    let src
    try {
      src = blobsAtFace(ROOT, face, [rel]).get(rel)?.text
      if (src === null || src === undefined) throw new Undetermined(`${rel} 不在 ${face} 面`)
    } catch {
      undetermined.push({ file: rel, reason: 'read-failed' })
      continue
    }
    // 返回值用途追踪:`return tk.x` 的角色由调用点决定(底色还是前景)
    const returnRoles = buildReturnRoleMap(src)
    const srcLines = src.split(/\r?\n/)
    srcLines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return
      for (const u of extractTokenUses(line, rel, srcLines[i - 1])) {
        scanned += 1
        // 明暗三元分支(如 `dark ? tk.x : tk.y`)无法静态归一 ⇒ 如实标出交人工复核,
        // 不硬套一档(硬套会放假红,比漏检更贵,AGENTS.md §0.2)
        const themeBranchy = /(?:dark|isDark)\s*\?|colorScheme\s*===\s*'dark'/.test(line)
        // 若这处取值在  里,且所在函数全程只当底色用 ⇒ 它是底,不当前景判
        // 若这处在 `return tk.x` / 多行三元里,且所在函数全程只当底色用 ⇒ 它是底,不当前景判
        const retFn = enclosingFunctionOf(src, i)
        const returnsIt = /\breturn\b/.test(line) || /^\s*\?/.test(line) || /^\s*:/.test(line)
        if (returnsIt && retFn && returnRoles.get(retFn) === 'bg') continue
        const declared = declaredPairOf(u.field, light, dark)
        const rec = {
          file: rel,
          line: i + 1,
          field: u.field,
          kind: u.kind,
          themeBranch: themeBranchy,
          snippet: line.trim().slice(0, 150),
        }
        if (u.kind === 'bg' || u.kind === 'exempt' || isBackgroundFamily(u.field)) continue
        if (isInverseFamily(u.field)) {
          const pair = pairs.get(u.field)
          if (!pair) {
            inverse.push(rec)
            continue
          }
          const pj = judge(u.field, pair.kind === 'graphic' ? 'graphic' : 'text', light, dark, [
            pair.bg,
          ])
          const paired = { ...rec, pairBg: pair.bg, threshold: pj.threshold, surfaces: pj.values }
          if (pj.undetermined) {
            undetermined.push({ ...paired, reason: 'inverse-pair-unparseable' })
            continue
          }
          if (pj.allFail) {
            failures.push({ ...paired, reason: 'inverse-pair-fail' })
            continue
          }
          inversePaired.push(paired)
          continue
        }
        // 同族声明配对优先:该 token 的合法承载面就是它的 `*Bg` 兄弟档
        const j = declared
          ? judge(u.field, u.kind, light, dark, [declared])
          : judge(u.field, u.kind, light, dark)
        if (j.undetermined) {
          undetermined.push({ ...rec, reason: 'token-or-surface-unparseable' })
          continue
        }
        if (j.allFail) {
          const key = `${rel}:${i + 1}:${u.field}`
          if (seen.has(key)) continue
          seen.add(key)
          failures.push({ ...rec, threshold: j.threshold, surfaces: j.values })
        } else if (j.someFail) {
          narrow.push({ ...rec, threshold: j.threshold, surfaces: j.values })
        }
      }
    })
  }

  if (scanned === 0) {
    console.error(`未判定: ${SCAN_DIRS.join(', ')} 下枚举到 0 处 token 取值(尺子成摆设)`)
    process.exit(2)
  }

  const tally = (arr) =>
    arr.reduce((acc, f) => {
      acc[f.field] = (acc[f.field] || 0) + 1
      return acc
    }, {})
  const byField = tally(failures)
  const report = {
    scannedFiles: files.length,
    scannedUses: scanned,
    failures: failures.length,
    failuresByField: byField,
    narrowWarnings: narrow.length,
    inversePaired: inversePaired.length,
    inverseUnpaired: inverse.length,
    undetermined: undetermined.length,
    surfaces: SURFACES,
    thresholds: { text: AA_TEXT, graphic: AA_GRAPHIC },
  }

  console.log('=== packages/app 文字/图标 token 对比度审计(承载面穷举法) ===')
  console.log(`源码文件: ${report.scannedFiles}    token 取值: ${report.scannedUses}`)
  console.log(`承载面: ${SURFACES.join(' / ')} 门槛: 文字 ${AA_TEXT} / 图形 ${AA_GRAPHIC}`)
  console.log('')
  console.log(`① 确定缺陷(全部承载面皆不达标): ${failures.length}`)
  console.log(`② 窄位预警(部分承载面不达标,需人工确认): ${narrow.length}`)
  console.log(
    `   反白族已按配合底配对: ${inversePaired.length}    未配对: ${inverse.length}    未判定: ${undetermined.length}`,
  )

  if (failures.length) {
    console.log('\n--- ① 确定缺陷 按 token ---')
    Object.entries(byField)
      .sort((a, b) => b[1] - a[1])
      .forEach(([k, v]) => console.log(`  ${k.padEnd(24)} ${v}`))
    console.log('\n--- ① 明细 ---')
    const sorted = [...failures].sort((a, b) => {
      const wa = Math.min(...Object.values(a.surfaces).map((s) => Math.min(s.light, s.dark)))
      const wb = Math.min(...Object.values(b.surfaces).map((s) => Math.min(s.light, s.dark)))
      return wa - wb
    })
    sorted.slice(0, verbose ? sorted.length : 40).forEach((f) => {
      const vals = Object.entries(f.surfaces)
        .map(([s, v]) => `${s.split('.')[1]}:L${v.light}/D${v.dark}`)
        .join(' ')
      console.log(`  ${f.file}:${f.line}  ${f.field} (${f.kind}, 阈值 ${f.threshold})`)
      console.log(`      ${vals}`)
      console.log(`      ${f.snippet}`)
    })
    if (!verbose && failures.length > 40)
      console.log(`  ... 其余 ${failures.length - 40} 条加 --verbose 或看 --json`)
  } else {
    console.log('\n① 无确定缺陷。')
  }

  if (narrow.length) {
    console.log('\n--- ② 窄位预警 按 token(前 20) ---')
    Object.entries(tally(narrow))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .forEach(([k, v]) => console.log(`  ${k.padEnd(24)} ${v}`))
  }

  if (jsonOut) {
    writeFileSync(
      resolve(ROOT, jsonOut),
      JSON.stringify({ report, failures, narrow, inverse, inversePaired, undetermined }, null, 2),
      'utf8',
    )
    console.log(`\nJSON: ${jsonOut}`)
  }

  if (failures.length || (strict && (narrow.length || inverse.length))) process.exit(1)
  process.exit(0)
}

// ───────────────────────── 自检 ─────────────────────────

function selfTest() {
  const t = (name, cond) => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
    if (!cond) process.exitCode = 1
  }
  t('tertiary(#A3A3A3) on #F5F5F5 < 3.0', contrast(toRgba('#A3A3A3'), toRgba('#F5F5F5')) < 3)
  t('secondary(#666666) on #F5F5F5 >= 4.5', contrast(toRgba('#666666'), toRgba('#F5F5F5')) >= 4.5)
  t('unparseable color -> null contrast', contrast(toRgba('not-a-color'), toRgba('#fff')) === null)
  t('graphic 3.0 < text 4.5', thresholdFor('graphic') === 3 && thresholdFor('text') === 4.5)
  t('white on black CTA = 21:1 (not 1.09)', contrast(toRgba('#FFFFFF'), toRgba('#000000')) === 21)

  // 形态识别:非 style 形态必须被扫到
  t(
    'icon prop color={} -> graphic',
    extractTokenUses('  <Search color={tk.text.tertiary} />').some(
      (u) => u.field === 'text.tertiary' && u.kind === 'graphic',
    ),
  )
  t(
    'placeholderTextColor -> text',
    extractTokenUses('  placeholderTextColor={tk.text.tertiary}').some(
      (u) => u.field === 'text.tertiary' && u.kind === 'text',
    ),
  )
  t(
    'style color: -> text',
    extractTokenUses('  color: tk.text.tertiary,').some(
      (u) => u.field === 'text.tertiary' && u.kind === 'text',
    ),
  )
  t(
    'bg: arrow still captured',
    extractTokenUses('    bg: (tk) => tk.warning.light,').some((u) => u.field === 'warning.light'),
  )

  // 语义分族
  t('warning.amberLight is background family', isBackgroundFamily('warning.amberLight'))
  t('surface.light is background family', isBackgroundFamily('surface.light'))
  t('success.lightest is background family', isBackgroundFamily('success.lightest'))
  t('text.secondary is NOT background family', !isBackgroundFamily('text.secondary'))
  t('brand.ctaForeground is inverse family', isInverseFamily('brand.ctaForeground'))

  const realTs = readFileSync(resolve(ROOT, TOKENS_SRC), 'utf8')
  const real = parseRnTokenTables(realTs)
  const R = {
    light: Object.fromEntries(Object.entries(real.light).map(([k, v]) => [k, toRgba(v)])),
    dark: Object.fromEntries(Object.entries(real.dark).map(([k, v]) => [k, toRgba(v)])),
  }
  t('parses real rn-tokens.ts (light non-empty)', Object.keys(real.light).length > 40)
  t('does not mistake type declaration for value', real.light['surface.bg'] === '#F5F5F5')

  // 判据的关键反证(两条都得成立,否则就是假红/漏检)
  const jt = judge('text.tertiary', 'graphic', R.light, R.dark)
  t('tertiary fails on ALL surfaces (confirmed defect)', jt.allFail === true)
  const js = judge('text.secondary', 'text', R.light, R.dark)
  t(
    'secondary passes on ALL surfaces (not a defect)',
    js.allFail === false && js.someFail === false,
  )
  const jg = judge('vip.gold', 'graphic', R.light, R.dark)
  t('vip.gold fails all light surfaces (real 1.29 defect)', jg.allFail === true)

  if (!process.exitCode) console.log('\n全部自检通过。')
  process.exit(process.exitCode || 0)
}

/**
 * 供镜像测试 import 的判据出口(§22c:测试只准 import,不许复制任何色值/阈值/正则)。
 */
export const __test__ = {
  toRgba,
  contrast,
  parseRnTokenTables,
  thresholdFor,
  extractTokenUses,
  judge,
  declaredPairOf,
  buildReturnRoleMap,
  enclosingFunctionOf,
  isBackgroundFamily,
  isInverseFamily,
  SURFACES,
  AA_TEXT,
  AA_GRAPHIC,
  SCAN_DIR,
  SCAN_DIRS,
  TOKENS_SRC,
  PAIRS_SRC,
  INVERSE_FG,
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
