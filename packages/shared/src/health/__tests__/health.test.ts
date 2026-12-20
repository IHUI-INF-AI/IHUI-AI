// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ANATOMY_LAYERS,
  ANATOMY_MODEL_FILES,
  FASCIA_LINES,
  HEALTH_METRICS,
  MERIDIANS,
  buildMetricsContext,
  buildStructureChatSystemPrompt,
  computeBmi,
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
    expect(FASCIA_LINES).toHaveLength(5)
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
})

describe('health structure brief', () => {
  it('解析器官、经络、筋膜链并生成带结构上下文的提示词', () => {
    const liver = resolveStructureBrief({ kind: 'anatomy', id: 'liver' })
    expect(liver?.zhName).toBeTruthy()
    expect(liver?.summary.length).toBeGreaterThan(10)
    const meridian = resolveStructureBrief({ kind: 'meridian', id: MERIDIANS[0]?.id ?? '' })
    expect(meridian?.kind).toBe('meridian')
    expect(meridian?.acupoints?.length).toBeGreaterThan(0)
    const fascia = resolveStructureBrief({ kind: 'fascia', id: FASCIA_LINES[0]?.id ?? '' })
    expect(fascia?.passes?.length).toBeGreaterThan(0)
    expect(resolveStructureBrief({ kind: 'anatomy', id: 'not-exist' })).toBeNull()
    const prompt = buildStructureChatSystemPrompt(liver, '体重：70kg')
    expect(prompt).toContain(liver?.zhName ?? '')
    expect(prompt).toContain('体重：70kg')
    expect(prompt).toContain('IHUI 健康智能体')
    expect(prompt).toContain('线下就医')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
