// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface SecurityLog {
  id: string
  time: string
  ip: string | null
  device: string | null
  event: string
  status: 'success' | 'failed'
}

interface SecurityLogData {
  list: SecurityLog[]
  total: number
}

/**
 * 账户安全日志(原 Web /settings/activity 的原生屏)。
 * 端点照 web 现读:`GET /settings/security-logs?page&pageSize` ⇒ `{list,total}`。
 * 移动端只读展示,不在手机上改安全策略;需要改密/2FA 时跳既有 SecurityCenter。
 */
export function SettingsActivityScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [rows, setRows] = useState<SecurityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<SecurityLogData>('/settings/security-logs', {
        params: { page: 1, pageSize: 50 },
      })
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

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('settingsActivity.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('settingsActivity.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : rows.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>
            {t('settingsActivity.empty')}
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
              <View style={styles.head}>
                <Text style={[styles.event, { color: tk.text.primary }]} numberOfLines={1}>
                  {row.event}
                </Text>
                {/* error-presentation-exempt: 账号活动记录的成功/失败状态词，属于历史活动状态数据 */}
                <Text
                  style={[
                    styles.status,
                    { color: row.status === 'success' ? tk.success.deepText : tk.danger.deepText },
                  ]}
                >
                  {row.status === 'success'
                    ? t('settingsActivity.success')
                    : t('settingsActivity.failed')}
                </Text>
              </View>
              <Text style={[styles.meta, { color: tk.text.tertiary }]}>{row.time}</Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]} numberOfLines={1}>
                {t('settingsActivity.ip')}: {row.ip ?? '-'} · {t('settingsActivity.device')}:{' '}
                {row.device ?? '-'}
              </Text>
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
  card: { borderRadius: rnRadius.lg, padding: rnSpacing.md, gap: rnSpacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
  event: {
    flex: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  status: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size },
})
