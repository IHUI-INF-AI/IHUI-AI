// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI Super App 验收判据（AGENTS.md §0b 第 5 条的可执行化，2026-12-03 立）。
 *
 * 为什么要有这一层：§0b 写的是「新页面/新功能必须回答它让 AI 多做了什么，答不上来 = 方向错误」，
 * 但「回答」此前只活在口头与散文里 —— 同一句话可以被一句「已接入 AI」糊过去。本层把回答拆成
 * 五个可逐条点名的子节（对应 §0b 前四条 + 结论一条），缺哪个、哪个字数不够，都直接点名。
 *
 * 判据数据在 `scripts/data/ai-super-app-acceptance.json`（单一真相源）：问句、关键词、最小字数
 * 改那一份，模板与守门自动同口径。本文件只做解析与判定，零 git / 零网络 / 零进程。
 *
 * 三态语义（遵循 §0.3）：
 *   - ok:false + issues       → 判红（哪一问缺了/太短，逐条列出）
 *   - ok:true + exempt:true   → 合规豁免（「不适用 + ≥N 字理由」才成立）
 *   - 抛错/读不到             → 由调用方折成 exit 2「未判定」，不得冒充绿
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SPEC_PATH = path.join(HERE, '..', 'data', 'ai-super-app-acceptance.json')

/** 读判据数据（唯一真相源）。调用方拿不到就让它抛，不回落内置副本。 */
export function loadSpec() {
  return JSON.parse(readFileSync(SPEC_PATH, 'utf8'))
}

/** 去掉 markdown 修饰与 HTML 注释，压成单行；标题匹配与字数统计共用同一把尺。 */
export function normalizeText(text) {
  return String(text ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/[#>*_`[\]()|~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 按字符（而非字节/UTF-16 码元）计数，中文与 emoji 都算 1 个字。 */
export function countChars(text) {
  return Array.from(normalizeText(text)).length
}

function splitLines(md) {
  return String(md ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
}

/**
 * 抽「## <section>」段：返回 { title, intro, subs }。
 * subs = [{ title, body }]，按 ### 切分；找不到该 H2 返回 null。
 */
export function extractSection(md, spec) {
  const lines = splitLines(md)
  let start = -1
  for (let i = 0; i < lines.length; i++) {
    const m = /^##\s+(.+?)\s*$/.exec(lines[i])
    if (m && normalizeText(m[1]).includes(spec.section)) {
      start = i
      break
    }
  }
  if (start < 0) return null

  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) {
      end = i
      break
    }
  }

  const title = /^##\s+(.+?)\s*$/.exec(lines[start])[1]
  const bodyLines = lines.slice(start + 1, end)
  const subs = []
  const intro = []
  let cur = null
  for (const line of bodyLines) {
    const h3 = /^###\s+(.+?)\s*$/.exec(line)
    if (h3) {
      if (cur) subs.push(cur)
      cur = { title: h3[1], body: [] }
      continue
    }
    if (cur) cur.body.push(line)
    else intro.push(line)
  }
  if (cur) subs.push(cur)

  return {
    title,
    intro: intro.join('\n'),
    subs: subs.map((s) => ({ title: s.title, body: s.body.join('\n') })),
  }
}

/**
 * 判一份交付报告。
 * @returns {{ok:boolean, marked:boolean, exempt:boolean, exemptReason:string, issues:Array, answers:Object, sectionFound:boolean}}
 */
export function judgeReport(md, spec = loadSpec()) {
  const text = String(md ?? '')
  const marked = text.includes(`<!-- ${spec.marker} -->`)
  const issues = []

  if (!marked) {
    issues.push({
      id: 'marker',
      title: '验收标记',
      reason: `缺少 <!-- ${spec.marker} --> 标记（模板见 docs/templates/delivery-report.md）`,
    })
  }

  const section = extractSection(text, spec)
  if (!section) {
    issues.push({
      id: 'section',
      title: spec.section,
      reason: `缺少「## ${spec.section}」段（模板见 docs/templates/delivery-report.md）`,
    })
    return { ok: false, marked, exempt: false, exemptReason: '', issues, answers: {}, sectionFound: false }
  }

  // 整体豁免：段首（第一个 ### 之前）以「不适用/本变更不涉及」开头并给足理由
  const intro = normalizeText(section.intro)
  for (const prefix of spec.exemptionPrefixes) {
    if (intro.startsWith(prefix)) {
      const reason = intro
        .slice(prefix.length)
        .replace(/^[:：\s]+/, '')
        .trim()
      const n = countChars(reason)
      if (n >= spec.exemptionMinChars) {
        return { ok: issues.length === 0, marked, exempt: true, exemptReason: reason, issues, answers: {}, sectionFound: true }
      }
      issues.push({
        id: 'exemption',
        title: '豁免理由',
        reason: `「${prefix}」后的理由只有 ${n} 字，至少 ${spec.exemptionMinChars} 字`,
      })
      return { ok: false, marked, exempt: false, exemptReason: '', issues, answers: {}, sectionFound: true }
    }
  }

  const used = new Set()
  const answers = {}
  for (const q of spec.questions) {
    let idx = -1
    for (let i = 0; i < section.subs.length; i++) {
      if (used.has(i)) continue
      const t = normalizeText(section.subs[i].title).toLowerCase()
      if (q.match.some((k) => t.includes(String(k).toLowerCase()))) {
        idx = i
        break
      }
    }
    if (idx < 0) {
      issues.push({ id: q.id, title: q.title, reason: `缺少「### ${q.title}」子节` })
      continue
    }
    used.add(idx)
    const body = normalizeText(section.subs[idx].body)
    const n = countChars(body)
    answers[q.id] = { title: section.subs[idx].title, chars: n, text: body }
    if (n < q.minChars) {
      issues.push({ id: q.id, title: q.title, reason: `回答只有 ${n} 字，至少 ${q.minChars} 字（${q.hint}）` })
    }
  }

  return {
    ok: issues.length === 0,
    marked,
    exempt: false,
    exemptReason: '',
    issues,
    answers,
    sectionFound: true,
  }
}

export const __test__ = { normalizeText, countChars, extractSection, judgeReport, loadSpec }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
