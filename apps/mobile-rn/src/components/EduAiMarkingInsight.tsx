// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端批改闭环面板:批改记录 / 学情分析 / 学业报告(2026-12-22)。
 *
 * 数据来自 API 同一套汇总接口(/api/ai-marking/records|analysis|report),
 * 计算规则只在 apps/api/src/services/ai-marking-insight.ts 一份;Web 端同字段渲染。
 */
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { fetchApi } from '@ihui/api-client'
import { rnRadiusFor, rnSpacing, rnType, FONT_WEIGHTS } from '@ihui/design-tokens'
import Loading from './common/Loading'
import { useI18n } from '../i18n'
import { tokens } from '../theme/active-tokens'

export type EduAiMarkingInsightTab = 'history' | 'analysis' | 'report'

interface RecordSummary {
  id: string
  subject: string | null
  title: string | null
  score: number
  maxScore: number
  rate: number
  comment: string
  itemCount: number
  wrongCount: number
  model: string | null
  createdAt: string
}

interface RecordDetail {
  id: string
  comment: string
  items: Array<{
    question: string
    studentAnswer: string
    correctAnswer: string
    verdict: string
    score: number
    comment: string
    errorType: string
  }>
}

interface InsightData {
  totalCount: number
  wrongCount: number
  avgRate: number
  masteryLabel: string
  bestSubject: string | null
  weakSubject: string | null
  trendDelta: number | null
  subjects: Array<{ subject: string; count: number; avgRate: number; wrongCount: number }>
  errorTypes: Array<{ type: string; count: number; ratio: number; advice: string }>
  weakPoints: Array<{ errorType: string; count: number; examples: string[]; advice: string }>
  wrongItems: Array<{
    recordId: string
    subject: string
    question: string
    studentAnswer: string
    correctAnswer: string
    errorType: string
    comment: string
    createdAt: string
  }>
  highlights: string[]
  suggestions: string[]
}

function fmtDate(value: string): string {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EduAiMarkingInsight({ tab }: { tab: EduAiMarkingInsightTab }) {
  const { t } = useI18n()
  const fg = tokens.text.primary
  const sub = tokens.text.secondary
  const cardBg = tokens.surface.card

  const [history, setHistory] = useState<RecordSummary[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [detail, setDetail] = useState<RecordDetail | null>(null)
  const [insight, setInsight] = useState<InsightData | null>(null)
  const [loading, setLoading] = useState(false)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetchApi<{ items: RecordSummary[] }>('/api/ai-marking/records?limit=20')
      setHistory(r.success ? (r.data.items ?? []) : [])
    } finally {
      setLoading(false)
    }
  }, [])

  const loadInsight = useCallback(async (kind: 'analysis' | 'report') => {
    setLoading(true)
    try {
      const days = kind === 'analysis' ? 90 : 30
      const r = await fetchApi<InsightData>(`/api/ai-marking/${kind}?days=${days}`)
      setInsight(r.success ? r.data : null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setInsight(null)
    setOpenId(null)
    setDetail(null)
    if (tab === 'history') void loadHistory()
    else void loadInsight(tab)
  }, [tab, loadHistory, loadInsight])

  const toggleDetail = useCallback(
    async (id: string) => {
      if (openId === id) {
        setOpenId(null)
        setDetail(null)
        return
      }
      setOpenId(id)
      setDetail(null)
      const r = await fetchApi<{ record: RecordDetail }>(`/api/ai-marking/records/${id}`)
      if (r.success) setDetail(r.data.record)
    },
    [openId],
  )

  if (loading) {
    return <Loading text={t('eduMarking.loading')} />
  }

  if (tab === 'history') {
    if (!history || history.length === 0) {
      return (
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={{ color: sub, fontSize: rnType.bodySm.size }}>
            {t('eduMarking.historyEmpty')}
          </Text>
        </View>
      )
    }
    return (
      <View style={{ gap: rnSpacing.sm }}>
        {history.map((rec) => {
          const open = openId === rec.id
          return (
            <View key={rec.id} style={[styles.card, { backgroundColor: cardBg }]}>
              <Tappable style={styles.rowBetween} onPress={() => void toggleDetail(rec.id)}>
                <View style={{ flex: 1, gap: rnSpacing['2xs'] }}>
                  <Text
                    style={{
                      color: fg,
                      fontSize: rnType.bodySm.size,
                      fontWeight: FONT_WEIGHTS.semibold,
                    }}
                    numberOfLines={1}
                  >
                    {`${rec.subject || t('eduMarking.noSubject')} · ${rec.title || t('eduMarking.tabGrade')}`}
                  </Text>
                  <Text style={{ color: sub, fontSize: rnType.caption.size }}>
                    {fmtDate(rec.createdAt)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={{ color: fg, fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.bold }}
                  >
                    {`${rec.score}/${rec.maxScore}`}
                  </Text>
                  <Text style={{ color: sub, fontSize: rnType.caption.size }}>
                    {t('eduMarking.historyMeta', {
                      items: rec.itemCount,
                      wrong: rec.wrongCount,
                      rate: rec.rate,
                    })}
                  </Text>
                </View>
              </Tappable>
              {open && detail && detail.id === rec.id ? (
                <View style={{ gap: rnSpacing.xs, marginTop: rnSpacing.xs }}>
                  {detail.comment ? (
                    <Text style={{ color: sub, fontSize: rnType.bodySm.size }}>
                      {detail.comment}
                    </Text>
                  ) : null}
                  {detail.items.map((item, i) => {
                    const wrong = item.verdict.includes('错') || item.verdict.includes('部分')
                    return (
                      <View key={`${i}-${item.question}`} style={{ gap: rnSpacing['2xs'] }}>
                        <Text
                          style={{
                            color: wrong ? tokens.danger.deepText : tokens.success.deepText,
                            fontSize: rnType.caption.size,
                          }}
                        >
                          {`#${i + 1} ${item.verdict} · ${item.score}`}
                        </Text>
                        {item.question ? (
                          <Text style={{ color: fg, fontSize: rnType.bodySm.size }}>
                            {item.question}
                          </Text>
                        ) : null}
                        {item.studentAnswer ? (
                          <Text style={{ color: sub, fontSize: rnType.caption.size }}>
                            {`${t('eduMarking.studentAnswer')}: ${item.studentAnswer}`}
                          </Text>
                        ) : null}
                        {item.correctAnswer ? (
                          <Text style={{ color: sub, fontSize: rnType.caption.size }}>
                            {`${t('eduMarking.correctAnswer')}${item.correctAnswer}`}
                          </Text>
                        ) : null}
                        {item.errorType ? (
                          <Text
                            style={{ color: tokens.danger.deepText, fontSize: rnType.caption.size }}
                          >
                            {`${t('eduMarking.errorType')}${item.errorType}`}
                          </Text>
                        ) : null}
                        {item.comment ? (
                          <Text style={{ color: sub, fontSize: rnType.caption.size }}>
                            {item.comment}
                          </Text>
                        ) : null}
                      </View>
                    )
                  })}
                </View>
              ) : null}
            </View>
          )
        })}
      </View>
    )
  }

  const emptyText = tab === 'analysis' ? t('eduMarking.analysisEmpty') : t('eduMarking.reportEmpty')
  if (!insight || insight.totalCount === 0) {
    return (
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={{ color: sub, fontSize: rnType.bodySm.size }}>{emptyText}</Text>
      </View>
    )
  }

  if (tab === 'report') {
    return (
      <View style={{ gap: rnSpacing.sm }}>
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={{ color: sub, fontSize: rnType.caption.size }}>
            {t('eduMarking.reportPeriod', { days: 30 })}
          </Text>
          <Text style={{ color: fg, fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.bold }}>
            {t('eduMarking.reportSummary', {
              count: insight.totalCount,
              rate: insight.avgRate,
              label: insight.masteryLabel,
            })}
          </Text>
          <Text style={{ color: sub, fontSize: rnType.caption.size }}>
            {t('eduMarking.reportBestWeak', {
              best: insight.bestSubject || '—',
              weak: insight.weakSubject || '—',
            })}
          </Text>
        </View>
        {insight.highlights.length > 0 ? (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.title, { color: fg }]}>{t('eduMarking.reportHighlights')}</Text>
            {insight.highlights.map((h, i) => (
              <Text key={i} style={{ color: sub, fontSize: rnType.bodySm.size }}>{`· ${h}`}</Text>
            ))}
          </View>
        ) : null}
        {insight.subjects.length > 0 ? (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.title, { color: fg }]}>{t('eduMarking.reportSubjects')}</Text>
            {insight.subjects.map((s) => (
              <View key={s.subject} style={styles.barRow}>
                <Text style={{ color: fg, fontSize: rnType.caption.size }}>
                  {`${s.subject} ${s.avgRate}%`}
                </Text>
                <View style={[styles.barTrack, { backgroundColor: tokens.surface.muted }]}>
                  <View
                    style={[styles.barFill, { width: `${Math.max(0, Math.min(100, s.avgRate))}%` }]}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {insight.errorTypes.length > 0 ? (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.title, { color: fg }]}>{t('eduMarking.reportErrorTypes')}</Text>
            {insight.errorTypes.map((e) => (
              <Text key={e.type} style={{ color: sub, fontSize: rnType.bodySm.size }}>
                {`${e.type} · ${e.count} (${e.ratio}%)`}
              </Text>
            ))}
          </View>
        ) : null}
        {insight.suggestions.length > 0 ? (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <Text style={[styles.title, { color: fg }]}>{t('eduMarking.reportSuggestions')}</Text>
            {insight.suggestions.map((s, i) => (
              <Text
                key={i}
                style={{ color: sub, fontSize: rnType.bodySm.size }}
              >{`${i + 1}. ${s}`}</Text>
            ))}
          </View>
        ) : null}
      </View>
    )
  }

  // analysis
  return (
    <View style={{ gap: rnSpacing.sm }}>
      <View style={styles.statGrid}>
        {[
          { label: t('eduMarking.analysisTotal'), value: String(insight.totalCount) },
          { label: t('eduMarking.analysisAvgRate'), value: `${insight.avgRate}%` },
          { label: t('eduMarking.analysisWrong'), value: String(insight.wrongCount) },
          { label: t('eduMarking.analysisMastery'), value: insight.masteryLabel },
        ].map((item) => (
          <View key={item.label} style={[styles.statCard, { backgroundColor: cardBg }]}>
            <Text style={{ color: sub, fontSize: rnType.caption.size }}>{item.label}</Text>
            <Text style={{ color: fg, fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.bold }}>
              {item.value}
            </Text>
          </View>
        ))}
      </View>
      {insight.subjects.length > 0 ? (
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.title, { color: fg }]}>{t('eduMarking.analysisSubjects')}</Text>
          {insight.subjects.map((s) => (
            <View key={s.subject} style={styles.barRow}>
              <Text style={{ color: fg, fontSize: rnType.caption.size }}>
                {`${s.subject} · ${t('eduMarking.analysisCount', { count: s.count })} · ${s.avgRate}%`}
              </Text>
              <View style={[styles.barTrack, { backgroundColor: tokens.surface.muted }]}>
                <View
                  style={[styles.barFill, { width: `${Math.max(0, Math.min(100, s.avgRate))}%` }]}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {insight.errorTypes.length > 0 ? (
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.title, { color: fg }]}>{t('eduMarking.analysisErrorTypes')}</Text>
          {insight.errorTypes.map((e) => (
            <Text key={e.type} style={{ color: sub, fontSize: rnType.bodySm.size }}>
              {`${e.type} · ${t('eduMarking.historyWrongCount', { count: e.count })} (${e.ratio}%)`}
            </Text>
          ))}
        </View>
      ) : null}
      {insight.weakPoints.length > 0 ? (
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.title, { color: fg }]}>{t('eduMarking.analysisWeakPoints')}</Text>
          {insight.weakPoints.map((w) => (
            <View key={w.errorType} style={{ gap: rnSpacing['2xs'] }}>
              <Text
                style={{
                  color: fg,
                  fontSize: rnType.bodySm.size,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {`${w.errorType} · ${t('eduMarking.historyWrongCount', { count: w.count })}`}
              </Text>
              <Text style={{ color: sub, fontSize: rnType.caption.size }}>{w.advice}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {insight.wrongItems.length > 0 ? (
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.title, { color: fg }]}>{t('eduMarking.analysisWrongItems')}</Text>
          {insight.wrongItems.slice(0, 8).map((w, i) => (
            <View key={`${w.recordId}-${i}`} style={{ gap: rnSpacing['2xs'] }}>
              <Text style={{ color: fg, fontSize: rnType.bodySm.size }}>{w.question || '—'}</Text>
              {w.studentAnswer ? (
                <Text style={{ color: tokens.danger.deepText, fontSize: rnType.caption.size }}>
                  {`${t('eduMarking.studentAnswer')}: ${w.studentAnswer}`}
                </Text>
              ) : null}
              {w.correctAnswer ? (
                <Text style={{ color: tokens.success.deepText, fontSize: rnType.caption.size }}>
                  {`${t('eduMarking.correctAnswer')}${w.correctAnswer}`}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
  title: { fontSize: rnType.bodySm.size, fontWeight: FONT_WEIGHTS.semibold },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  statCard: {
    flexGrow: 1,
    minWidth: '45%',
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing.md,
    gap: rnSpacing['2xs'],
  },
  barRow: { gap: rnSpacing['2xs'] },
  barTrack: { height: 6, borderRadius: rnRadiusFor.chip, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: rnRadiusFor.chip, backgroundColor: tokens.brand.cta },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
