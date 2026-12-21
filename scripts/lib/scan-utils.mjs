// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门脚本共用的小工具 —— 只放「多个门逐字同体、且语义确凿」的那几个。
 *
 * 抽出来的起因：`scripts/check-*.mjs` 里有 4 个 shared-screen-* 门各写一份
 * `listFiles`（递归列 .tsx、跳过测试文件），另有 2 组共 4 个门各写一份
 * `stripComments`（一组只剥块注释、一组连行注释一起剥）。
 *
 * 与 face-reader 的分工：face-reader 管「按被审面取内容」，这里管「在已取到的文本上
 * 做纯字符串预处理」。两者都不含业务判据 —— 判据必须留在各自的门里，否则改一处就
 * 影响一片门，比重复更危险。
 */

import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import {
  Undetermined,
  fetchTextsFace,
  gitRaw,
  listFaceFiles,
  listFacePathsFor,
  readContentsOf,
  readFace as readFaceShared,
  readFaceMap,
  readFacePairs,
  readFaceStrict,
  revTextsOf,
  selectFace,
} from './face-reader.mjs'

/**
 * 递归列出目录下的 `.tsx` 文件（绝对路径），跳过 `.test.` 文件。
 *
 * 只认 `.tsx`：这 4 个门判的都是「屏幕组件的可访问性/焦点/文本框」，`.ts` 里没有 JSX 结构。
 */
export function listTsxFiles(dir) {
  const out = []
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of names) {
    const full = join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      out.push(...listTsxFiles(full))
      continue
    }
    if (!/\.tsx$/.test(name) || /\.test\./.test(name)) continue
    out.push(full)
  }
  return out
}

/** 只剥 `/* … *\/` 块注释，保留行注释与字符串原样。 */
export function stripBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '')
}

/** 把块注释替换成等长空白(保留换行与行号)。 */
export function maskBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
}

/** 统一未判定/异常文本(Undetermined 只取人话,其他取栈或字面量)。 */
export function describeScanError(e) {
  return e instanceof Undetermined ? e.message : (e?.stack ?? String(e))
}

/** 剥块注释与 `//` 行注释（行注释只剥行首起算的整行，不碰 `http://` 这类字符串内的双斜杠）。 */
export function stripLineAndBlockComments(text) {
  return stripBlockComments(text).replace(/(^|\n)\s*\/\/[^\n]*/g, '$1')
}
/**
 * 从参数数组解析 `--root` / `--root=<dir>`，返回 { root, error }。
 *
 * error 非空即参数不合法（缺值 / 以 - 开头），调用方应 exit 2 而不是静默回落默认根。
 * root 为 null 且 error 为 null 表示"没给 --root"，由调用方用自己的默认根。
 */
export function resolveRootArgFromList(list) {
  const eq = list.find((a) => a.startsWith('--root='))
  if (eq !== undefined) {
    const v = eq.slice('--root='.length)
    return v ? { root: resolve(v), error: null } : { root: null, error: '--root= 缺目录值' }
  }
  const i = list.indexOf('--root')
  if (i < 0) return { root: null, error: null }
  const v = list[i + 1]
  if (!v || v.startsWith('-')) return { root: null, error: '--root 必须带目录值' }
  return { root: resolve(v), error: null }
}

/**
 * 在若干源码根下按面枚举 .ts/.tsx 文件（跳过 node_modules 与点开头目录）。
 *
 * face：worktree 读磁盘、staged 读索引、其余读 HEAD 树。返回仓库相对路径（正斜杠）。
 * 与 listTsxFiles 的区别：本函数吃「多个根 + 两种扩展名」，且按面取材。
 */
export function listScopedSourceFiles(root, rels, face) {
  const scoped = (p) => rels.some((r) => p.startsWith(`${r}/`)) && /\.(tsx|ts)$/.test(p)
  if (face === 'worktree') {
    const prefix = root.split(sep).join('/').length + 1
    const out = []
    const walk = (dir) => {
      for (const e of readdirSync(dir)) {
        if (e === 'node_modules' || e.startsWith('.')) continue
        const full = join(dir, e)
        if (statSync(full).isDirectory()) walk(full)
        else if (/\.(tsx|ts)$/.test(full)) out.push(full.split(sep).join('/').slice(prefix))
      }
    }
    for (const r of rels) if (existsSync(join(root, r))) walk(join(root, r))
    return out.filter(scoped)
  }
  const args =
    face === 'staged'
      ? ['diff', '--cached', '--name-only', '--diff-filter=ACM', '--', ...rels]
      : ['ls-tree', '-r', '--name-only', 'HEAD', '--', ...rels]
  return gitRaw(args, root)
    .split('\n')
    .map((s) => s.trim())
    .filter(scoped)
}

/**
 * 从 `src[start]` 起的那个 JSX 开标签,读到它的收尾 `>` 为止 —— 唯一的「JSX 标签跨度」读法。
 *
 * 跳过引号里的内容(属性值里的 `>` 不算收尾),并按花括号深度配平(表达式里的 `>` 也不算),
 * 因此 `<Foo bar={a > b ? 1 : 2}>` 与 `<Foo title="a>b">` 都能正确断在真正的标签末尾。
 *
 * 返回 `{ tag, end }`:`tag` 含首尾尖括号,`end` 是收尾 `>` 的**下一个**下标;
 * 扫到源码结尾都没闭合 ⇒ `null`(调用方按"这段不是标签"处理,不要当空标签)。
 *
 * 五个 shared-screen-* 门与它们的修复器各抄了一份逐字相同的实现,2026-12-15 收成这一处:
 * 五份副本一旦漂开,同一条屏幕源码会被一个门判过、被另一个门判红。
 */
export function readJsxTag(src, start) {
  let quote = null
  let depth = 0
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i]
    if (quote) {
      if (ch === quote && src[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') depth -= 1
    else if (ch === '>' && depth === 0) return { tag: src.slice(start, i + 1), end: i + 1 }
  }
  return null
}

/**
 * **调用括号跨度**:从 `openIdx` 处的 `(` 起,按「跳过字符串字面量 + 括号配平」读回整段调用原文。
 * 未配平(源码被截断 / 正在编辑)时返回剩余全文而**不抛** —— 抛了会把"这一份源码不完整"
 * 升级成整门 exit 2,而截断文件里那句调用多半仍带着它的参数,交给判据逐处判即可。
 *
 * 立因(2026-12-15,§0.6):check-git-read-timeout 与 check-git-stdio-discipline 各写一份,
 * 两份唯一差别是这行注释(实测函数体除注释外逐字相同)。
 */
/** 读取 JSX 开标签原文；找不到返回 null。 */
export function readJsxTagText(src, start) {
  return readJsxTag(src, start)?.tag ?? null
}

export function readCallSpan(src, openIdx) {
  let depth = 0
  let str = null
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i]
    if (str) {
      if (c === '\\') i++
      else if (c === str) str = null
      continue
    }
    if (c === "'" || c === '"' || c === '`') str = c
    else if (c === '(') depth++
    else if (c === ')') {
      depth--
      if (depth === 0) return src.slice(openIdx, i + 1)
    }
  }
  return src.slice(openIdx)
}

/**
 * 判「这条存在性判断之后、同一个块里有没有执行动作」(缩进回到同级 `}` 前找)。
 *
 * 立因(2026-12-15,§0.6):check-credential-presence-bypass 与 check-csrf-exemption-shape
 * 各写一份 enforcementFollows,函数体逐字同体,差别只在各自的 ENFORCE_RE —— 所以正则由调用方传。
 * @param {string[]} lines
 * @param {number} idx 判断所在行号
 * @param {RegExp} enforceRe 「后面算执行」的正则
 */
export function enforcementFollows(lines, idx, enforceRe) {
  const indent = lines[idx].search(/\S/)
  for (let i = idx + 1; i < lines.length && i <= idx + 80; i++) {
    const line = lines[i]
    if (line.trim() === '') continue
    const cur = line.search(/\S/)
    if (cur >= 0 && cur <= indent && /^\}/.test(line.trim())) {
      return enforceRe.test(lines.slice(idx + 1, i).join('\n'))
    }
  }
}

/**
 * 递归收集目录下的源码文件(`.tsx/.ts/.jsx/.js`),跳过 `node_modules`/`__tests__`/`__snapshots__`。
 *
 * 立因(2026-12-15,§0.6):check-shared-screen-raw-colors 与 check-shared-screen-static-theme-colors
 * 各写一份 collectSourceFiles,逐字同体。
 */
export function collectSourceFiles(root) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '__tests__' || name === '__snapshots__') continue
      const abs = join(dir, name)
      const stat = statSync(abs)
      if (stat.isDirectory()) walk(abs)
      else if (/\.(tsx?|jsx?)$/.test(name)) out.push(abs)
    }
  }
  walk(root)
  return out
}

/**
 * 按取材面列一组目录下的 `.tsx/.ts/.css`(跳过测试文件),返回 `{ files, reason }`。
 *
 * 立因(2026-12-15,§0.6):check-miniapp-style-tiers 与 check-web-rn-style-tiers
 * 各写一份 listFiles,逐字同体(差别只是在场的 ROOT/FACE 常量)。
 * @param {string} root
 * @param {'head'|'staged'} face
 * @param {string[]} dirs
 */
export function listTierFiles(root, face, dirs) {
  const out = []
  for (const d of dirs) {
    let text
    try {
      text = String(
        face === 'staged'
          ? gitRaw(['ls-files', '-s', '--', d], root)
          : gitRaw(['ls-tree', '-r', '--name-only', 'HEAD', '--', d], root),
      )
    } catch {
      return { files: null, reason: `${d} 目录清单取不到(${face} 面)` }
    }
    for (const l of text.split('\n')) {
      // --staged 走索引:`<mode> <oid> <stage>\t<path>`;--head 走树:整行即路径
      const p = face === 'staged' ? l.split('\t').pop() : l
      if (!p || !/\.(tsx|ts|css)$/.test(p)) continue
      if (/\.test\.|\/tests?\//.test(p)) continue
      out.push(p)
    }
  }
  return { files: out, reason: null }
}

/**
 * 读 `--root=<路径>` 旗标:给了就 resolve,没给回落到调用方的仓根。
 *
 * 立因(2026-12-15,§0.6):check-generator-resource-release / check-live-doc-duplicates /
 * check-plan-dup-pointer-ratchet / check-plan-row-length 四份逐字同体(差别只是各自的 ROOT)。
 */
export function pickRootArg(argv, fallbackRoot) {
  const a = argv.find((x) => x.startsWith('--root='))
  return a ? resolve(String(a).split('=').slice(1).join('=')) : fallbackRoot
}

/**
 * 从一处调用/条件表达式的左括号起,读到配平的右括号,返回条件原文与结束位置。
 *
 * 立因(2026-12-15,§0.6):check-credential-presence-bypass 与 check-csrf-exemption-shape
 * 各写一份,逐字同体。最多看 30 行;`structure` 是可选的「已遮罩字符串」行表,
 * 用来避免把字符串里的括号算进配平。未配平返回 null。
 */
export function readCondition(lines, openLine, openCol, structure = null) {
  let depth = 0
  let text = ''
  let first = true
  for (let i = openLine; i < lines.length && i < openLine + 30; i++) {
    const line = lines[i]
    const sLine = structure ? (structure[i] ?? '') : line
    for (let j = i === openLine ? openCol : 0; j < line.length; j++) {
      const ch = line[j]
      const sCh = sLine[j] ?? ch
      if (sCh === '(') depth++
      else if (sCh === ')') {
        depth--
        if (depth === 0) return { cond: text, endLine: i, endCol: j }
      }
      if (first && ch === '(') {
        first = false
        continue
      }
      text += ch
    }
    if (depth > 0) text += '\n'
  }
  return null
}

/**
 * 解析一条 import 子句(`a, { b as c }`)里的绑定名(取 `as` 后、忽略 `type` 与 `* as`)。
 *
 * 立因(2026-12-15,§0.6):check-registry-layer-drift 与 web-adopt-shared-screen 各写一份,
 * 逐字同体。
 */
export function importedNames(clause) {
  const out = []
  const raw = String(clause ?? '').trim()
  const braced = raw.match(/\{([\s\S]*)\}/)
  if (braced) {
    for (const part of braced[1].split(',')) {
      const seg = part.trim()
      if (!seg) continue
      const name = seg
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)
        .pop()
        ?.trim()
      if (name) out.push(name)
    }
  }
  const head = raw
    .replace(/\{[\s\S]*\}/, '')
    .replace(/,/g, ' ')
    .trim()
  for (const seg of head.split(/\s+/)) {
    const name = seg.split(/\s+as\s+/).pop()
    if (name && name !== '' && !name.startsWith('*')) out.push(name)
  }
  return out
}

/**
 * **注释遮罩**:把块注释与行注释按等长空格覆盖(不删除、不动下标),
 * 让后续扫描既不误判注释里的代码,又能保持字符偏移与原始行号。
 *
 * 立因(2026-12-15,§0.6):check-shared-screen-a11y / check-shared-screen-focus /
 * check-top50-screen-a11y / fix-shared-screen-a11y-roles 四份逐字同体。
 * 注意与 stripLineAndBlockComments(真删)不同 —— 要保偏移的地方只能用这一份。
 */
export function maskComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length))
    .replace(/(^|[^\:])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length))
}
/**
 * **行号二分**:给定字符下标与「每行起始下标表」,返回它所在的行号(0 基)。
 *
 * 立因(2026-12-15,§0.6):check-rn-ui-single-source 里同一段 `lineOf` 在 9 个函数里各写一遍,
 * check-gate-presence-exemption 再写一遍 —— 10 份逐字同体。行表由调用方提供(它是扫描上下文的
 * 一部分,不该在工具里重算),所以签名带第二个参数而不是闭包捕获。
 */
export function lineOf(idx, lineStarts) {
  let lo = 0
  let hi = lineStarts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (lineStarts[mid] <= idx) lo = mid
    else hi = mid - 1
  }
  return lo
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 命令行面旗标解析唯一出口:--staged / --worktree 互斥,缺省 head。 */
/** 面旗解析并抛未判定:调用方需要 `face` 字符串且两面同给直接判死时使用(不吞 error)。 */
export function faceFromArgvOrUndetermined(argv, UndeterminedCtor) {
  const picked = faceFromArgvOf(argv, { def: 'head' })
  if (picked.error) throw new UndeterminedCtor(picked.error)
  return picked.face
}

/** 面选择包装(对象形态):两面旗同给返回 undetermined,供只需对象结果的调用方复用。 */
export function pickFaceFlags(staged, worktree) {
  const picked = selectFace({ staged, worktree })
  if (picked.error) return { face: null, undetermined: true, reason: picked.error }
  return { face: picked.face, undetermined: false, reason: '' }
}

export function faceFromArgvOf(argv, { def = 'head' } = {}) {
  return selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def,
  })
}

/** 剥块注释与行注释(保留非行首双斜杠,如 URL),源码预处理共用。 */
export function stripJsCommentsKeepUrl(src) {
  return String(src)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
}

/** 把块注释与整行行注释替换成空格,保留行列位置。 */
export function blankJsComments(src) {
  const blank = (s) => s.replace(/[^\n]/g, ' ')
  return String(src)
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/^[ \t]*\/\/[^\n]*$/gm, blank)
}

/** 简易剥注释(先去行注释再去块注释),供只需粗略纯代码视图的场景。 */
export function stripJsCommentsLoose(text) {
  return String(text)
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
}

/** 合并审计范围选择:远端可解析取 remote..HEAD;无远端退化 HEAD;远端解析失败返回 null(调用方须退有界+去重)。 */
export function chooseCommitRange({ remote, exists }) {
  if (!remote) return 'HEAD'
  if (!exists) return null
  return `${remote}..HEAD`
}

/** 面旗解析:默认 head 面(统一导出,避免各门重复包装 faceFromArgvOf)。 */
export function faceFromArgvHead(argv) {
  return faceFromArgvOf(argv, { def: 'head' })
}

/** 面旗解析:非法组合抛入调用方给定的 Undetermined 构造器。 */
export function faceFromArgvUndetermined(argv, UndeterminedCtor = Undetermined) {
  return faceFromArgvOrUndetermined(argv, UndeterminedCtor)
}

/** 暂存面无射程内文件时回退全量判定;显式点名文件或暂存面有候选则绝不已回退。 */
export function shouldRetreatToHead({ face, hasOnlyFiles, stagedInScopeCount }) {
  return face === 'staged' && !hasOnlyFiles && stagedInScopeCount === 0
}

/** 去除 TS/JS 块注释与行注释(保留非冒号前缀字符,避免误伤 http://)。 */
export function stripTsComments(text) {
  return stripBlockComments(text).replace(/(^|[^:])\/\/.*$/gm, '$1')
}

/** 剥掉单行里的 // 行注释。 */
export function stripLineComment(line) {
  const idx = line.indexOf('//')
  return idx >= 0 ? line.slice(0, idx) : line
}


/** 构造按根目录与选项绑定的 gitRaw 读取器(读取器返回 args,cwd=root)。 */
export function makeGitRaw(root, opts = {}) {
  return (args, cwd = root) => gitRaw(args, cwd, opts)
}

/** 构造按默认根与选项绑定的面清单读取器(只接受 face)。 */
export function makeFacePathLister(root, opts = {}) {
  return (face) => listFacePathsFor(root, face, opts)
}

/** 构造带射程过滤的面文件清单读取器。 */
export function makeScopedFaceLister(timeout, filterFn) {
  return (root, face) => listFaceFiles(root, face, { timeout }).filter(filterFn)
}

/** 构造接收 (root, face, paths) 的读面包装器(超时统一绑定)。 */
export function makeFaceReader(timeout) {
  return (root, face, paths) => readFaceShared(root, paths, face, { timeout })
}

/** 构造绑定默认根与超时的读面包装器(形参 (paths, face))。 */
export function makeRootFaceReader(root, timeout) {
  return (paths, face) => readFaceShared(root, paths, face, { timeout })
}

/** 构造带 maxBuffer 选项的严格读面包装器(形参 (root, face, rels))。 */
export function makeStrictFaceReader(opts) {
  return (root, face, rels) => readFaceStrict(root, face, rels, opts)
}

/** 大文件整读入口(4MB×256 = 1GiB 上限),供 i18n 等全量读面场景共用。 */
export const readFaceBig = makeStrictFaceReader({ maxBuffer: 1 << 28 })

/** 构造按面读路径对内容的包装器(形参 (root, face, files))。 */
export function makePairFaceReader(timeout) {
  return (root, face, files) => readFacePairs(root, face, files, timeout)
}

/** 构造绑定根与源码目录清单的 listFiles 读取器(形参 (face))。 */
export function makeRootScopedLister(root, rels) {
  return (face) => listScopedSourceFiles(root, rels, face)
}

/** 构造接收 (root, face) 且带路径过滤选项的面清单读取器。 */
export function makeFacePathListerWithOpts(opts) {
  return (root, face) => listFacePathsFor(root, face, opts)
}

/** 构造按固定文件值表整读的读面入口(形参 (root, face))。 */
export function makeContentsReader(files, opts) {
  const rels = Object.values(files)
  return (root, face) => readContentsOf(root, face, rels, opts)
}

/** 构造接收 (root, paths, face) 的 faceMap 读取器(超时/缓冲统一绑定)。 */
export function makeFaceMapReader(opts) {
  return (root, paths, face) => readFaceMap(root, face, paths, opts)
}

/** 构造绑定根/被审面/前缀的文本批量读取器(形参 (paths))。 */
export function makeFaceTextFetcher(root, face, prefix) {
  return (paths) => fetchTextsFace(root, face, paths, prefix)
}

/** 共享屏模块判定(RN 共享包或 apps 共享壳路径)。 */
export function isSharedAppSpec(spec) {
  return spec.startsWith('@ihui/rn-app') || spec.startsWith('packages/app/src')
}

/** 构造按修订面批取正文的读取器(固定 root 与超时)。 */
export function makeRevTextsReader(root, timeout) {
  return (rev, files) => revTextsOf(root, rev, files, { timeout })
}

export { jsStringLiteral } from './js-comment-strip.mjs'
