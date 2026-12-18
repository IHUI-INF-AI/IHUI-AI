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

interface Campaign {
  id: string
  name: string
  script: string
  phoneList: string[]
  status: string
  totalCalls: number
  answeredCalls: number
  failedCalls: number
  createdAt: number
}
interface CampaignListData {
  list: Campaign[]
  total: number
}
interface CampaignStats {
  totalCalls: number
  answeredCalls: number
  failedCalls: number
  pendingCalls: number
  answerRate: number
}

export function EduOutboundScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [rows, setRows] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [name, setName] = useState('')
  const [script, setScript] = useState('')
  const [phones, setPhones] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [actionId, setActionId] = useState('')
  const [stats, setStats] = useState<{ id: string; data: CampaignStats } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<CampaignListData>('/api/outbound/campaign')
      if (!res.success) throw new Error(res.error || 'load failed')
      setRows(res.data?.list ?? [])
    } catch {
      setRows([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const create = async () => {
    const phoneList = phones
      .split(/[,\n]/)
      .map((v) => v.trim())
      .filter(Boolean)
    if (!name.trim() || !script.trim() || phoneList.length === 0) return
    setSubmitting(true)
    try {
      const res = await fetchApi<Campaign>('/api/outbound/campaign', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), script: script.trim(), phoneList }),
      })
      if (!res.success) throw new Error(res.error || 'create failed')
      setName('')
      setScript('')
      setPhones('')
      await load()
    } catch {
      setError(true)
    } finally {
      setSubmitting(false)
    }
  }

  const act = async (id: string, kind: 'start' | 'stop') => {
    setActionId(id)
    try {
      await fetchApi(`/api/outbound/campaign/${encodeURIComponent(id)}/${kind}`, { method: 'POST' })
      await load()
    } catch {
      setError(true)
    } finally {
      setActionId('')
    }
  }

  const showStats = async (id: string) => {
    setActionId(id)
    try {
      const res = await fetchApi<CampaignStats>(
        `/api/outbound/campaign/${encodeURIComponent(id)}/stats`,
      )
      if (!res.success || !res.data) throw new Error(res.error || 'stats failed')
      setStats({ id, data: res.data })
    } catch {
      setError(true)
    } finally {
      setActionId('')
    }
  }

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('outboundScreen.title')}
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
          title={t('outboundScreen.title')}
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
            {t('outboundScreen.create')}
          </Text>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder={t('outboundScreen.name')}
            colorScheme={resolvedTheme}
          />
          <TextField
            value={script}
            onChangeText={setScript}
            placeholder={t('outboundScreen.script')}
            colorScheme={resolvedTheme}
            multiline
            textAlignVertical="top"
            style={styles.multiline}
          />
          <TextField
            value={phones}
            onChangeText={setPhones}
            placeholder={t('outboundScreen.phones')}
            colorScheme={resolvedTheme}
            multiline
            textAlignVertical="top"
            style={styles.multiline}
          />
          <Button
            variant="default"
            size="sm"
            loading={submitting}
            disabled={submitting}
            onPress={() => void create()}
          >
            {submitting ? t('outboundScreen.creating') : t('outboundScreen.createAction')}
          </Button>
        </View>

        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : rows.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>
            {t('outboundScreen.empty')}
          </Text>
        ) : (
          rows.map((row) => (
            <View
              key={row.id}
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
                <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={[styles.status, { color: tk.text.secondary }]}>{row.status}</Text>
              </View>
              {/* error-presentation-exempt: 外呼统计中的总呼叫与失败次数统计，属于统计指标数据 */}
              <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                {t('outboundScreen.total')}: {row.totalCalls} · {t('outboundScreen.answered')}:{' '}
                {row.answeredCalls} · {t('outboundScreen.failed')}: {row.failedCalls}
              </Text>
              <View style={styles.actions}>
                <Tappable
                  accessibilityRole="button"
                  disabled={actionId === row.id}
                  onPress={() => void act(row.id, 'start')}
                  style={[
                    styles.action,
                    { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.strong },
                  ]}
                >
                  <Text style={[styles.actionText, { color: tk.text.primary }]}>
                    {t('outboundScreen.start')}
                  </Text>
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  disabled={actionId === row.id}
                  onPress={() => void act(row.id, 'stop')}
                  style={[
                    styles.action,
                    { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.strong },
                  ]}
                >
                  <Text style={[styles.actionText, { color: tk.text.primary }]}>
                    {t('outboundScreen.stop')}
                  </Text>
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  disabled={actionId === row.id}
                  onPress={() => void showStats(row.id)}
                  style={[
                    styles.action,
                    { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.strong },
                  ]}
                >
                  <Text style={[styles.actionText, { color: tk.text.primary }]}>
                    {t('outboundScreen.stats')}
                  </Text>
                </Tappable>
              </View>
              {stats?.id === row.id ? (
                <Text style={[styles.meta, { color: tk.text.secondary }]}>
                  {t('outboundScreen.pending')}: {stats.data.pendingCalls} ·{' '}
                  {t('outboundScreen.answerRate')}: {stats.data.answerRate}%
                </Text>
              ) : null}
            </View>
          ))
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
  card: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    gap: rnSpacing.sm,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  status: { fontSize: rnType.caption.size },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  meta: { fontSize: rnType.caption.size },
  actions: { flexDirection: 'row', gap: rnSpacing.xs, flexWrap: 'wrap' },
  action: {
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  actionText: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
