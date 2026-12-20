// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ANATOMY_LAYERS,
  ANATOMY_MODEL_FILES,
  FASCIA_LINES,
  FASCIA_STRUCTURES,
  HEALTH_METRICS,
  MERIDIANS,
  buildHealthFallbackReply,
  buildHealthReportContent,
  buildMetricsContext,
  buildStructureChatSystemPrompt,
  computeBmi,
  extractHealthReportAdvice,
  isAutoRecordableHealthMessage,
  parseHealthReportContent,
  serializeHealthReportContent,
  isTransientHealthChatError,
  resolveStructureBrief,
  summarizeHealthRecords,
  type HealthRecord,
} from '../index'

const NOW = new Date('2026-12-20T12:00:00+08:00')

function rec(
  partial: Partial<HealthRecord> & Pick<HealthRecord, 'metric' | 'value'>,
): HealthRecord {
  return {
    id: 'r1',
    metric: partial.metric,
    value: partial.value,
    valueText: null,
    unit: '',
    measuredAt: NOW.toISOString(),
    source: 'manual',
    note: null,
    ...partial,
  }
}

describe('health shared metrics', () => {
  it('提供 13 项指标与 11 个解剖图层（含经络/筋膜叠加层）', () => {
    expect(HEALTH_METRICS).toHaveLength(13)
    expect(ANATOMY_LAYERS).toHaveLength(11)
    expect(ANATOMY_LAYERS.filter((l) => l.overlay).map((l) => l.id)).toEqual([
      'meridians',
      'fascia',
    ])
    expect(ANATOMY_MODEL_FILES).toHaveLength(11)
    expect(MERIDIANS.length).toBeGreaterThanOrEqual(14)
    expect(FASCIA_LINES).toHaveLength(12)
    expect(FASCIA_STRUCTURES.length).toBeGreaterThanOrEqual(150)
    expect(new Set(FASCIA_STRUCTURES.map((s) => s.category))).toEqual(
      new Set(['fascia', 'tendon', 'ligament', 'aponeurosis', 'retinaculum']),
    )
    expect(FASCIA_STRUCTURES.find((s) => s.id === 'acl-ligament')?.paths).toHaveLength(2)
    expect(FASCIA_STRUCTURES.find((s) => s.id === 'linea-alba')?.paths).toHaveLength(1)
  })

  it('汇总最新值、7 天均值并生成高风险提示', () => {
    const summary = summarizeHealthRecords(
      [
        rec({ metric: 'blood_glucose', value: 7.8, unit: 'mmol/L' }),
        rec({
          metric: 'blood_glucose',
          value: 5.2,
          unit: 'mmol/L',
          measuredAt: '2026-12-18T08:00:00+08:00',
        }),
        rec({ metric: 'weight', value: 70, unit: 'kg' }),
      ],
      NOW,
    )
    const glucose = summary.metrics.find((m) => m.metric === 'blood_glucose')
    expect(glucose?.latest?.value).toBe(7.8)
    expect(glucose?.avg7d).toBe(6.5)
    expect(glucose?.status).toBe('high')
    expect(summary.alerts.some((a) => a.metric === 'blood_glucose' && a.level === 'warn')).toBe(
      true,
    )
    expect(buildMetricsContext(summary)).toContain('血糖')
  })

  it('BMI 与文本型症状记录不参与数值判级', () => {
    expect(computeBmi(70, 175)).toBe(22.9)
    expect(computeBmi(null, 175)).toBeNull()
    const summary = summarizeHealthRecords(
      [rec({ metric: 'symptom', value: null, valueText: '头痛' })],
      NOW,
    )
    expect(summary.metrics.find((m) => m.metric === 'symptom')?.status).toBe('unknown')
  })

  it('健康对话自动记录过滤寒暄，并把多条症状最近记录带入上下文', () => {
    expect(isAutoRecordableHealthMessage('你好')).toBe(false)
    expect(isAutoRecordableHealthMessage('谢谢！')).toBe(false)
    expect(isAutoRecordableHealthMessage('左侧小腿外侧发紧伴肉跳')).toBe(true)
    const rows = [
      rec({
        metric: 'symptom',
        value: null,
        valueText: '左侧小腿外侧发紧伴肉跳',
        source: 'ai_chat',
      }),
      rec({
        metric: 'symptom',
        value: null,
        valueText: '走路后脚底发空',
        source: 'ai_chat',
        measuredAt: '2026-12-19T09:00:00+08:00',
      }),
    ]
    const summary = summarizeHealthRecords(rows, NOW)
    const context = buildMetricsContext(summary, { recentRecords: rows })
    expect(context).toContain('左侧小腿外侧发紧伴肉跳')
    expect(context).toContain('走路后脚底发空')
    expect(context).toContain('AI对话自动记录')
  })
})

describe('health report auto generation', () => {
  it('把本次问答、症状、指标与档案整理为结构化报告，并可序列化回读', () => {
    const rows = [
      rec({ metric: 'blood_glucose', value: 7.8, unit: 'mmol/L' }),
      rec({
        metric: 'symptom',
        value: null,
        valueText: '走路后脚底发空',
        source: 'ai_chat',
        measuredAt: '2026-12-19T09:00:00+08:00',
      }),
    ]
    const summary = summarizeHealthRecords(rows, NOW)
    const content = buildHealthReportContent({
      question: '最近左侧发紧还伴着肉跳',
      answer: '建议先记录发作时间与诱因。\n注意避免长时间保持同一姿势，必要时及时就医复查。',
      model: 'test-model',
      structureName: '肝',
      profile: {
        heightCm: 175,
        birthYear: 1990,
        sex: 'male',
        bloodType: null,
        chronicConditions: '躯体化神经官能症',
        medications: '度洛西汀',
        allergies: null,
        familyHistory: null,
        updatedAt: NOW.toISOString(),
      },
      summary,
      records: rows,
      currentSymptom: { text: '最近左侧发紧还伴着肉跳', measuredAt: NOW.toISOString() },
    })
    expect(content.version).toBe(1)
    expect(content.kind).toBe('ai')
    expect(content.structureName).toBe('肝')
    expect(content.alerts.some((a) => a.includes('血糖'))).toBe(true)
    expect(content.symptoms[0]?.text).toBe('最近左侧发紧还伴着肉跳')
    expect(content.symptoms.some((s) => s.text === '走路后脚底发空')).toBe(true)
    expect(content.metrics.find((m) => m.metric === 'blood_glucose')?.status).toBe('high')
    expect(content.profileNotes.join('')).toContain('度洛西汀')
    expect(content.advice.join('')).toContain('记录发作时间')
    expect(content.advice.some((a) => a.includes('就医') || a.includes('复查'))).toBe(true)

    const parsed = parseHealthReportContent(serializeHealthReportContent(content))
    expect(parsed).toEqual(content)
    expect(parseHealthReportContent('not-json')).toBeNull()
    expect(parseHealthReportContent('{"version":999}')).toBeNull()
  })

  it('模型不可用时标记为本地健康摘要，并确保有可执行建议', () => {
    const content = buildHealthReportContent({
      question: '最近睡眠不好',
      answer: '健康智能体当前较忙，以下为本地结构知识。',
      model: 'health-knowledge',
      fallback: true,
      summary: summarizeHealthRecords([], NOW),
      records: [],
    })
    expect(content.kind).toBe('local')
    expect(content.advice.length).toBeGreaterThan(0)
    expect(content.advice.some((a) => a.includes('及时') || a.includes('就医'))).toBe(true)
    expect(extractHealthReportAdvice('这是一段普通闲聊内容。')).toEqual([])
  })

  it('请求式提问不重复当作症状，兜底报告不把“当前较忙”列为行动建议', () => {
    const question = '请结合我最近左侧身体交替发紧、脚底发空和正在服药的情况，整理一份健康管理建议'
    const rows = [
      rec({
        metric: 'symptom',
        value: null,
        valueText: question,
        source: 'ai_chat',
      }),
      rec({
        metric: 'symptom',
        value: null,
        valueText: '走路后脚底发空',
        source: 'ai_chat',
        measuredAt: '2026-12-19T09:00:00+08:00',
      }),
    ]
    const content = buildHealthReportContent({
      question,
      answer:
        '健康智能体当前较忙，没能及时连上 AI 服务，先给你一份结构知识参考：\n你可以先点选 3D 人体上的器官、经络、筋膜或筋骨结构，我会结合结构知识和你的健康记录给出参考；\n症状持续或加重时请及时线下就医。',
      model: 'health-knowledge',
      fallback: true,
      summary: summarizeHealthRecords(rows, NOW),
      records: rows,
      currentSymptom: { text: question, measuredAt: NOW.toISOString() },
    })
    expect(content.symptoms.map((s) => s.text)).toEqual(['走路后脚底发空'])
    expect(content.advice.join('')).not.toContain('当前较忙')
    expect(content.advice.join('')).not.toContain('点选 3D 人体')
    expect(content.advice.some((a) => a.includes('就医'))).toBe(true)
  })
})

describe('health structure brief', () => {
  it('解析器官、经络、筋膜链并生成带结构上下文的提示词', () => {
    const liver = resolveStructureBrief({ kind: 'anatomy', id: 'liver' })
    expect(liver?.zhName).toBeTruthy()
    expect(liver?.summary.length).toBeGreaterThan(10)
    const meridian = resolveStructureBrief({ kind: 'meridian', id: MERIDIANS[0].id })
    expect(meridian?.kind).toBe('meridian')
    expect(meridian?.acupoints?.length).toBeGreaterThan(0)
    const fascia = resolveStructureBrief({ kind: 'fascia', id: FASCIA_LINES[0].id })
    expect(fascia?.passes?.length).toBeGreaterThan(0)
    const acl = resolveStructureBrief({ kind: 'fascia', id: 'acl-ligament' })
    expect(acl?.zhName).toBe('前交叉韧带')
    expect(acl?.systemZh).toBe('韧带')
    expect(acl?.commonIssues.length).toBeGreaterThan(0)
    expect(resolveStructureBrief({ kind: 'fascia', id: 'not-exist' })).toBeNull()
    expect(resolveStructureBrief({ kind: 'anatomy', id: 'not-exist' })).toBeNull()
    const prompt = buildStructureChatSystemPrompt(liver, '体重：70kg')
    expect(prompt).toContain(liver?.zhName ?? '')
    expect(prompt).toContain('体重：70kg')
    expect(prompt).toContain('IHUI 健康智能体')
    expect(prompt).toContain('线下就医')
  })

  it('上游不可用时生成结构知识兜底文案，并区分临时故障与鉴权/配额错误', () => {
    const liver = resolveStructureBrief({ kind: 'anatomy', id: 'liver' })
    const reply = buildHealthFallbackReply(liver)
    expect(reply).toContain('健康智能体当前较忙')
    expect(reply).toContain('肝')
    expect(reply).toContain('仅供健康科普参考')
    expect(buildHealthFallbackReply(null)).toContain('点选 3D 人体')
    expect(isTransientHealthChatError('api upstream timeout', 504)).toBe(true)
    expect(isTransientHealthChatError('Network request failed')).toBe(true)
    expect(isTransientHealthChatError('请先登录', 401)).toBe(false)
    expect(isTransientHealthChatError('积分不足', 402)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
