// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-14 李总：所有 Web 页面必须同批有 RN 原生屏——本屏承接 Web /publish/workspace（抖音本人作品库）
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens, PageShell } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { Button, Tappable, openExternal } from '@ihui/ui-native'

import { formatCompactCount } from '@ihui/shared/utils/format'
import { formatDateTime } from '../lib/format-date'
import { API_BASE_URL } from '../lib/config'
import { ensureFreshToken } from '../lib/token'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import Loading from '../components/common/Loading'

interface DouyinVideo {
  itemId: string
  title: string
  desc: string
  createTimeMs: number | null
  digg: number
  comment: number
  share: number
  shareUrl: string | null
}

interface DouyinPage {
  items: DouyinVideo[]
  nextCursor: number | null
  hasMore: boolean
}

interface DouyinStatus {
  loggedIn: boolean
  hint: string
}

export function DouyinWorkspaceScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [tab, setTab] = useState<'videos' | 'favorites'>('videos')
  const [status, setStatus] = useState<DouyinStatus | null>(null)
  const [items, setItems] = useState<DouyinVideo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  // 2026-12-16：抖音扫码登录原生化（begin 取图 + complete 轮询），不再让用户去网页端登录。
  const [qrOpen, setQrOpen] = useState(false)
  const [qrBusy, setQrBusy] = useState(false)
  const [qrNonce, setQrNonce] = useState(0)
  const [qrToken, setQrToken] = useState<string | null>(null)
  const [qrMsg, setQrMsg] = useState<string | null>(null)
  const qrPollBusyRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const st = await fetchApi<DouyinStatus>('/api/douyin-workspace/status')
      setStatus(st.success ? (st.data ?? null) : null)
      if (st.success && st.data?.loggedIn) {
        const page = await fetchApi<DouyinPage>(`/api/douyin-workspace/${tab}?page=1&pageSize=20`)
        if (!page.success) throw new Error(page.error || 'load failed')
        setItems(page.data?.items ?? [])
      } else {
        setItems([])
      }
    } catch {
      setItems([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    void load()
  }, [load])

  const refreshQrToken = useCallback(async () => {
    try {
      const token = await ensureFreshToken()
      setQrToken(token || null)
    } catch {
      setQrToken(null)
    }
  }, [])

  const beginQr = useCallback(async () => {
    if (qrBusy) return
    setQrBusy(true)
    setQrMsg(null)
    setQrOpen(true)
    setQrNonce((n) => n + 1)
    try {
      const res = await fetchApi<{ alreadyLoggedIn?: boolean }>(
        '/api/douyin-workspace/login/begin',
        {
          method: 'POST',
        },
      )
      if (!res.success) throw new Error(res.error || t('douyinWorkspace.loginFailed'))
      if (res.data?.alreadyLoggedIn) {
        setQrOpen(false)
        setQrMsg(t('douyinWorkspace.loginSuccess'))
        await load()
      } else {
        await refreshQrToken()
      }
    } catch (e) {
      setQrMsg(e instanceof Error ? e.message : t('douyinWorkspace.loginFailed'))
    } finally {
      setQrBusy(false)
    }
  }, [load, qrBusy, refreshQrToken, t])

  useEffect(() => {
    if (!qrOpen) return
    void refreshQrToken()
  }, [qrOpen, qrNonce, refreshQrToken])

  useEffect(() => {
    if (!qrOpen) return
    const timer = setInterval(() => {
      if (qrPollBusyRef.current) return
      qrPollBusyRef.current = true
      void (async () => {
        try {
          const res = await fetchApi<{ done?: boolean; pending?: boolean }>(
            '/api/douyin-workspace/login/complete',
            { method: 'POST' },
          )
          if (res.success && res.data?.done) {
            setQrOpen(false)
            setQrMsg(t('douyinWorkspace.loginSuccess'))
            appAlert(t('douyinWorkspace.scanLogin'), t('douyinWorkspace.loginSuccess'))
            await load()
          }
        } catch {
          // 轮询失败保持安静，下一拍重试；用户可点刷新二维码重新发起
        } finally {
          qrPollBusyRef.current = false
        }
      })()
    }, 2500)
    return () => clearInterval(timer)
  }, [load, qrOpen, t])

  const qrUri = `${API_BASE_URL}/api/douyin-workspace/login/qrcode?v=${qrNonce}`

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('webViewPortal.publish.workspace')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <View style={styles.tabs}>
          {(['videos', 'favorites'] as const).map((key) => (
            <Tappable
              key={key}
              accessibilityRole="button"
              onPress={() => setTab(key)}
              style={[
                styles.tab,
                { borderWidth: 1, borderColor: tab === key ? tk.stroke.selected : tk.stroke.field },
              ]}
            >
              <Text
                style={{
                  color: tab === key ? tk.text.primary : tk.text.secondary,
                  fontSize: rnType.caption.size,
                  lineHeight: rnType.caption.lineHeight,
                }}
              >
                {t(`douyinWorkspace.${key}`)}
              </Text>
            </Tappable>
          ))}
        </View>
        {loading ? (
          <Loading variant="skeleton" skeleton="card" skeletonCount={3} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : !status?.loggedIn ? (
          <View style={styles.loginBox}>
            <Text style={[styles.hint, { color: tk.text.secondary }]}>
              {t('douyinWorkspace.loginHint')}
            </Text>
            {qrMsg ? (
              <Text style={[styles.qrMsg, { color: tk.text.secondary }]}>{qrMsg}</Text>
            ) : null}
            {!qrOpen ? (
              <Button
                accessibilityLabel={t('douyinWorkspace.scanLogin')}
                onPress={() => void beginQr()}
              >
                {qrBusy ? t('common.loading') : t('douyinWorkspace.scanLogin')}
              </Button>
            ) : (
              <View
                style={[
                  styles.qrCard,
                  { borderColor: tk.stroke.default, backgroundColor: tk.surface.card },
                ]}
              >
                <Text style={[styles.qrTitle, { color: tk.text.primary }]}>
                  {t('douyinWorkspace.loginQrTitle')}
                </Text>
                {qrToken ? (
                  <Image
                    accessibilityLabel={t('douyinWorkspace.loginQrTitle')}
                    source={{ uri: qrUri, headers: { Authorization: `Bearer ${qrToken}` } }}
                    style={styles.qrImage}
                    resizeMode="contain"
                    onError={() => setQrMsg(t('douyinWorkspace.loginExpired'))}
                  />
                ) : (
                  <Loading />
                )}
                <Text style={[styles.qrHint, { color: tk.text.tertiary }]}>
                  {t('douyinWorkspace.loginQrHint')}
                </Text>
                {qrMsg ? (
                  <Text style={[styles.qrMsg, { color: tk.text.secondary }]}>{qrMsg}</Text>
                ) : null}
                <View style={styles.qrActions}>
                  <Button
                    accessibilityLabel={t('douyinWorkspace.refreshQr')}
                    onPress={() => void beginQr()}
                    variant="outline"
                    size="sm"
                  >
                    {t('douyinWorkspace.refreshQr')}
                  </Button>
                  <Button
                    accessibilityLabel={t('common.cancel')}
                    onPress={() => {
                      setQrOpen(false)
                      setQrMsg(null)
                    }}
                    variant="ghost"
                    size="sm"
                  >
                    {t('common.cancel')}
                  </Button>
                </View>
              </View>
            )}
          </View>
        ) : items.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>
            {t('douyinWorkspace.empty')}
          </Text>
        ) : (
          items.map((item) => (
            <View
              key={item.itemId}
              style={[
                styles.card,
                {
                  borderWidth: 1,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={[styles.title, { color: tk.text.primary }]} numberOfLines={2}>
                {item.title || item.desc || item.itemId}
              </Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {formatDateTime(
                  item.createTimeMs ? new Date(item.createTimeMs).toISOString() : null,
                )}{' '}
                · {t('douyinWorkspace.likes')} {formatCompactCount(item.digg)} ·{' '}
                {t('douyinWorkspace.comments')} {formatCompactCount(item.comment)}
              </Text>
              {item.shareUrl ? (
                <Button
                  variant="ghost"
                  size="mini"
                  onPress={() => item.shareUrl && void openExternal(item.shareUrl)}
                >
                  <Text style={[styles.link, { color: tk.brand.cta }]}>
                    {t('douyinWorkspace.openOriginal')}
                  </Text>
                </Button>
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
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  tabs: { flexDirection: 'row', gap: rnSpacing.sm },
  tab: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingVertical: rnSpacing.xl,
    textAlign: 'center',
  },
  loginBox: { alignItems: 'center', gap: rnSpacing.md },
  qrMsg: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    textAlign: 'center',
  },
  qrCard: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
    gap: rnSpacing.sm,
    padding: rnSpacing.md,
    width: '100%',
  },
  qrTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  qrImage: { width: 220, height: 220 },
  qrHint: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    textAlign: 'center',
  },
  qrActions: { flexDirection: 'row', gap: rnSpacing.sm },
  retry: { alignItems: 'center' },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  title: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size },
  link: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    paddingTop: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
