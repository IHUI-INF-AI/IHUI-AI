#!/usr/bin/env node
/**
 * i18n 语言包自愈（2026-12-18 立，配套守门 70c）
 *
 * 治的是什么：合并/整文件写回把 git 冲突标记（`<<<<<<<` / `=======` / `>>>>>>>`）
 * 当内容提交后，语言包不再是合法 JSON —— 前端取文案失败，界面整批回显键名。
 * 手工修一次要「剥标记 → 合并两侧 → 核对一个键都没少」三步，本脚本把这三步定死：
 *
 *   策略 A（保原格式）：只删标记行，再修结构上的孤行逗号 / 重复逗号 / 尾逗号，然后解析。
 *   策略 B（重排兜底）：把每个冲突块换成占位成员解析，两侧成员深合并回填，再整份序列化。
 *                      只有 A 失败才走 B —— 它的代价是整文件缩进重排（内容不变）。
 *
 * 每次修完都会**对 HEAD 父版做丢键核对**并打印：一个键都没少才叫修好。
 *
 * 用法：
 *   node scripts/i18n-pack-repair.mjs            # 只体检，不落盘（默认）
 *   node scripts/i18n-pack-repair.mjs --write    # 真修（直接改文件，不留备份）
 *   node scripts/i18n-pack-repair.mjs --check    # 只判结构（等价于守门 70c 全量档）
 *   node scripts/i18n-pack-repair.mjs --dedupe --write
 *                                                # 同层同名重复键去重（保留首次；键集不变才写）
 *   node scripts/i18n-pack-repair.mjs --parity   # 只报「五语言键集差」，不写
 *
 * 出口：0 全部可解析（无需修 / 已修好）/ 1 仍有包修不好（附人工线索）/ 2 取材失败
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MESSAGES_DIR = join(ROOT, 'packages/i18n/messages')
const WRITE = process.argv.includes('--write')
const ONLY_CHECK = process.argv.includes('--check')
const DEDUPE = process.argv.includes('--dedupe')
const PARITY = process.argv.includes('--parity')
const MARKER_RE = /^(?:<{7}|={7}|>{7})/
const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)

const gitTry = (args) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch {
    return null
  }
}

function listPacks() {
  const out = []
  for (const end of readdirSync(MESSAGES_DIR)) {
    const dir = join(MESSAGES_DIR, end)
    if (!statSync(dir).isDirectory()) continue
    for (const name of readdirSync(dir)) if (name.endsWith('.json')) out.push(`packages/i18n/messages/${end}/${name}`)
  }
  return out.sort()
}

const flatten = (o, prefix = '', acc = {}) => {
  for (const k of Object.keys(o)) {
    const v = o[k]
    const np = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, np, acc)
    else acc[np] = v
  }
  return acc
}

const deepMerge = (a, b) => {
  const out = { ...a }
  for (const k of Object.keys(b)) {
    const av = out[k]
    const bv = b[k]
    if (av && bv && typeof av === 'object' && typeof bv === 'object' && !Array.isArray(av) && !Array.isArray(bv)) {
      out[k] = deepMerge(av, bv)
    } else if (!(k in out)) {
      out[k] = bv
    }
    // 同键且一侧是标量:保留先到的（ours/HEAD 侧），下面统一报出来
  }
  return out
}

/** 找出全部冲突块（行号区间 + 两侧原文行）。 */
function findBlocks(lines) {
  const blocks = []
  for (let i = 0; i < lines.length; i++) {
    if (!/^<{7}/.test(lines[i])) continue
    let mid = -1
    let end = -1
    for (let j = i + 1; j < lines.length; j++) {
      if (mid < 0 && /^={7}\s*$/.test(lines[j])) mid = j
      if (/^>{7}/.test(lines[j])) {
        end = j
        break
      }
    }
    if (mid < 0 || end < 0) return { blocks, truncated: true }
    blocks.push({ start: i, mid, end, ours: lines.slice(i + 1, mid), theirs: lines.slice(mid + 1, end) })
    i = end
  }
  return { blocks, truncated: false }
}

/** 策略 A1：只删标记行 —— 大多数冲突（一侧为空、两侧成员各自合法）到这一步就够，原格式不动。 */
function stripMarkers(lines) {
  return lines.filter((l) => !MARKER_RE.test(l)).join('\n')
}

/** 策略 A2：删标记行后再修**结构**逗号（只认整行逗号与行尾逗号，绝不碰字符串值内部）。
 *  2026-12-18 教训：早一版在此处用全局正则压 `,,` —— 把文案里的 CSV 示例
 *  （`testuser1,pass123,...,,Test1`）也压成了单逗号,修好的包安静地少了 28 个字符。
 *  逗号修补必须是行级、且判据只在引号之外可见的位置（行首整逗号 / 行尾逗号紧跟 `}`）。 */
function stripMarkersAndPatch(lines) {
  const out = []
  for (const line of lines) {
    if (MARKER_RE.test(line)) continue
    if (line.trim() === ',') {
      // 孤行逗号：挂到上一个非空行末尾（它本来就是那个成员的分隔符）
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i].trim() === '') continue
        if (!out[i].replace(/\s+$/, '').endsWith(',')) out[i] = out[i].replace(/\s+$/, '') + ','
        break
      }
      continue
    }
    out.push(line)
  }
  for (let i = 0; i < out.length; i++) {
    if (!/^[ \t]*,[ \t]*$/.test(out[i])) continue
    out.splice(i--, 1) // 纯逗号行已并入上一行
  }
  for (let i = 0; i < out.length; i++) {
    if (!/,[ \t]*$/.test(out[i])) continue
    let j = i + 1
    while (j < out.length && out[j].trim() === '') j++
    if (j < out.length && /^\}/.test(out[j].trim())) out[i] = out[i].replace(/,[ \t]*$/, '')
  }
  // 两侧各留成员但接缝缺逗号（`"a": 1` 紧跟 `"b": 2`）：只在「下一行以成员名开头」时补。
  // 判据只认行首引号 —— 数组元素、嵌套对象开头一律不碰，避免把结构改坏。
  for (let i = 0; i < out.length; i++) {
    const t = out[i].trim()
    if (!t || /,$/.test(t) || /[{[]$/.test(t)) continue
    let j = i + 1
    while (j < out.length && out[j].trim() === '') j++
    if (j >= out.length) continue
    const next = out[j].trim()
    if (!/^"/.test(next)) continue
    if (/^(?:\}|])/.test(t)) continue
    out[i] = out[i].replace(/\s+$/, '') + ','
  }
  return out.join('\n')
}

/** 策略 B：冲突块两侧成员解析后深合并，整份重排。 */
function strategyRebuild(lines, blocks) {
  // 逐段拼接：块之间保留原文，块位置放占位成员
  const segments = []
  let cursor = 0
  blocks.forEach((b, idx) => {
    segments.push({ text: lines.slice(cursor, b.start).join('\n') })
    segments.push({ block: idx })
    cursor = b.end + 1
  })
  segments.push({ text: lines.slice(cursor).join('\n') })

  const members = blocks.map((b) => {
    const parseMembers = (arr) => {
      const body = arr.join('\n').trim().replace(/,\s*$/, '')
      return body ? JSON.parse('{' + body + '}') : {}
    }
    return deepMerge(parseMembers(b.ours), parseMembers(b.theirs))
  })

  let rebuilt = ''
  for (const seg of segments) {
    if (seg.block === undefined) {
      rebuilt += seg.text
      continue
    }
    const base = rebuilt.split('\n').pop() || ''
    const indent = /^\s*/.exec(base)[0]
    // 块前必须有分隔逗号（块占对象成员位）
    const trimmed = rebuilt.replace(/\s+$/, '')
    if (trimmed && !/[{[,:]$/.test(trimmed)) rebuilt = trimmed + ','
    rebuilt += `\n${indent}"__IHUI_MERGE_${seg.block}__": null`
    if (seg.text || true) rebuilt += '\n'
  }
  const holder = JSON.parse(stripBom(rebuilt))
  blocks.forEach((_, idx) => {
    const key = `__IHUI_MERGE_${idx}__`
    const merged = members[idx]
    if (key in holder) delete holder[key]
    for (const k of Object.keys(merged)) holder[k] = k in holder ? holder[k] : merged[k]
  })
  return JSON.stringify(holder, null, 2) + '\n'
}

/** 对象作用域去重：同层同名键只留首次；数组元素内不碰（那里同名是合法的）。
 *  2026-12-18 教训：早一版用「缩进 → 全局集合」，把不同命名空间里同名的键（retry/title…）
 *  当重复删掉，一次错误波及全库；现在按「栈」限定作用域，并用「可见键集不变」自证。 */
function dedupeText(text) {
  const lines = text.split('\n')
  const out = []
  const stack = []
  let arrDepth = 0
  let removed = 0
  for (const line of lines) {
    const t = line.trim()
    const ind = /^\s*/.exec(line)[0].length
    if (arrDepth === 0 && /^[}\]]/.test(t)) {
      while (stack.length && stack[stack.length - 1].indent >= ind) stack.pop()
    }
    const m = arrDepth === 0 ? /^(\s*)"((?:[^"\\]|\\.)+)"\s*:/.exec(line) : null
    if (m) {
      const key = m[2]
      while (stack.length && stack[stack.length - 1].indent > ind) stack.pop()
      if (!stack.length || stack[stack.length - 1].indent < ind) stack.push({ indent: ind, keys: new Set() })
      const top = stack[stack.length - 1]
      if (top.keys.has(key)) {
        removed += 1
        continue
      }
      top.keys.add(key)
    }
    if (/\[/.test(line) && !/\]/.test(line)) arrDepth += 1
    if (arrDepth > 0 && /^\s*\]/.test(line)) arrDepth -= 1
    out.push(line)
  }
  for (let i = 0; i < out.length; i++) {
    if (!/,[ \t]*$/.test(out[i])) continue
    let j = i + 1
    while (j < out.length && out[j].trim() === '') j++
    if (j < out.length && /^[}\]]/.test(out[j].trim())) out[i] = out[i].replace(/,[ \t]*$/, '')
  }
  return { text: out.join('\n'), removed }
}

const packs = listPacks()
const rows = []

for (const rel of packs) {
  const raw = readFileSync(join(ROOT, rel), 'utf8')
  const text = stripBom(raw)
  const lines = text.split('\n')
  const markerCount = lines.filter((l) => MARKER_RE.test(l)).length

  let ok = false
  let parseError = ''
  try {
    const obj = JSON.parse(text)
    ok = obj !== null && typeof obj === 'object' && !Array.isArray(obj)
    if (!ok) parseError = '顶层不是对象'
  } catch (e) {
    parseError = String(e.message).split('\n')[0]
  }

  if (ok && raw === text && markerCount === 0) {
    if (DEDUPE) {
      const d = dedupeText(text)
      if (d.removed > 0) {
        const beforeKeys = Object.keys(flatten(JSON.parse(text))).sort().join('\n')
        const afterKeys = Object.keys(flatten(JSON.parse(d.text))).sort().join('\n')
        if (beforeKeys !== afterKeys) {
          rows.push({ rel, state: 'unrepairable', detail: '去重会改变可见键集，已拒绝写入' })
          continue
        }
        if (WRITE) writeFileSync(join(ROOT, rel), d.text, 'utf8')
        rows.push({ rel, state: WRITE ? 'fixed' : 'fixable', how: `去重 ${d.removed} 行(键集不变)` })
        continue
      }
    }
    rows.push({ rel, state: 'ok' })
    continue
  }
  if (ONLY_CHECK) {
    rows.push({ rel, state: 'broken', detail: markerCount ? `${markerCount} 处冲突标记` : parseError })
    continue
  }

  const { blocks, truncated } = findBlocks(lines)
  // 丢键核对的基线：优先 HEAD:<file>；HEAD 本身就已坏（本次事故就是这样：
  // 上一枚提交把冲突块当内容提交，之后所有人都以它为父版）时，向上回溯到
  // 最近一个**可解析**的祖先 —— 否则基线不可解析 ⇒ 无从核对 ⇒ 修好也可能静默少键。
  const parentKeys = (() => {
    const revs = ['HEAD']
    const list = gitTry(['rev-list', '--max-count=12', 'HEAD'])
    if (list) for (const line of list.split('\n')) if (line.trim()) revs.push(line.trim())
    for (const rev of revs) {
      const t = gitTry(['show', `${rev}:${rel}`])
      if (t == null) continue
      try {
        const obj = JSON.parse(stripBom(t))
        return { keys: Object.keys(flatten(obj)), from: rev === 'HEAD' ? 'HEAD' : rev.slice(0, 10) }
      } catch {
        continue
      }
    }
    return null
  })()

  const attempts = []
  let repaired = null
  // A1: 只删标记行（保原格式；一侧为空 / 两侧成员各自完整时的正解）
  if (markerCount > 0) {
    const cand = stripMarkers(lines)
    try {
      JSON.parse(stripBom(cand))
      repaired = { text: cand, how: 'A1 删标记行(保留原格式)' }
    } catch (e) {
      attempts.push(`A1 失败:${String(e.message).split('\n')[0]}`)
    }
  }
  // A2: 删标记行 + 行级结构逗号修补（仍保原格式）
  if (!repaired && markerCount > 0) {
    const cand = stripMarkersAndPatch(lines)
    try {
      JSON.parse(stripBom(cand))
      repaired = { text: cand, how: 'A2 删标记行+结构逗号修补(保留原格式)' }
    } catch (e) {
      attempts.push(`A2 失败:${String(e.message).split('\n')[0]}`)
    }
  }
  // B: 两侧成员合并后重排（A 都不成时兜底）
  if (!repaired && markerCount > 0 && blocks.length > 0 && !truncated) {
    try {
      repaired = { text: strategyRebuild(lines, blocks), how: 'B 两侧成员合并(整份重排)' }
    } catch (e) {
      attempts.push(`B 失败:${String(e.message).split('\n')[0]}`)
    }
  }

  if (!repaired) {
    rows.push({
      rel,
      state: 'unrepairable',
      detail: parseError || '结构不可解析',
      hints: [
        markerCount ? `冲突块 ${blocks.length} 个${truncated ? '（有块缺 ======= 或 >>>>>>>，需人工）' : ''}` : '',
        ...attempts,
      ].filter(Boolean),
    })
    continue
  }

  const obj = JSON.parse(stripBom(repaired.text))
  const keys = Object.keys(flatten(obj))
  const lost = parentKeys ? parentKeys.keys.filter((k) => !keys.includes(k)) : []
  // 硬保护(2026-12-18):修完比父版少键 ⇒ 说明这次「修复」会吃掉内容,一律不落盘,
  // 交人工看。宁可报「修不好」,也不许安静地少几个键(端上就是回显键名)。
  if (lost.length) {
    rows.push({
      rel,
      state: 'unrepairable',
      detail: `修复会丢 ${lost.length} 键,已拒绝写入`,
      hints: [
        `方式候选:${repaired.how}`,
        `丢失键:${lost.slice(0, 10).join(', ')}${lost.length > 10 ? ' …' : ''}`,
        '多半是冲突两侧键名不同(theirs 侧改名/挪位),需人工看两侧原文再决定保留哪个键名',
      ],
    })
    continue
  }
  if (WRITE) writeFileSync(join(ROOT, rel), repaired.text, 'utf8')
  rows.push({
    rel,
    state: WRITE ? 'fixed' : 'fixable',
    how: repaired.how,
    keys: keys.length,
    lost,
  })
}

const broken = rows.filter((r) => r.state !== 'ok')
for (const r of rows) {
  if (r.state === 'ok') continue
  const head = r.state === 'fixed' ? '🔧 已修' : r.state === 'fixable' ? '🩹 可修(未落盘)' : r.state === 'broken' ? '❌ 损坏' : '❌ 修不好'
  console.log(`${head} ${r.rel}`)
  if (r.detail) console.log(`     ${r.detail}`)
  if (r.how) console.log(`     方式:${r.how}；键 ${r.keys} 个`)
  if (r.lost && r.lost.length) {
    console.log(`     ⚠ 相对 HEAD 少 ${r.lost.length} 键(可能两侧键名不同,需确认):${r.lost.slice(0, 8).join(', ')}${r.lost.length > 8 ? ' …' : ''}`)
  }
  for (const h of r.hints ?? []) console.log(`     · ${h}`)
}

if (!broken.length) {
  console.log(`✅ 全部 ${rows.length} 个语言包结构完整`)
} else if (broken.every((r) => r.state === 'fixable')) {
  console.log(`\n共 ${broken.length} 个可自动修好；加 --write 落盘（直接改，不留备份）后再跑一遍 --check 复核。`)
} else {
  console.log(
    `\n共 ${broken.length} 个有问题，其中 ${broken.filter((r) => r.state === 'unrepairable').length} 个需人工按提示合并。`,
  )
}

// ─── --parity：五语言键集差（只报不写）──────────────────────────────────────
// 事故之后最容易留下的尾巴是「一侧补了键、另一侧没跟上」—— 端上表现是那一条文案
// 回显键名。这里把「并集 − 各语言」逐条点名，精确到键，可直接照着补。
if (PARITY) {
  const byEnd = new Map()
  for (const rel of packs) {
    const m = /^packages\/i18n\/messages\/([^/]+)\/([^/]+)\.json$/.exec(rel)
    if (!m) continue
    const [, end, locale] = m
    if (!byEnd.has(end)) byEnd.set(end, new Map())
    try {
      byEnd.get(end).set(locale, Object.keys(flatten(JSON.parse(readFileSync(join(ROOT, rel), 'utf8')))))
    } catch {
      byEnd.get(end).set(locale, null)
    }
  }
  let gaps = 0
  for (const [end, map] of byEnd) {
    const union = new Set()
    for (const keys of map.values()) if (keys) for (const k of keys) union.add(k)
    for (const [locale, keys] of map) {
      if (!keys) {
        console.log(`❌ [${end}] ${locale}.json 不可解析，跳过比对`)
        gaps += 1
        continue
      }
      const miss = [...union].filter((k) => !keys.includes(k))
      if (miss.length) {
        gaps += miss.length
        console.log(`⚠ [${end}] ${locale} 缺 ${miss.length} 键:${miss.slice(0, 10).join(', ')}${miss.length > 10 ? ' …' : ''}`)
      }
    }
  }
  if (gaps === 0) console.log('✅ parity:各端五语言键集齐平')
}

process.exit(broken.some((r) => r.state === 'unrepairable' || r.state === 'broken') ? 1 : 0)
