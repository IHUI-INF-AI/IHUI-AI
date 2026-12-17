// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-14 李总：所有 Web 页面必须同批有 RN 原生屏——本屏承接 Web /tools/exchange-rates（汇率换算）
import { useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, TextField } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'

interface FxLive {
  cnyPer: { USD: number; USDT: number }
  effectiveAt?: string
  fetchedAt: string
}

interface FxQuote {
  from: string
  to: string
  rate: number
  inverse: number | null
  amount: number
  converted: number
  effectiveAt: string | null
  asOf: string | null
}

export function ExchangeRatesScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [from, setFrom] = useState('USD')
  const [to, setTo] = useState('CNY')
  const [amount, setAmount] = useState('100')
  const [quote, setQuote] = useState<FxQuote | null>(null)
  const [live, setLive] = useState<FxLive | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetchApi<FxLive>('/api/exchange-rates/live')
        if (res.success) setLive(res.data ?? null)
      } catch {
        /* 实时牌价失败不阻塞换算 */
      }
    })()
  }, [])

  const convert = async () => {
    setBusy(true)
    setError('')
    try {
      const n = Number(amount)
      if (!Number.isFinite(n) || n <= 0) throw new Error(t('fxScreen.amountInvalid'))
      const params = new URLSearchParams({ from, to, amount: String(n) })
      const res = await fetchApi<FxQuote>(`/api/exchange-rates/convert?${params.toString()}`)
      if (!res.success) throw new Error(res.error || 'convert failed')
      setQuote(res.data ?? null)
    } catch (err) {
      setQuote(null)
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('fxScreen.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('fxScreen.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {live ? (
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
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{t('fxScreen.live')}</Text>
            <Text style={[styles.meta, { color: tk.text.secondary }]}>
              1 USD = ¥{live.cnyPer.USD}
            </Text>
            <Text style={[styles.meta, { color: tk.text.secondary }]}>
              1 USDT = ¥{live.cnyPer.USDT}
            </Text>
          </View>
        ) : null}
        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={[styles.label, { color: tk.text.secondary }]}>{t('fxScreen.from')}</Text>
            <TextField
              value={from}
              onChangeText={(v) => setFrom(v.toUpperCase())}
              autoCapitalize="characters"
              colorScheme={resolvedTheme}
              style={[
                styles.input,
                { color: tk.text.primary, backgroundColor: tk.surface.inputBg },
              ]}
            />
          </View>
          <View style={styles.half}>
            <Text style={[styles.label, { color: tk.text.secondary }]}>{t('fxScreen.to')}</Text>
            <TextField
              value={to}
              onChangeText={(v) => setTo(v.toUpperCase())}
              autoCapitalize="characters"
              colorScheme={resolvedTheme}
              style={[
                styles.input,
                { color: tk.text.primary, backgroundColor: tk.surface.inputBg },
              ]}
            />
          </View>
        </View>
        <Text style={[styles.label, { color: tk.text.secondary }]}>{t('fxScreen.amount')}</Text>
        <TextField
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          colorScheme={resolvedTheme}
          style={[styles.input, { color: tk.text.primary, backgroundColor: tk.surface.inputBg }]}
        />
        <Button
          variant="default"
          size="regular"
          loading={busy}
          disabled={busy}
          onPress={() => void convert()}
        >
          {t('fxScreen.convert')}
        </Button>
        {error ? <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text> : null}
        {quote ? (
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
              {quote.amount} {quote.from} ≈ {quote.converted} {quote.to}
            </Text>
            <Text style={[styles.meta, { color: tk.text.secondary }]}>
              1 {quote.from} = {quote.rate} {quote.to}
            </Text>
            {quote.effectiveAt ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('fxScreen.asOf')} {quote.effectiveAt}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size },
  label: { fontSize: rnType.caption.size },
  row: { flexDirection: 'row', gap: rnSpacing.md },
  half: { flex: 1, gap: rnSpacing.xs },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.body.size,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  error: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
