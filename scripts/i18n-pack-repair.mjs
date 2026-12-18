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
    rows.push({ rel, state: 'ok' })
    continue
  }
  if (ONLY_CHECK) {
    rows.push({ rel, state: 'broken', detail: markerCount ? `${markerCount} 处冲突标记` : parseError })
    continue
  }

  const { blocks, truncated } = findBlocks(lines)
  const parentText = gitTry(['show', `HEAD:${rel}`])
  const parentKeys = (() => {
    if (parentText == null) return null
    try {
      return Object.keys(flatten(JSON.parse(stripBom(parentText))))
    } catch {
      return null
    }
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
  const lost = parentKeys ? parentKeys.filter((k) => !keys.includes(k)) : []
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
  process.exit(0)
}
if (broken.every((r) => r.state === 'fixable')) {
  console.log(`\n共 ${broken.length} 个可自动修好；加 --write 落盘（直接改，不留备份）后再跑一遍 --check 复核。`)
  process.exit(0)
}
console.log(`\n共 ${broken.length} 个有问题，其中 ${broken.filter((r) => r.state === 'unrepairable').length} 个需人工按提示合并。`)
process.exit(1)
