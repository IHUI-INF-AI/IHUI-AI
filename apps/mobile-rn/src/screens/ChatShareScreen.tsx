// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端「会话分享查看」原生屏。
 *
 * Web `/chat/share/[id]` 的公开分享链接走 16 位 token 接口
 * `GET /api/chat/conversations/share/:token`；此前 RN 深链别名错误映射到
 * ShareLandingScreen（只认 /api/share/content 的 UUID 分享码），导致手机打开会话
 * 分享链接报错/空白。本屏按同一 token 接口取数并用原生列表呈现，不依赖登录。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RouteProp } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import { Button, Loading } from '@ihui/ui-native'
import { shareContent } from '@ihui/ui-native/share'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'
import { FONT_WEIGHTS, STROKE_WIDTH, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { toFriendlyOr } from '@ihui/shared/utils'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type ChatShareRoute = RouteProp<RootStackParamList, 'ChatShare'>

interface SharedChatMessage {
  id: string
  role?: string
  content?: string
  reasoning?: string | null
  createdAt?: string
}

interface SharedConversationDetail {
  conversation?: { id: string; title?: string; createdAt?: string }
  messages?: SharedChatMessage[]
}

const SHARE_TOKEN_RE = /^[a-zA-Z0-9]{16}$/

function formatMessageTime(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return formatDateByTemplate(date, 'YYYY-MM-DD HH:mm')
}

export function ChatShareScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<ChatShareRoute>()
  const token = route.params?.id ?? ''
  const tk = getTokens(resolvedTheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [detail, setDetail] = useState<SharedConversationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!SHARE_TOKEN_RE.test(token)) {
      setError(t('share.creation.contentNotExist'))
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<SharedConversationDetail>(
        `/api/chat/conversations/share/${encodeURIComponent(token)}`,
      )
      if (!res.success) throw new Error(res.error || t('share.creation.loadFailed'))
      setDetail(res.data ?? null)
    } catch (e) {
      setError(toFriendlyOr(e, t('share.creation.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [token, t])

  useEffect(() => {
    void load()
  }, [load])

  const messages = detail?.messages ?? []
  const title = detail?.conversation?.title || t('share.creation.title')

  const onShare = useCallback(() => {
    void shareContent({
      title,
      message: `https://aizhs.top/chat/share/${token}`,
    }).catch(() => undefined)
  }, [title, token])

  return (
    <PageShell
      style={styles.container}
      title={title}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={20} color={tk.text.secondary} />
          <Text style={styles.muted}>{t('common.loading')}</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Button variant="tertiary" onPress={() => void load()}>
            <Text style={styles.buttonText}>{t('common.retry')}</Text>
          </Button>
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.muted}>{t('share.creation.contentNotExist')}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {messages.map((msg) => {
            const isUser = msg.role === 'user'
            const time = formatMessageTime(msg.createdAt)
            return (
              <View key={msg.id} style={styles.card}>
                <View style={styles.metaRow}>
                  <Text style={[styles.role, isUser ? styles.roleUser : styles.roleAi]}>
                    {isUser ? '用户' : t('share.creation.modelDefault')}
                  </Text>
                  {time ? <Text style={styles.muted}>{time}</Text> : null}
                </View>
                {msg.reasoning ? (
                  <Text style={styles.reasoning} numberOfLines={4}>
                    {msg.reasoning}
                  </Text>
                ) : null}
                <Text style={styles.messageText} selectable>
                  {msg.content || ''}
                </Text>
              </View>
            )
          })}
          <Button variant="tertiary" onPress={onShare}>
            <Text style={styles.buttonText}>{t('share.creation.shareFriend')}</Text>
          </Button>
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: ReturnType<typeof getTokens>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.lg,
    },
    content: { gap: rnSpacing.sm, padding: rnSpacing.md },
    card: {
      backgroundColor: tk.surface.card,
      borderColor: tk.stroke.default,
      borderWidth: STROKE_WIDTH.base,
      borderRadius: rnRadius.md,
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    role: { fontSize: rnType.caption.size, fontWeight: FONT_WEIGHTS.semibold },
    roleUser: { color: tk.text.primary },
    roleAi: { color: tk.text.secondary },
    reasoning: {
      color: tk.text.secondary,
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.xs,
      padding: rnSpacing.xs,
      fontSize: rnType.caption.size,
    },
    messageText: {
      color: tk.text.primary,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
    },
    muted: { color: tk.text.secondary, fontSize: rnType.caption.size },
    errorText: { color: tk.text.primary, fontSize: rnType.body.size, textAlign: 'center' },
    buttonText: {
      color: tk.text.primary,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
    },
  })
}
