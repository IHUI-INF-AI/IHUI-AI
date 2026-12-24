// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 批改 → 学情分析 / 学业报告 的统一聚合规则(单一真相源,2026-12-22)。
 *
 * 输入同形的批改记录(ai_marking_record 行),输出同一份 MarkingInsight:
 * - /api/ai-marking/analysis 返回整份(学情分析页用);
 * - /api/ai-marking/report   从中裁剪出学业报告口径(总览 + 学科 + 错因 + 亮点 + 建议)。
 * 两端(Web/RN)只渲染,不各自算分,避免两套口径漂移。
 */

/** 一条批改记录的最小输入形状(与 ai_marking_record 行兼容) */
export interface MarkingRecordInput {
  id: string
  subject?: string | null
  score: number | string | null
  maxScore: number | string | null
  items?: unknown
  strengths?: unknown
  weaknesses?: unknown
  strengthsList?: unknown
  comment?: string | null
  createdAt: Date | string | null
}

export interface SubjectStat {
  subject: string
  count: number
  avgRate: number
  wrongCount: number
}

export interface ErrorTypeStat {
  type: string
  count: number
  /** 占全部错题的百分比(0-100,一位小数) */
  ratio: number
  advice: string
}

export interface WeakPoint {
  errorType: string
  count: number
  examples: string[]
  advice: string
}

export interface WrongItemBrief {
  recordId: string
  subject: string
  question: string
  studentAnswer: string
  correctAnswer: string
  errorType: string
  comment: string
  createdAt: string
}

export interface TrendPoint {
  date: string
  count: number
  avgRate: number
}

export interface MarkingInsight {
  totalCount: number
  totalItems: number
  wrongCount: number
  /** 平均得分率(0-100,一位小数) */
  avgRate: number
  mastery: 'excellent' | 'good' | 'fair' | 'weak'
  masteryLabel: string
  bestSubject: string | null
  weakSubject: string | null
  /** 最近一半记录相对前半的平均得分率变化(百分点,一位小数);样本不足为 null */
  trendDelta: number | null
  subjects: SubjectStat[]
  errorTypes: ErrorTypeStat[]
  weakPoints: WeakPoint[]
  wrongItems: WrongItemBrief[]
  trend: TrendPoint[]
  highlights: string[]
  suggestions: string[]
}

/** 错因 → 可执行改进建议(错因词表与 ai-service 批改提示词一致:计算/概念/审题/书写/单位/其他) */
const ERROR_TYPE_ADVICE: Record<string, string> = {
  计算: '每天抽出 10 分钟做一组计算练习,做完用逆运算或估算复查一遍,重点检查进位、退位和符号。',
  概念: '回到课本或笔记,把出错题对应的概念用自己的话讲一遍,再找 2~3 道同类基础题巩固。',
  审题: '读题时用笔圈出关键词和限制条件,把“求什么、给了什么”先写在草稿纸上再动笔。',
  书写: '答题按步骤书写、字迹工整,题号和单位写清楚,做完留 1 分钟检查格式与漏写。',
  单位: '列式计算前先统一单位,结果后面补上单位,并检查换算关系是否正确。',
  其他: '把这次做错的题整理到错题本,隔天和一周后再各重做一遍,直到能独立讲清楚思路。',
}

const OTHER_ADVICE = ERROR_TYPE_ADVICE['其他']!

function clampRate(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, value))
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) out.push(item.trim())
  }
  return out
}

interface NormalizedItem {
  question: string
  studentAnswer: string
  correctAnswer: string
  verdict: string
  errorType: string
  comment: string
  wrong: boolean
}

function normalizeItems(raw: unknown): NormalizedItem[] {
  if (!Array.isArray(raw)) return []
  const out: NormalizedItem[] = []
  for (const value of raw) {
    if (!value || typeof value !== 'object') continue
    const item = value as Record<string, unknown>
    const verdict = asString(item['verdict']).trim()
    const wrong = verdict.includes('错') || verdict.includes('部分')
    const errorType = (asString(item['errorType']).trim() || (wrong ? '其他' : '')).slice(0, 32)
    out.push({
      question: asString(item['question']).trim(),
      studentAnswer: asString(item['studentAnswer']).trim(),
      correctAnswer: asString(item['correctAnswer']).trim(),
      verdict,
      errorType,
      comment: asString(item['comment']).trim(),
      wrong,
    })
  }
  return out
}

function subjectOf(record: MarkingRecordInput): string {
  return (record.subject || '').trim() || '未分类'
}

function rateOf(record: MarkingRecordInput): number {
  const score = Number(record.score ?? 0)
  const max = Number(record.maxScore ?? 100)
  if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0) return 0
  return clampRate((score / max) * 100)
}

function dateKeyOf(value: Date | string | null): string {
  if (!value) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function masteryOf(avgRate: number, totalCount: number): { mastery: MarkingInsight['mastery']; label: string } {
  if (totalCount === 0) return { mastery: 'fair', label: '暂无数据' }
  if (avgRate >= 90) return { mastery: 'excellent', label: '优秀' }
  if (avgRate >= 75) return { mastery: 'good', label: '良好' }
  if (avgRate >= 60) return { mastery: 'fair', label: '待提升' }
  return { mastery: 'weak', label: '需加强' }
}

/** 根据记录集合(建议按 createdAt 升序传入,不传也会内部排序)计算学情洞察。 */
export function buildMarkingInsight(records: MarkingRecordInput[]): MarkingInsight {
  const sorted = [...records].sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
    return ta - tb
  })

  const totalCount = sorted.length
  let rateSum = 0
  let totalItems = 0
  let wrongCount = 0

  const subjectMap = new Map<string, { count: number; rateSum: number; wrongCount: number }>()
  const errorTypeCounts = new Map<string, number>()
  const errorTypeExamples = new Map<string, string[]>()
  const wrongItems: WrongItemBrief[] = []
  const dayMap = new Map<string, { count: number; rateSum: number }>()

  for (const record of sorted) {
    const rate = rateOf(record)
    rateSum += rate
    const subject = subjectOf(record)
    const subjectEntry = subjectMap.get(subject) ?? { count: 0, rateSum: 0, wrongCount: 0 }
    subjectEntry.count += 1
    subjectEntry.rateSum += rate

    const dayKey = dateKeyOf(record.createdAt)
    if (dayKey) {
      const dayEntry = dayMap.get(dayKey) ?? { count: 0, rateSum: 0 }
      dayEntry.count += 1
      dayEntry.rateSum += rate
      dayMap.set(dayKey, dayEntry)
    }

    const items = normalizeItems(record.items)
    totalItems += items.length
    for (const item of items) {
      if (!item.wrong) continue
      wrongCount += 1
      subjectEntry.wrongCount += 1
      const type = item.errorType || '其他'
      errorTypeCounts.set(type, (errorTypeCounts.get(type) ?? 0) + 1)
      const examples = errorTypeExamples.get(type) ?? []
      if (item.question && examples.length < 3 && !examples.includes(item.question)) {
        examples.push(item.question.slice(0, 120))
      }
      errorTypeExamples.set(type, examples)
      if (wrongItems.length < 30) {
        wrongItems.push({
          recordId: record.id,
          subject,
          question: item.question,
          studentAnswer: item.studentAnswer,
          correctAnswer: item.correctAnswer,
          errorType: type,
          comment: item.comment,
          createdAt: record.createdAt ? new Date(record.createdAt).toISOString() : '',
        })
      }
    }
    subjectMap.set(subject, subjectEntry)
  }

  const avgRate = totalCount > 0 ? round1(rateSum / totalCount) : 0
  const { mastery, label: masteryLabel } = masteryOf(avgRate, totalCount)

  const subjects: SubjectStat[] = [...subjectMap.entries()]
    .map(([subject, entry]) => ({
      subject,
      count: entry.count,
      avgRate: round1(entry.rateSum / entry.count),
      wrongCount: entry.wrongCount,
    }))
    .sort((a, b) => b.count - a.count || b.avgRate - a.avgRate)

  const knownSubjects = subjects.filter((s) => s.subject !== '未分类')
  const subjectPool = knownSubjects.length > 0 ? knownSubjects : subjects
  const bestSubject = subjectPool.length > 0 ? [...subjectPool].sort((a, b) => b.avgRate - a.avgRate)[0]!.subject : null
  const weakSubject = subjectPool.length > 0 ? [...subjectPool].sort((a, b) => a.avgRate - b.avgRate)[0]!.subject : null

  const errorTypes: ErrorTypeStat[] = [...errorTypeCounts.entries()]
    .map(([type, count]) => ({
      type,
      count,
      ratio: wrongCount > 0 ? round1((count / wrongCount) * 100) : 0,
      advice: ERROR_TYPE_ADVICE[type] ?? OTHER_ADVICE,
    }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))

  const weakPoints: WeakPoint[] = errorTypes.slice(0, 5).map((entry) => ({
    errorType: entry.type,
    count: entry.count,
    examples: errorTypeExamples.get(entry.type) ?? [],
    advice: entry.advice,
  }))

  const trend: TrendPoint[] = [...dayMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14)
    .map(([date, entry]) => ({ date, count: entry.count, avgRate: round1(entry.rateSum / entry.count) }))

  // 趋势变化:样本 ≥2 时,后半段均分率 − 前半段均分率(百分点)
  let trendDelta: number | null = null
  if (sorted.length >= 2) {
    const half = Math.floor(sorted.length / 2)
    const first = sorted.slice(0, half)
    const second = sorted.slice(sorted.length - half)
    const avg = (list: MarkingRecordInput[]) => list.reduce((sum, r) => sum + rateOf(r), 0) / list.length
    trendDelta = round1(avg(second) - avg(first))
  }

  const highlights: string[] = []
  if (totalCount > 0) {
    highlights.push(`已完成 ${totalCount} 次批改,平均得分率 ${avgRate}%`)
    if (bestSubject && (subjects.length > 1 || avgRate >= 75)) {
      highlights.push(`表现最好的学科是${bestSubject}`)
    }
    if (wrongCount === 0 && totalItems > 0) {
      highlights.push('已批改的题目全部答对,没有发现错题')
    }
    if (trendDelta !== null && trendDelta > 0) {
      highlights.push(`最近成绩较前期提升 ${trendDelta} 个百分点`)
    }
    // 高频优点(取自各次批改的 strengths 列表,最多 2 条)
    const strengthCounts = new Map<string, number>()
    for (const record of sorted) {
      for (const s of asStringList(record.strengths ?? record.strengthsList)) {
        strengthCounts.set(s, (strengthCounts.get(s) ?? 0) + 1)
      }
    }
    const topStrengths = [...strengthCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([s]) => s)
    for (const s of topStrengths) {
      if (!highlights.includes(s)) highlights.push(s)
    }
  }

  const suggestions: string[] = []
  if (totalCount === 0) {
    suggestions.push('先完成一次 AI 批改,系统会根据错题和得分自动生成学情建议。')
  } else {
    if (errorTypes.length > 0) {
      const top = errorTypes[0]!
      suggestions.push(`当前最主要的失分原因是「${top.type}」(占错题 ${top.ratio}%)。${top.advice}`)
      if (errorTypes.length > 1) {
        const second = errorTypes[1]!
        suggestions.push(`其次注意「${second.type}」类问题:${second.advice}`)
      }
    }
    if (avgRate < 60) {
      suggestions.push('整体得分率偏低,建议先从课本基础题和例题入手,把基础概念与计算练熟,再逐步提高难度。')
    } else if (avgRate < 75) {
      suggestions.push('基础掌握尚可,建议把错题按错因归类,每周集中复习同一类错因的题目 2~3 次。')
    } else if (avgRate < 90) {
      suggestions.push('整体表现不错,可以尝试做一些综合性、变式题,提高解题速度与审题严谨度。')
    } else {
      suggestions.push('掌握情况很好,可以适当挑战难度更高的拓展题,并保持定期回顾错题的习惯。')
    }
    if (trendDelta !== null && trendDelta < -5) {
      suggestions.push(`最近成绩比前期下滑 ${Math.abs(trendDelta)} 个百分点,建议放慢进度,先查漏补缺再进入新内容。`)
    }
    if (wrongItems.length > 0) {
      suggestions.push('每周把「最近错题」重新做一遍,做对的题标记掌握,做错的题回到对应知识点再练。')
    }
  }

  return {
    totalCount,
    totalItems,
    wrongCount,
    avgRate,
    mastery,
    masteryLabel,
    bestSubject,
    weakSubject,
    trendDelta,
    subjects,
    errorTypes,
    weakPoints,
    wrongItems,
    trend,
    highlights,
    suggestions,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
