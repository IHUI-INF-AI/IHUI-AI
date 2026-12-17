// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, TextField } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface TokenBalance {
  permanent: number
  daily: number
  remaining: number
}

interface StockAnalysisResult {
  symbol: string
  analysis: string
  createdAt: string
}

interface StockHistoryData {
  list: StockAnalysisResult[]
  total: number
}

export function StockAnalysisScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [balance, setBalance] = useState<TokenBalance | null>(null)
  const [rows, setRows] = useState<StockAnalysisResult[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [symbol, setSymbol] = useState('')
  const [question, setQuestion] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [result, setResult] = useState<StockAnalysisResult | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const [b, h] = await Promise.all([
        fetchApi<TokenBalance>('/api/stock/token-balance'),
        fetchApi<StockHistoryData>('/api/stock/history?page=1&pageSize=10'),
      ])
      if (!b.success || !h.success) throw new Error(b.error || h.error || 'load failed')
      setBalance(b.data)
      setRows(h.data?.list ?? [])
    } catch {
      setBalance(null)
      setRows([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const canSubmit = symbol.trim().length > 0 && question.trim().length > 0 && !submitting

  const submit = useCallback(async () => {
    if (!canSubmit) return
    setSubmitting(true)
    setSubmitError('')
    setResult(null)
    try {
      const res = await fetchApi<StockAnalysisResult>('/api/stock/analyse', {
        method: 'POST',
        body: JSON.stringify({ symbol: symbol.trim(), question: question.trim() }),
      })
      if (!res.success) {
        setSubmitError(
          res.status === 402
            ? t('stockScreen.balanceNotEnough')
            : res.error || t('stockScreen.analysisFailed'),
        )
        return
      }
      setResult(res.data ?? null)
      void load()
    } catch (e) {
      setSubmitError((e as Error).message || t('stockScreen.analysisFailed'))
    } finally {
      setSubmitting(false)
    }
  }, [canSubmit, load, question, symbol, t])

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('webViewPortal.stock')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('webViewPortal.stock')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <View
          style={[
            styles.card,
            {
              borderWidth: STROKE_WIDTH.base,
              backgroundColor: tk.surface.card,
              borderColor: tk.stroke.default,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
            {t('stockScreen.analyseTitle')}
          </Text>
          <TextField
            value={symbol}
            onChangeText={setSymbol}
            placeholder={t('stockScreen.symbolPlaceholder')}
            autoCapitalize="characters"
            colorScheme={resolvedTheme}
            style={styles.input}
          />
          <TextField
            value={question}
            onChangeText={setQuestion}
            placeholder={t('stockScreen.questionPlaceholder')}
            multiline
            colorScheme={resolvedTheme}
            style={[styles.input, styles.questionInput]}
          />
          <Tappable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
            disabled={!canSubmit}
            onPress={() => void submit()}
            style={[
              styles.submit,
              { backgroundColor: canSubmit ? tk.brand.cta : tk.stroke.strong },
            ]}
          >
            <Text style={[styles.submitText, { color: tk.brand.ctaForeground }]}>
              {submitting ? t('stockScreen.analysing') : t('stockScreen.analyse')}
            </Text>
          </Tappable>
          {submitError ? (
            <Text style={[styles.formError, { color: tk.text.secondary }]}>{submitError}</Text>
          ) : null}
          {result ? (
            <View style={styles.resultBlock}>
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{result.symbol}</Text>
              <Text style={[styles.desc, { color: tk.text.secondary }]}>{result.analysis}</Text>
            </View>
          ) : null}
        </View>

        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : (
          <>
            {balance ? (
              <View
                style={[
                  styles.card,
                  {
                    borderWidth: STROKE_WIDTH.base,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.default,
                  },
                ]}
              >
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                  {t('stockScreen.balance')}
                </Text>
                <View style={styles.balanceRow}>
                  <Text style={[styles.balanceItem, { color: tk.text.secondary }]}>
                    {t('stockScreen.permanent')}: {balance.permanent}
                  </Text>
                  <Text style={[styles.balanceItem, { color: tk.text.secondary }]}>
                    {t('stockScreen.daily')}: {balance.daily}
                  </Text>
                  <Text style={[styles.balanceItem, { color: tk.text.primary }]}>
                    {t('stockScreen.remaining')}: {balance.remaining}
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
              {t('stockScreen.history')}
            </Text>
            {rows.length === 0 ? (
              <Text style={[styles.hint, { color: tk.text.secondary }]}>
                {t('stockScreen.noHistory')}
              </Text>
            ) : (
              rows.map((row, index) => (
                <View
                  key={`${row.symbol}-${index}`}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.default,
                    },
                  ]}
                >
                  <View style={styles.cardHead}>
                    <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{row.symbol}</Text>
                    <Text style={[styles.meta, { color: tk.text.tertiary }]}>{row.createdAt}</Text>
                  </View>
                  <Text style={[styles.desc, { color: tk.text.secondary }]} numberOfLines={3}>
                    {row.analysis}
                  </Text>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    textAlign: 'center',
    paddingVertical: rnSpacing.xl,
  },
  retry: { alignSelf: 'center', padding: rnSpacing.md },
  retryText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  balanceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.md,
    marginTop: rnSpacing.xs,
  },
  balanceItem: { fontSize: rnType.bodySm.size },
  sectionTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    marginTop: rnSpacing.sm,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  meta: { fontSize: rnType.caption.size },
  desc: { fontSize: rnType.bodySm.size },
  input: { marginTop: rnSpacing.xs },
  questionInput: { minHeight: 96, textAlignVertical: 'top' },
  submit: {
    borderRadius: rnRadiusFor.control,
    paddingVertical: rnSpacing.sm,
    alignItems: 'center',
    marginTop: rnSpacing.xs,
  },
  submitText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  formError: { fontSize: rnType.caption.size },
  resultBlock: { gap: rnSpacing.xs, marginTop: rnSpacing.xs },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
