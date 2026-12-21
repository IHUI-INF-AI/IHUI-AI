// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 健康板块 · AI 健康报告（共享数据契约与纯函数，API / Web / RN 单一真相源）。
// 报告在每次有效健康问答后自动生成；不额外调用模型、不增加积分消耗：
// 综合评估来自本次 AI 回答，重点关注 / 近期症状 / 指标快照 / 档案摘要 / 行动建议由健康数据确定性地整理。

import {
  HEALTH_METRIC_BY_KEY,
  type HealthMetricKey,
  type HealthMetricStatus,
  type HealthProfile,
  type HealthRecord,
  type HealthRecordSource,
  type HealthSummary,
} from './metrics'

/** 报告在 health_records 表中复用的内部指标键：不进入普通指标列表、趋势图与最近记录。 */
export const HEALTH_REPORT_METRIC = 'ai_report'
export const HEALTH_REPORT_VERSION = 1 as const

export type HealthReportKind = 'ai' | 'local'

export interface HealthReportMetricSnapshot {
  metric: HealthMetricKey
  value: number
  unit: string
  status: HealthMetricStatus
  measuredAt: string
}

export interface HealthReportSymptomItem {
  text: string
  measuredAt: string
  source: HealthRecordSource
}

export interface HealthReportDeepItem {
  title: string
  detail: string
}

/** AI 深度报告：由模型在同一次问答中按结构化契约返回，Web / RN 共用同一份字段。 */
export interface HealthReportDeepAnalysis {
  /** 综合评估：结合本次问题、档案与近期记录的整体判断。 */
  summary: string
  /** 症状模式分析：时间线、左右/昼夜规律、诱因与缓解因素。 */
  patternAnalysis: string[]
  /** 可能方向（明确不构成诊断）：每个方向给出依据与边界。 */
  possibleDirections: HealthReportDeepItem[]
  /** 需要警惕的信号：出现时应及时就医的情况。 */
  redFlags: string[]
  /** 分阶段行动建议：可立即执行的具体做法。 */
  actionPlan: HealthReportDeepItem[]
  /** 还需要补充的信息：影响判断但当前缺失的关键信息。 */
  informationGaps: string[]
  /** 复诊沟通清单：可直接带去问医生的问题。 */
  doctorQuestions: string[]
}

export interface HealthReportContent {
  version: typeof HEALTH_REPORT_VERSION
  kind: HealthReportKind
  question: string
  answer: string
  model: string | null
  structureName: string | null
  alerts: string[]
  symptoms: HealthReportSymptomItem[]
  metrics: HealthReportMetricSnapshot[]
  profileNotes: string[]
  advice: string[]
  /** 旧报告没有深度字段，解析时回落为 null，保持向后兼容。 */
  deep: HealthReportDeepAnalysis | null
}

export interface HealthReport extends HealthReportContent {
  id: string
  createdAt: string
}

export interface BuildHealthReportInput {
  question: string
  answer: string
  model?: string | null
  /** true 表示模型不可用，本次为本地结构知识兜底摘要，不冒充 AI 分析。 */
  fallback?: boolean
  structureName?: string | null
  profile?: HealthProfile | null
  summary?: HealthSummary | null
  records?: HealthRecord[]
  /** 本次提问刚自动写入的症状记录（上下文快照早于写入，需显式补入）。 */
  currentSymptom?: { text: string; measuredAt: string } | null
  /** 模型生成的深度报告；缺省或兜底报告为 null。 */
  deep?: HealthReportDeepAnalysis | null
}

function toTime(iso: string): number {
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? t : 0
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function collectProfileNotes(profile: HealthProfile | null | undefined): string[] {
  if (!profile) return []
  const notes: string[] = []
  if (profile.chronicConditions?.trim())
    notes.push(`慢性病 / 既往史：${profile.chronicConditions.trim()}`)
  if (profile.medications?.trim()) notes.push(`正在用药：${profile.medications.trim()}`)
  if (profile.allergies?.trim()) notes.push(`过敏史：${profile.allergies.trim()}`)
  if (profile.familyHistory?.trim()) notes.push(`家族史：${profile.familyHistory.trim()}`)
  return notes
}

/** 请求式问句（如“请结合最近情况整理一份健康管理建议”）不是症状本身，不重复塞进近期症状。 */
function isRequestLikeMessage(text: string): boolean {
  return /^(请|麻烦|帮我|给我|能不能|可不可以|可以帮|帮我看看)[\s\S]{0,80}(建议|报告|方案|摘要|总结|计划|分析)[？?。！!]?$/.test(
    text,
  )
}

function collectSymptoms(
  records: HealthRecord[],
  currentSymptom: BuildHealthReportInput['currentSymptom'],
): HealthReportSymptomItem[] {
  const items: HealthReportSymptomItem[] = []
  if (currentSymptom?.text.trim()) {
    const text = cleanText(currentSymptom.text)
    if (!isRequestLikeMessage(text)) {
      items.push({
        text,
        measuredAt: currentSymptom.measuredAt,
        source: 'ai_chat',
      })
    }
  }
  for (const record of [...records].sort((a, b) => toTime(b.measuredAt) - toTime(a.measuredAt))) {
    if (record.metric !== 'symptom' || !record.valueText?.trim()) continue
    const text = cleanText(record.valueText)
    if (isRequestLikeMessage(text)) continue
    items.push({
      text,
      measuredAt: record.measuredAt,
      source: record.source,
    })
  }
  const seen = new Set<string>()
  const unique: HealthReportSymptomItem[] = []
  for (const item of items) {
    if (seen.has(item.text)) continue
    seen.add(item.text)
    unique.push(item)
    if (unique.length >= 5) break
  }
  return unique
}

function collectMetrics(summary: HealthSummary | null | undefined): HealthReportMetricSnapshot[] {
  if (!summary) return []
  const snapshots: HealthReportMetricSnapshot[] = []
  for (const item of summary.metrics) {
    const def = HEALTH_METRIC_BY_KEY[item.metric]
    const latest = item.latest
    if (!def || def.text || def.key === 'mood') continue
    if (!latest || typeof latest.value !== 'number' || !Number.isFinite(latest.value)) continue
    snapshots.push({
      metric: item.metric,
      value: latest.value,
      unit: latest.unit || def.unit,
      status: item.status,
      measuredAt: latest.measuredAt,
    })
  }
  snapshots.sort((a, b) => {
    const aAbnormal = a.status === 'high' || a.status === 'low' ? 1 : 0
    const bAbnormal = b.status === 'high' || b.status === 'low' ? 1 : 0
    if (aAbnormal !== bAbnormal) return bAbnormal - aAbnormal
    return toTime(b.measuredAt) - toTime(a.measuredAt)
  })
  return snapshots.slice(0, 8)
}

function cleanMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen)
}

function deepStringList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    const text = cleanMultiline(
      typeof raw === 'string'
        ? raw
        : raw &&
            typeof raw === 'object' &&
            typeof (raw as Record<string, unknown>).detail === 'string'
          ? (raw as Record<string, unknown>).detail
          : '',
      maxLen,
    )
    if (!text || seen.has(text)) continue
    seen.add(text)
    out.push(text)
    if (out.length >= maxItems) break
  }
  return out
}

function deepItemList(value: unknown, maxItems: number): HealthReportDeepItem[] {
  if (!Array.isArray(value)) return []
  const out: HealthReportDeepItem[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    let title = ''
    let detail = ''
    if (typeof raw === 'string') {
      detail = cleanMultiline(raw, 300)
    } else if (raw && typeof raw === 'object') {
      const item = raw as Record<string, unknown>
      title = cleanMultiline(item.title ?? item.name ?? item.label, 48)
      detail = cleanMultiline(item.detail ?? item.description ?? item.content ?? item.text, 300)
      if (!detail && title) {
        detail = title
        title = ''
      }
    }
    const key = `${title}\u0000${detail}`
    if (!detail || seen.has(key)) continue
    seen.add(key)
    out.push({ title, detail })
    if (out.length >= maxItems) break
  }
  return out
}

/** 宽容归一化模型返回或数据库中的深度报告，防止缺字段/类型漂移拖垮页面。 */
export function normalizeHealthReportDeep(value: unknown): HealthReportDeepAnalysis | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const deep: HealthReportDeepAnalysis = {
    summary: cleanMultiline(v.summary ?? v.overall ?? v.assessment ?? v.conclusion, 900),
    patternAnalysis: deepStringList(v.patternAnalysis ?? v.pattern_analysis ?? v.patterns, 5, 220),
    possibleDirections: deepItemList(
      v.possibleDirections ?? v.possible_directions ?? v.directions,
      5,
    ),
    redFlags: deepStringList(v.redFlags ?? v.red_flags ?? v.warnings, 5, 180),
    actionPlan: deepItemList(v.actionPlan ?? v.action_plan ?? v.actions, 6),
    informationGaps: deepStringList(v.informationGaps ?? v.information_gaps ?? v.gaps, 5, 180),
    doctorQuestions: deepStringList(v.doctorQuestions ?? v.doctor_questions ?? v.questions, 6, 180),
  }
  const hasContent =
    deep.summary ||
    deep.patternAnalysis.length ||
    deep.possibleDirections.length ||
    deep.redFlags.length ||
    deep.actionPlan.length ||
    deep.informationGaps.length ||
    deep.doctorQuestions.length
  return hasContent ? deep : null
}

/**
 * 宽容修复模型返回 JSON 的常见小毛病（不改内容，只补语法）：
 * 1. 字符串值内未转义的英文双引号（中文回答里常写 “最可能” 的英文引号版）；
 * 2. 字符串内裸换行 / 制表符；
 * 3. 冒号后的字符串值漏了开引号（实测免费模型输出过 `"detail":需考虑。...`）；
 * 4. 对象/数组末尾多余逗号。
 */
function repairModelJson(input: string): string {
  let out = ''
  let inString = false
  let escaped = false
  const stack: string[] = []
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!
    if (inString) {
      if (escaped) {
        escaped = false
        out += ch
        continue
      }
      if (ch === '\\') {
        escaped = true
        out += ch
        continue
      }
      if (ch === '"') {
        let j = i + 1
        while (j < input.length && /\s/.test(input[j]!)) j += 1
        const after = input[j]
        if (
          after === undefined ||
          after === ':' ||
          after === ',' ||
          after === '}' ||
          after === ']'
        ) {
          inString = false
          out += ch
        } else {
          out += '\\"'
        }
        continue
      }
      if (ch === '\n') {
        out += '\\n'
        continue
      }
      if (ch === '\r') {
        out += '\\r'
        continue
      }
      if (ch === '\t') {
        out += '\\t'
        continue
      }
      out += ch
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
      continue
    }
    if (ch === '{' || ch === '[') {
      stack.push(ch === '{' ? '}' : ']')
      out += ch
      continue
    }
    if (ch === '}' || ch === ']') {
      // 模型偶尔漏写对象的闭合花括号（实测 `{...}, {...}, {...}]`）：
      // 遇到与栈顶不匹配的闭合符时先把内层容器补齐，再闭合当前容器；多余的闭合符直接丢弃。
      while (stack.length && stack[stack.length - 1] !== ch) {
        const top = stack[stack.length - 1]!
        if ((ch === ']' && top === '}') || (ch === '}' && top === ']')) {
          out += top
          stack.pop()
        } else {
          break
        }
      }
      if (stack.length && stack[stack.length - 1] === ch) {
        stack.pop()
        out += ch
      } else if (!stack.length) {
        // 没有对应开括号的多余闭合符：丢弃，避免整段无法解析
      } else {
        out += ch
      }
      continue
    }
    if (ch === ':') {
      out += ch
      let j = i + 1
      while (j < input.length && /\s/.test(input[j]!)) j += 1
      const rest = input.slice(j)
      const next = rest[0]
      const literal = /^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*(?:[,}\]])/.test(
        rest,
      )
      const structural =
        next === '"' || next === '{' || next === '[' || next === ']' || next === '}'
      if (next !== undefined && !structural && !literal) {
        let k = j
        while (k < input.length) {
          const c = input[k]!
          if (c === '"' || c === ',' || c === '}' || c === ']' || c === '\n' || c === '\r') {
            break
          }
          k += 1
        }
        const value = input.slice(j, k).replace(/\s+$/, '')
        out += `${input.slice(i + 1, j)}"${value}"`
        // 原文本在本值末尾已有闭合引号时一并消费，避免多出一个引号
        if (input[k] === '"') k += 1
        i = k - 1
      }
      continue
    }
    out += ch
  }
  while (stack.length) out += stack.pop()
  return out.replace(/,\s*([}\]])/g, '$1')
}

function tryParseJsonObject(text: string): Record<string, unknown> | null {
  for (const candidate of [text, repairModelJson(text)]) {
    try {
      const parsed: unknown = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      /* 尝试下一种形态 */
    }
  }
  return null
}

function extractJsonObjects(raw: string): Record<string, unknown>[] {
  const text = raw
    .replace(/^\uFEFF/, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim()
  // 模型漏写引号时，上面的引号状态机会被漏引号后的闭合引号带偏而算错花括号配对；
  // 先兜底尝试「第一个 { 到最后一个 }」整段修复解析，再回填正常扫描。
  const found: Record<string, unknown>[] = []
  const firstBrace = text.indexOf('{')
  const lastBrace = text.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const full = tryParseJsonObject(text.slice(firstBrace, lastBrace + 1))
    if (full) found.push(full)
  }
  for (let start = 0; start < text.length; start += 1) {
    if (text[start] !== '{') continue
    let depth = 0
    let inString = false
    let escaped = false
    for (let i = start; i < text.length; i += 1) {
      const ch = text[i]
      if (inString) {
        if (escaped) escaped = false
        else if (ch === '\\') escaped = true
        else if (ch === '"') inString = false
        continue
      }
      if (ch === '"') inString = true
      else if (ch === '{') depth += 1
      else if (ch === '}') {
        depth -= 1
        if (depth === 0) {
          const parsed = tryParseJsonObject(text.slice(start, i + 1))
          if (parsed) found.push(parsed)
          break
        }
      }
    }
  }
  return found
}

/**
 * 解析健康问答模型的 JSON 输出（兼容纯文本）。
 * 模型可能带代码围栏或思考过程，这里从候选对象中挑出含 answer / deepReport 的一份。
 */
export function parseHealthChatResponse(
  raw: string,
): { answer: string; deep: HealthReportDeepAnalysis | null } | null {
  if (!raw.trim()) return null
  const candidates = extractJsonObjects(raw)
  let best: { answer: string; deep: HealthReportDeepAnalysis | null } | null = null
  for (const obj of candidates) {
    const answer = cleanMultiline(obj.answer ?? obj.content ?? obj.reply, 2000)
    const deepRaw = obj.deepReport ?? obj.deep_report ?? obj.report ?? obj.deep
    // 只认带 answer 或显式 deepReport 包装的对象，跳过嵌套子对象避免把 summary 误当回答。
    if (!answer && !deepRaw) continue
    const deep = normalizeHealthReportDeep(deepRaw)
    if (!answer && !deep) continue
    const candidate = { answer: answer || deep?.summary || '', deep }
    if (!best || (candidate.answer && candidate.deep)) best = candidate
    else if (!best.answer && candidate.answer) best = candidate
  }
  if (best?.answer || best?.deep) return best
  const plain = cleanMultiline(raw, 4000)
  return plain ? { answer: plain, deep: null } : null
}

const ADVICE_PATTERN =
  /(建议|注意|避免|保持|可以|及时|就医|复查|就诊|记录|休息|饮食|运动|睡眠|放松|咨询|检查|监测|补水|调整|规律)/

/** 从 AI 回答中提取可执行的建议句；无可用条目时给通用安全提示。 */
export function extractHealthReportAdvice(answer: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (raw: string) => {
    const text = cleanText(raw.replace(/^[-*•·\d.、)）\s]+/, '').replace(/\*\*/g, ''))
    if (text.length < 6 || text.length > 140) return
    if (/不能替代|仅供参考|不是诊断|无法替代/.test(text)) return
    if (/当前较忙|没能及时连上|结构知识参考|先给你一份|点选\s*3D\s*人体/.test(text)) return
    if (!ADVICE_PATTERN.test(text)) return
    if (seen.has(text)) return
    seen.add(text)
    out.push(text)
  }
  for (const line of answer.split(/\r?\n/)) {
    const sentences = line.split(/(?<=[。！？!?；;])/)
    for (const sentence of sentences) add(sentence)
  }
  return out.slice(0, 5)
}

/** 根据本次问答 + 健康档案/指标/症状整理报告内容（不发起模型调用）。 */
export function buildHealthReportContent(input: BuildHealthReportInput): HealthReportContent {
  const question = input.question.trim()
  const answer = input.answer.trim()
  const deep = input.deep ? normalizeHealthReportDeep(input.deep) : null
  const advice = deep
    ? deep.actionPlan
        .map((item) => (item.title ? `${item.title}：${item.detail}` : item.detail))
        .filter(Boolean)
        .slice(0, 6)
    : extractHealthReportAdvice(answer)
  if (advice.length < 3) {
    advice.push('继续记录症状和指标变化，复诊时方便医生了解趋势')
  }
  if (input.summary?.alerts.length) {
    advice.push('近期有指标超出参考范围，建议复诊时向医生说明并复查')
  }
  if (!advice.some((line) => /就医|就诊|复查/.test(line))) {
    advice.push('症状持续、加重或出现新的不适时，请及时到正规医院就诊')
  }
  return {
    version: HEALTH_REPORT_VERSION,
    kind: input.fallback ? 'local' : 'ai',
    question,
    answer,
    model: input.model?.trim() || null,
    structureName: input.structureName?.trim() || null,
    alerts: (input.summary?.alerts ?? []).map((alert) => alert.text),
    symptoms: collectSymptoms(input.records ?? [], input.currentSymptom ?? null),
    metrics: collectMetrics(input.summary),
    profileNotes: collectProfileNotes(input.profile),
    advice: Array.from(new Set(advice)).slice(0, 8),
    deep,
  }
}

export function serializeHealthReportContent(content: HealthReportContent): string {
  return JSON.stringify(content)
}

/** 宽容解析数据库里的报告 JSON；格式不符返回 null，不让坏数据拖垮整页。 */
export function parseHealthReportContent(
  raw: string | null | undefined,
): HealthReportContent | null {
  if (!raw?.trim()) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (v.version !== HEALTH_REPORT_VERSION) return null
  if (v.kind !== 'ai' && v.kind !== 'local') return null
  if (typeof v.question !== 'string' || typeof v.answer !== 'string') return null
  const stringArray = (val: unknown): string[] =>
    Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string').slice(0, 12) : []
  const symptoms: HealthReportSymptomItem[] = Array.isArray(v.symptoms)
    ? v.symptoms
        .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
        .filter((x) => typeof x.text === 'string' && typeof x.measuredAt === 'string')
        .slice(0, 5)
        .map((x) => ({
          text: x.text as string,
          measuredAt: x.measuredAt as string,
          source: (typeof x.source === 'string' ? x.source : 'ai_chat') as HealthRecordSource,
        }))
    : []
  const metrics: HealthReportMetricSnapshot[] = Array.isArray(v.metrics)
    ? v.metrics
        .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
        .filter(
          (x) =>
            typeof x.metric === 'string' && typeof x.value === 'number' && Number.isFinite(x.value),
        )
        .slice(0, 8)
        .map((x) => ({
          metric: x.metric as HealthMetricKey,
          value: x.value as number,
          unit: typeof x.unit === 'string' ? x.unit : '',
          status: (typeof x.status === 'string' ? x.status : 'unknown') as HealthMetricStatus,
          measuredAt: typeof x.measuredAt === 'string' ? x.measuredAt : '',
        }))
    : []
  return {
    version: HEALTH_REPORT_VERSION,
    kind: v.kind,
    question: v.question,
    answer: v.answer,
    model: typeof v.model === 'string' ? v.model : null,
    structureName: typeof v.structureName === 'string' ? v.structureName : null,
    alerts: stringArray(v.alerts),
    symptoms,
    metrics,
    profileNotes: stringArray(v.profileNotes),
    advice: stringArray(v.advice),
    deep: normalizeHealthReportDeep(v.deep),
  }
}
