// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 健康板块 · 健康指标定义、参考范围与摘要计算（前后端共用，纯函数）。

export type HealthMetricKey =
  | 'weight'
  | 'systolic'
  | 'diastolic'
  | 'heart_rate'
  | 'blood_glucose'
  | 'sleep_hours'
  | 'steps'
  | 'temperature'
  | 'spo2'
  | 'waist_cm'
  | 'water_ml'
  | 'mood'
  | 'symptom'

export type HealthMetricGroup = 'vitals' | 'body' | 'lifestyle' | 'feeling'

export type HealthRecordSource =
  | 'manual'
  | 'ai_chat'
  | 'health_connect'
  | 'healthkit'
  | 'wearable'
  | 'import'

export interface HealthMetricDef {
  key: HealthMetricKey
  zhName: string
  unit: string
  group: HealthMetricGroup
  /** 数值型指标才有；文本型（症状）为 null */
  min: number | null
  max: number | null
  step: number | null
  /** 参考范围（健康科普用，非诊断标准） */
  normalLow: number | null
  normalHigh: number | null
  /** 文本型指标 */
  text?: boolean
  placeholder?: string
}

export const HEALTH_METRICS: HealthMetricDef[] = [
  { key: 'weight', zhName: '体重', unit: 'kg', group: 'body', min: 20, max: 300, step: 0.1, normalLow: null, normalHigh: null },
  { key: 'systolic', zhName: '收缩压', unit: 'mmHg', group: 'vitals', min: 50, max: 260, step: 1, normalLow: 90, normalHigh: 139 },
  { key: 'diastolic', zhName: '舒张压', unit: 'mmHg', group: 'vitals', min: 30, max: 160, step: 1, normalLow: 60, normalHigh: 89 },
  { key: 'heart_rate', zhName: '心率', unit: '次/分', group: 'vitals', min: 25, max: 230, step: 1, normalLow: 60, normalHigh: 100 },
  { key: 'blood_glucose', zhName: '血糖', unit: 'mmol/L', group: 'vitals', min: 1, max: 35, step: 0.1, normalLow: 3.9, normalHigh: 6.1 },
  { key: 'sleep_hours', zhName: '睡眠', unit: '小时', group: 'lifestyle', min: 0, max: 24, step: 0.1, normalLow: 7, normalHigh: 9 },
  { key: 'steps', zhName: '步数', unit: '步', group: 'lifestyle', min: 0, max: 100000, step: 1, normalLow: 6000, normalHigh: null },
  { key: 'temperature', zhName: '体温', unit: '℃', group: 'vitals', min: 32, max: 43, step: 0.1, normalLow: 36, normalHigh: 37.2 },
  { key: 'spo2', zhName: '血氧', unit: '%', group: 'vitals', min: 50, max: 100, step: 1, normalLow: 95, normalHigh: 100 },
  { key: 'waist_cm', zhName: '腰围', unit: 'cm', group: 'body', min: 30, max: 200, step: 0.5, normalLow: null, normalHigh: 90 },
  { key: 'water_ml', zhName: '饮水', unit: 'ml', group: 'lifestyle', min: 0, max: 10000, step: 50, normalLow: 1500, normalHigh: 2500 },
  { key: 'mood', zhName: '心情', unit: '分', group: 'feeling', min: 1, max: 5, step: 1, normalLow: 3, normalHigh: 5, placeholder: '1 很差 ～ 5 很好' },
  { key: 'symptom', zhName: '症状记录', unit: '', group: 'feeling', min: null, max: null, step: null, normalLow: null, normalHigh: null, text: true, placeholder: '例如：右上腹隐痛 2 小时，伴恶心' },
]

export const HEALTH_METRIC_BY_KEY: Record<HealthMetricKey, HealthMetricDef> = Object.fromEntries(
  HEALTH_METRICS.map((m) => [m.key, m]),
) as Record<HealthMetricKey, HealthMetricDef>

export const HEALTH_METRIC_KEYS = HEALTH_METRICS.map((m) => m.key)

export function isHealthMetricKey(value: unknown): value is HealthMetricKey {
  return typeof value === 'string' && (HEALTH_METRIC_KEYS as string[]).includes(value)
}

export interface HealthRecord {
  id: string
  metric: HealthMetricKey
  value: number | null
  valueText: string | null
  unit: string
  measuredAt: string
  source: HealthRecordSource
  note: string | null
  createdAt?: string
}

export type HealthMetricStatus = 'low' | 'normal' | 'high' | 'unknown'

export function evaluateMetricStatus(metric: HealthMetricKey, value: number | null): HealthMetricStatus {
  const def = HEALTH_METRIC_BY_KEY[metric]
  if (!def || def.text || value === null || !Number.isFinite(value)) return 'unknown'
  if (def.normalLow !== null && value < def.normalLow) return 'low'
  if (def.normalHigh !== null && value > def.normalHigh) return 'high'
  return 'normal'
}

export interface HealthMetricSummary {
  metric: HealthMetricKey
  /** 最新一条记录 */
  latest: HealthRecord | null
  /** 近 7 天均值（数值型） */
  avg7d: number | null
  /** 近 30 天均值（数值型） */
  avg30d: number | null
  /** 近 30 天记录条数 */
  count30d: number
  status: HealthMetricStatus
}

export interface HealthAlert {
  metric: HealthMetricKey
  level: 'info' | 'warn'
  value: number
  text: string
}

export interface HealthSummary {
  generatedAt: string
  metrics: HealthMetricSummary[]
  alerts: HealthAlert[]
  recordCount: number
}

function toTime(iso: string): number {
  const t = new Date(iso).getTime()
  return Number.isFinite(t) ? t : 0
}

function mean(nums: number[]): number | null {
  if (!nums.length) return null
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100
}

/** 按指标汇总最新值、均值与异常提示；纯函数，API 与客户端共用。 */
export function summarizeHealthRecords(records: HealthRecord[], now: Date = new Date()): HealthSummary {
  const nowMs = now.getTime()
  const day = 24 * 60 * 60 * 1000
  const sorted = [...records].sort((a, b) => toTime(b.measuredAt) - toTime(a.measuredAt))
  const metrics: HealthMetricSummary[] = HEALTH_METRICS.map((def) => {
    const mine = sorted.filter((r) => r.metric === def.key)
    const latest = mine[0] ?? null
    const numeric = mine.filter((r) => typeof r.value === 'number' && Number.isFinite(r.value))
    const in7 = numeric.filter((r) => nowMs - toTime(r.measuredAt) <= 7 * day).map((r) => r.value as number)
    const in30 = numeric.filter((r) => nowMs - toTime(r.measuredAt) <= 30 * day).map((r) => r.value as number)
    return {
      metric: def.key,
      latest,
      avg7d: mean(in7),
      avg30d: mean(in30),
      count30d: mine.filter((r) => nowMs - toTime(r.measuredAt) <= 30 * day).length,
      status: evaluateMetricStatus(def.key, latest?.value ?? null),
    }
  })

  const alerts: HealthAlert[] = []
  for (const m of metrics) {
    if (m.metric === 'symptom' || m.metric === 'mood' || m.latest?.value === null || m.latest?.value === undefined) continue
    const def = HEALTH_METRIC_BY_KEY[m.metric]
    const v = m.latest.value
    if (m.status === 'high') {
      alerts.push({
        metric: m.metric,
        level: def.key === 'blood_glucose' || def.key === 'systolic' ? 'warn' : 'info',
        value: v,
        text: `${def.zhName} ${v}${def.unit}，高于参考上限 ${def.normalHigh}${def.unit}`,
      })
    } else if (m.status === 'low') {
      alerts.push({
        metric: m.metric,
        level: 'info',
        value: v,
        text: `${def.zhName} ${v}${def.unit}，低于参考下限 ${def.normalLow}${def.unit}`,
      })
    }
  }

  return {
    generatedAt: now.toISOString(),
    metrics,
    alerts,
    recordCount: records.length,
  }
}

/** BMI = 体重(kg) / 身高(m)^2；返回一位小数，异常时返回 null */
export function computeBmi(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
  if (!weightKg || !heightCm || heightCm <= 0) return null
  const h = heightCm / 100
  const bmi = weightKg / (h * h)
  if (!Number.isFinite(bmi) || bmi <= 0 || bmi > 100) return null
  return Math.round(bmi * 10) / 10
}

/** 中国成人 BMI 参考：<18.5 偏瘦，18.5–23.9 正常，24–27.9 超重，≥28 肥胖 */
export function bmiCategory(bmi: number | null): 'thin' | 'normal' | 'overweight' | 'obese' | 'unknown' {
  if (bmi === null) return 'unknown'
  if (bmi < 18.5) return 'thin'
  if (bmi < 24) return 'normal'
  if (bmi < 28) return 'overweight'
  return 'obese'
}

export interface HealthProfile {
  heightCm: number | null
  birthYear: number | null
  sex: 'male' | 'female' | 'other' | null
  bloodType: string | null
  allergies: string | null
  chronicConditions: string | null
  medications: string | null
  familyHistory: string | null
  updatedAt?: string
}

export const EMPTY_HEALTH_PROFILE: HealthProfile = {
  heightCm: null,
  birthYear: null,
  sex: null,
  bloodType: null,
  allergies: null,
  chronicConditions: null,
  medications: null,
  familyHistory: null,
}

/** 健康对话里的寒暄/纯道谢不写入健康档案；其余有效提问与症状描述自动记录。 */
export function isAutoRecordableHealthMessage(message: string): boolean {
  const text = message.trim()
  if (text.length < 4) return false
  if (/^(你好|您好|hi|hello|谢谢|好的|嗯+|在吗|测试)[！!。.？?]*$/i.test(text)) return false
  return true
}

/** 把最近记录压成一段给健康智能体看的文字摘要（控制长度）。 */
export function buildMetricsContext(
  summary: HealthSummary,
  options?: { maxLines?: number; recentRecords?: HealthRecord[] },
): string {
  const lines: string[] = []
  const recent = options?.recentRecords
  for (const m of summary.metrics) {
    const def = HEALTH_METRIC_BY_KEY[m.metric]
    if (def.text && recent) {
      const textRows = recent
        .filter((r) => r.metric === def.key && r.valueText?.trim())
        .sort((a, b) => toTime(b.measuredAt) - toTime(a.measuredAt))
        .slice(0, 3)
      if (textRows.length) {
        for (const row of textRows) {
          const sourceLabel = row.source === 'ai_chat' ? '，AI对话自动记录' : ''
          lines.push(`${def.zhName}：${row.valueText}（${row.measuredAt.slice(0, 10)}${sourceLabel}）`)
        }
        continue
      }
    }
    if (!m.latest) continue
    if (def.text) {
      lines.push(`${def.zhName}：${m.latest.valueText ?? ''}（${m.latest.measuredAt.slice(0, 10)}）`)
    } else {
      const avg = m.avg7d !== null ? `，近7天均值 ${m.avg7d}${def.unit}` : ''
      lines.push(`${def.zhName}：${m.latest.value}${def.unit}${avg}（${m.latest.measuredAt.slice(0, 10)}，${m.status}）`)
    }
  }
  const max = options?.maxLines ?? 16
  return lines.slice(0, max).join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
