// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」评测效能卡（手机端，2026-12-30）。
 *
 * 与 Web 体检面板的 MasterEvalSummaryCard 同一数据源（GET /api/master/eval/summary）、
 * 同一份解析与换算（@ihui/shared/master/eval-summary）：展示最近一次 100 条办公任务
 * 真服务回归的通过率、通过数、平均耗时与跑完时间。读不到就写读不到，不拿 0 冒充。
 */
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Gauge } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import {
  formatMasterEvalPercent,
  formatMasterEvalSeconds,
  parseMasterEvalSummaryPayload,
  type MasterEvalSummaryPayload,
} from '@ihui/shared/master/eval-summary'
import { ICON_SIZES, STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

type EvalState =
  | { phase: 'loading' }
  | { phase: 'unavailable' }
  | { phase: 'ready'; payload: MasterEvalSummaryPayload }

function formatEndedAt(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)
  } catch {
    return iso.slice(0, 16).replace('T', ' ')
  }
}

export function MasterEvalSummaryCard({ tk }: { tk: AppThemeTokens }) {
  const t = useMasterT()
  const [state, setState] = useState<EvalState>({ phase: 'loading' })

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const res = await fetchApi<unknown>('/api/master/eval/summary', { params: { limit: 5 } })
        if (!alive) return
        const payload = res && res.success ? parseMasterEvalSummaryPayload(res.data) : null
        setState(payload ? { phase: 'ready', payload } : { phase: 'unavailable' })
      } catch {
        if (alive) setState({ phase: 'unavailable' })
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const latest = state.phase === 'ready' ? state.payload.latest : null
  const seconds = latest ? formatMasterEvalSeconds(latest.avgDurationMs) : ''
  const endedAt = latest ? formatEndedAt(latest.endedAt) : ''

  return (
    <View
      testID="master-eval-summary-card"
      style={[
        styles.card,
        {
          backgroundColor: tk.surface.muted,
          borderColor: tk.line.container,
          borderWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Gauge size={ICON_SIZES.xs} strokeWidth={STROKE_WIDTH.base} color={tk.text.secondary} />
          <Text style={[styles.title, { color: tk.text.secondary }]} numberOfLines={1}>
            {t('masterEval.title')}
          </Text>
        </View>
        {latest ? (
          <Text style={[styles.rate, { color: tk.text.primary }]}>
            {t('masterEval.passRate', { rate: formatMasterEvalPercent(latest.passRate) })}
          </Text>
        ) : null}
      </View>
      {state.phase === 'loading' ? (
        <Text style={[styles.meta, { color: tk.text.tertiary }]}>{t('masterEval.loading')}</Text>
      ) : null}
      {state.phase === 'unavailable' ? (
        <Text style={[styles.meta, { color: tk.text.tertiary }]}>
          {t('masterEval.unavailable')}
        </Text>
      ) : null}
      {state.phase === 'ready' && !latest ? (
        <Text style={[styles.meta, { color: tk.text.tertiary }]}>{t('masterEval.empty')}</Text>
      ) : null}
      {latest ? (
        <>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            {t('masterEval.score', { passed: latest.passed, total: latest.total })}
            {seconds ? ` · ${t('masterEval.avgDuration', { seconds })}` : ''}
          </Text>
          <Text style={[styles.meta, { color: tk.text.tertiary }]}>
            {endedAt ? t('masterEval.endedAt', { time: endedAt }) : ''}
            {latest.infraErrors
              ? `${endedAt ? ' · ' : ''}${t('masterEval.infraErrors', { count: latest.infraErrors })}`
              : ''}
          </Text>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    gap: rnSpacing['2xs'],
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.xs,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'], flexShrink: 1 },
  title: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  rate: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: '600',
  },
  meta: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
