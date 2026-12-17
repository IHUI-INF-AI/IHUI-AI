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
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface VoiceItem {
  voice_id?: string
  id?: string
  name?: string
  status?: string
  created_at?: string
}

interface VoiceList {
  voices: VoiceItem[]
  count: number
}

export function VoiceLibraryScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [rows, setRows] = useState<VoiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<VoiceList>('/api/voice/voices')
      if (!res.success) throw new Error(res.error || 'load failed')
      setRows(res.data?.voices ?? [])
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
      title={t('webViewPortal.voices')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('webViewPortal.voices')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : rows.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('common.empty')}</Text>
        ) : (
          rows.map((row, index) => (
            <View
              key={row.voice_id ?? row.id ?? index}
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
                  {row.name ?? row.voice_id ?? row.id}
                </Text>
                {row.status ? (
                  <Text style={[styles.status, { color: tk.text.secondary }]}>{row.status}</Text>
                ) : null}
              </View>
              {row.created_at ? (
                <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                  {t('voiceLibrary.createdAt')}: {row.created_at}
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
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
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
  meta: { fontSize: rnType.caption.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
