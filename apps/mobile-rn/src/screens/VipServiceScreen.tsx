// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-14 李总：所有 Web 页面必须同批有 RN 原生屏——本文件承接 /vip/credits、/vip/enterprise、/vip/refund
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

import { formatPrice } from '@ihui/shared/utils/format'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface CreditProduct {
  id: string
  name: string
  kind?: string
  priceCents: number
  pointsIncluded?: number
  promise: string
  deliverables: string[]
  badge?: string
}

interface LeadReceipt {
  id?: string
  message?: string
}

function useShell(titleKey: string) {
  const navigation = useNavigation()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  return { navigation, resolvedTheme, tk, title: titleKey }
}

export function VipCreditsScreen() {
  const { t } = useI18n()
  const { navigation, resolvedTheme, tk } = useShell('vipService.creditsTitle')
  const [products, setProducts] = useState<CreditProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<{ products: CreditProduct[] }>('/api/monetization/catalog')
      if (!res.success) throw new Error(res.error || 'load failed')
      setProducts((res.data?.products ?? []).filter((p) => p.kind === 'credits'))
    } catch {
      setProducts([])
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
      title={t('vipService.creditsTitle')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('vipService.creditsTitle')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : (
          <>
            {products.map((p) => (
              <View
                key={p.id}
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
                  <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{p.name}</Text>
                  {p.badge ? (
                    <Text style={[styles.badge, { color: tk.text.secondary }]}>{p.badge}</Text>
                  ) : null}
                </View>
                <Text style={[styles.price, { color: tk.text.primary }]}>
                  ¥{formatPrice(p.priceCents)}
                </Text>
                {p.pointsIncluded ? (
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {t('vipService.points')} {p.pointsIncluded}
                  </Text>
                ) : null}
                <Text style={[styles.desc, { color: tk.text.secondary }]}>{p.promise}</Text>
                {p.deliverables?.map((d) => (
                  <Text key={d} style={[styles.meta, { color: tk.text.secondary }]}>
                    · {d}
                  </Text>
                ))}
              </View>
            ))}
            <Text style={[styles.hint, { color: tk.text.secondary }]}>
              {t('vipService.buyHint')}
            </Text>
            <View style={styles.buyActions}>
              <Button onPress={() => navigation.navigate('Purchase' as never)}>
                {t('vipService.goRecharge')}
              </Button>
              <Button variant="outline" onPress={() => navigation.navigate('Vip' as never)}>
                {t('vipService.goVip')}
              </Button>
            </View>
          </>
        )}
      </ScrollView>
    </PageShell>
  )
}

export function VipEnterpriseScreen() {
  const { t } = useI18n()
  const { navigation, resolvedTheme, tk } = useShell('vipService.enterpriseTitle')
  const [company, setCompany] = useState('')
  const [contact, setContact] = useState('')
  const [way, setWay] = useState('')
  const [seats, setSeats] = useState('')
  const [needs, setNeeds] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await fetchApi<LeadReceipt>('/api/vip/enterprise/lead', {
        method: 'POST',
        body: JSON.stringify({
          companyName: company.trim(),
          contactName: contact.trim(),
          contactWay: way.trim(),
          seats: seats.trim() ? Number(seats.trim()) : undefined,
          needs: needs.trim() || undefined,
        }),
      })
      if (!res.success) throw new Error(res.error || 'submit failed')
      setDone(res.data?.message || t('vipService.submitted'))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('vipService.enterpriseTitle')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        {(['company', 'contact', 'way', 'seats'] as const).map((key) => (
          <View key={key} style={styles.field}>
            <Text style={[styles.label, { color: tk.text.secondary }]}>
              {t(`vipService.${key}`)}
            </Text>
            <TextField
              value={
                key === 'company'
                  ? company
                  : key === 'contact'
                    ? contact
                    : key === 'way'
                      ? way
                      : seats
              }
              onChangeText={
                key === 'company'
                  ? setCompany
                  : key === 'contact'
                    ? setContact
                    : key === 'way'
                      ? setWay
                      : setSeats
              }
              colorScheme={resolvedTheme}
              style={[
                styles.input,
                { color: tk.text.primary, backgroundColor: tk.surface.inputBg },
              ]}
            />
          </View>
        ))}
        <View style={styles.field}>
          <Text style={[styles.label, { color: tk.text.secondary }]}>{t('vipService.needs')}</Text>
          <TextField
            value={needs}
            onChangeText={setNeeds}
            multiline
            colorScheme={resolvedTheme}
            style={[
              styles.input,
              styles.textarea,
              { color: tk.text.primary, backgroundColor: tk.surface.inputBg },
            ]}
          />
        </View>
        {error ? <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text> : null}
        {done ? <Text style={[styles.meta, { color: tk.text.primary }]}>{done}</Text> : null}
        <Button disabled={busy} onPress={() => void submit()}>
          {t('vipService.submit')}
        </Button>
      </ScrollView>
    </PageShell>
  )
}

const REFUND_SECTIONS = [
  ['refundPolicy.sec1', ['s1b1', 's1b2', 's1b3', 's1b4']],
  ['refundPolicy.sec2', ['s2b1', 's2b2', 's2b3']],
  ['refundPolicy.sec3', ['s3b1', 's3b2']],
  ['refundPolicy.sec4', ['s4b1', 's4b2']],
  ['refundPolicy.invoice', ['invB1', 'invB2', 'invB3', 'invB4']],
] as const

export function VipRefundScreen() {
  const { t } = useI18n()
  const { navigation, resolvedTheme, tk } = useShell('vipService.refundTitle')
  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('vipService.refundTitle')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={[styles.desc, { color: tk.text.primary }]}>{t('refundPolicy.intro')}</Text>
        {REFUND_SECTIONS.map(([section, bullets]) => (
          <View
            key={section}
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{t(section)}</Text>
            {bullets.map((b) => (
              <Text key={b} style={[styles.meta, { color: tk.text.secondary }]}>
                · {t(`refundPolicy.${b}`)}
              </Text>
            ))}
          </View>
        ))}
        <Text style={[styles.meta, { color: tk.text.secondary }]}>
          {t('refundPolicy.contactBefore')} 502319984@qq.com{t('refundPolicy.contactAfter')}
        </Text>
        <Button
          variant="ghost"
          size="sm"
          onPress={() => navigation.navigate('VipLicense' as never)}
          style={styles.licenseLink}
        >
          <Text style={[styles.meta, { color: tk.brand.DEFAULT }]}>授权与使用范围说明</Text>
        </Button>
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
  buyActions: { flexDirection: 'row', gap: rnSpacing.sm, justifyContent: 'center' },
  retry: { alignItems: 'center' },
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
  },
  cardHead: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.sm },
  cardTitle: {
    flex: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  licenseLink: { paddingVertical: rnSpacing.xs },
  badge: { fontSize: rnType.caption.size },
  price: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  desc: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  meta: { fontSize: rnType.caption.size },
  field: { gap: rnSpacing.xs },
  label: { fontSize: rnType.caption.size },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.body.size,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  textarea: { minHeight: 86, textAlignVertical: 'top' },
  error: { fontSize: rnType.caption.size },
  action: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    paddingVertical: rnSpacing.md,
  },
  actionText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
