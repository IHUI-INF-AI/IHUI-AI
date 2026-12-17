// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-14 李总：所有 Web 页面必须同批有 RN 原生屏——本屏承接 Web /skills/market/earnings（技能收益）
import { useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { formatPrice } from '@ihui/shared/utils/format'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface EarningsItem {
  id: string
  skillName: string
  netAuthorShareCents: number
  status: 'paid' | 'refunded'
}

interface Earnings {
  netAuthorShareCents: number
  totalAuthorShareCents: number
  sellerClawbackCents: number
  paidCount: number
  refundedCount: number
  items: EarningsItem[]
}

interface Settlement {
  summary: {
    monthAuthorNetCents: number
    monthWithdrawnCents: number
    suggestedPayoutCents: number
  }
  disclaimer: string
}

export function SkillEarningsScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [earnings, setEarnings] = useState<Earnings | null>(null)
  const [settlement, setSettlement] = useState<Settlement | null>(null)
  const [available, setAvailable] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = async () => {
    setLoading(true)
    setError(false)
    try {
      const [e, s, a] = await Promise.all([
        fetchApi<Earnings>('/api/skills/market/earnings'),
        fetchApi<Settlement>('/api/skills/market/settlement/me'),
        fetchApi<{ available: number }>('/api/finance/withdrawal/available'),
      ])
      if (!e.success) throw new Error(e.error || 'load failed')
      setEarnings(e.data ?? null)
      setSettlement(s.success ? (s.data ?? null) : null)
      setAvailable(a.success ? Number(a.data?.available ?? 0) : 0)
    } catch {
      setEarnings(null)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('earningsScreen.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('earningsScreen.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {loading ? (
          <Loading variant="skeleton" skeleton="card" skeletonCount={2} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : (
          <>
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
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('earningsScreen.net')}
              </Text>
              <Text style={[styles.amount, { color: tk.text.primary }]}>
                ¥{formatPrice(earnings?.netAuthorShareCents ?? 0)}
              </Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('earningsScreen.available')}: ¥{formatPrice(available)}
              </Text>
              {settlement ? (
                <Text style={[styles.meta, { color: tk.text.secondary }]}>
                  {t('earningsScreen.thisMonth')}: ¥
                  {formatPrice(settlement.summary.monthAuthorNetCents)} ·{' '}
                  {t('earningsScreen.suggested')}: ¥
                  {formatPrice(settlement.summary.suggestedPayoutCents)}
                </Text>
              ) : null}
            </View>
            {earnings?.items?.length ? (
              earnings.items.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.default,
                    },
                  ]}
                >
                  <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                    {item.skillName}
                  </Text>
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {item.status === 'refunded'
                      ? t('earningsScreen.refunded')
                      : t('earningsScreen.paid')}{' '}
                    · ¥{formatPrice(item.netAuthorShareCents)}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.hint, { color: tk.text.secondary }]}>
                {t('earningsScreen.empty')}
              </Text>
            )}
            {settlement?.disclaimer ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {settlement.disclaimer}
              </Text>
            ) : null}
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
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingVertical: rnSpacing.xl,
    textAlign: 'center',
  },
  retry: { alignItems: 'center' },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  amount: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  meta: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
