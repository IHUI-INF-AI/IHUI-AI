// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { HealthReport } from '@ihui/shared/health'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const el =
    (tag: string) =>
    ({
      children,
      accessibilityRole,
      accessibilityLabel,
      testID,
    }: {
      children?: ReactNode
      accessibilityRole?: string
      accessibilityLabel?: string
      testID?: string
    }) =>
      createElement(
        tag,
        {
          role: accessibilityRole,
          'aria-label': accessibilityLabel,
          'data-testid': testID,
        },
        children,
      )
  return {
    ...actual,
    View: el('div'),
    Text: el('span'),
    Pressable: ({
      children,
      onPress,
      accessibilityRole,
      accessibilityLabel,
      testID,
    }: {
      children?: ReactNode
      onPress?: () => void
      accessibilityRole?: string
      accessibilityLabel?: string
      testID?: string
    }) =>
      createElement(
        'button',
        {
          onClick: onPress as never,
          role: accessibilityRole,
          'aria-label': accessibilityLabel,
          'data-testid': testID,
        },
        typeof children === 'function' ? null : children,
      ),
    StyleSheet: { create: <T,>(s: T) => s, hairlineWidth: 1 },
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 1,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android ?? o.default },
  }
})

import { HealthReportCard } from '../src/features/health/HealthReportCard'
import { createStyles } from '../src/features/health/health-styles'
import { getTokens } from '../src/theme/tokens'

const LABELS: Record<string, string> = {
  'health.reportTitle': 'AI 健康报告',
  'health.reportKindAi': 'AI 分析',
  'health.reportKindLocal': '本地科普',
  'health.reportStructure': '关联结构',
  'health.reportQuestion': '本次问题',
  'health.reportAssessment': '综合评估',
  'health.reportPattern': '症状模式分析',
  'health.reportDirections': '可能方向（不构成诊断）',
  'health.reportRedFlags': '需要警惕的信号',
  'health.reportActionPlan': '分阶段行动建议',
  'health.reportInfoGaps': '还需要补充的信息',
  'health.reportDoctorQuestions': '复诊沟通清单',
  'health.reportFocus': '重点关注',
  'health.reportNoFocus': '暂无异常指标提醒',
  'health.reportSymptoms': '近期症状',
  'health.reportNoSymptoms': '暂无近期症状记录',
  'health.reportMetrics': '最新指标',
  'health.reportProfile': '健康档案摘要',
  'health.reportAdvice': '行动建议',
  'health.reportDisclaimer': '本报告仅供健康科普参考，不构成诊断。',
  'health.reportHistory': '历史报告',
  'health.reportStatusHigh': '偏高',
  'health.reportStatusLow': '偏低',
  'health.reportStatusNormal': '正常',
}

const t = (key: string) => LABELS[key] ?? key
const styles = createStyles(getTokens('light'))

function makeReport(overrides: Partial<HealthReport> = {}): HealthReport {
  return {
    id: 'report-1',
    createdAt: '2026-12-21T09:00:00.000Z',
    version: 1,
    kind: 'ai',
    question: '一侧侧线左右交替发紧，脚踩不实',
    answer: '旧版摘要回答',
    model: 'mock',
    structureName: null,
    alerts: [],
    symptoms: [],
    metrics: [],
    profileNotes: [],
    advice: ['旧版建议'],
    deep: null,
    ...overrides,
  }
}

afterEach(cleanup)

describe('RN HealthReportCard 深度报告', () => {
  it('deep 报告渲染七个深度分区及对应内容', () => {
    const report = makeReport({
      deep: {
        summary: '综合评估摘要内容',
        patternAnalysis: ['症状呈左右交替规律'],
        possibleDirections: [{ title: '方向一', detail: '方向一详细说明' }],
        redFlags: ['出现持续麻木无力应尽快就医'],
        actionPlan: [{ title: '立即行动', detail: '记录左右交替与诱因' }],
        informationGaps: ['缺少神经传导检查细节'],
        doctorQuestions: ['是否需要复查肌电图？'],
      },
    })
    const view = render(
      <HealthReportCard t={t} styles={styles} locale="zh-CN" reports={[report]} />,
    )
    for (const text of [
      '综合评估摘要内容',
      '症状模式分析',
      '症状呈左右交替规律',
      '可能方向（不构成诊断）',
      '方向一详细说明',
      '需要警惕的信号',
      '出现持续麻木无力应尽快就医',
      '分阶段行动建议',
      '记录左右交替与诱因',
      '还需要补充的信息',
      '缺少神经传导检查细节',
      '复诊沟通清单',
      '是否需要复查肌电图？',
    ]) {
      expect(view.getByText(text, { exact: false })).toBeTruthy()
    }
    expect(view.queryByText('旧版摘要回答')).toBeNull()
    expect(view.queryByText('行动建议')).toBeNull()
  })

  it('旧报告 deep=null 时回落摘要与旧版建议，不显示深度分区', () => {
    const view = render(
      <HealthReportCard t={t} styles={styles} locale="zh-CN" reports={[makeReport()]} />,
    )
    expect(view.getByText('旧版摘要回答')).toBeTruthy()
    expect(view.getByText('旧版建议', { exact: false })).toBeTruthy()
    expect(view.queryByText('症状模式分析')).toBeNull()
    expect(view.queryByText('分阶段行动建议')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
