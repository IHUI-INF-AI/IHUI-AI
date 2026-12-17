// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * EduAiVoiceScreen — 原生实时语音通话。
 *
 * 与 Web `/edu-ai/voice` 同一条信令链路：
 * `POST /api/webrtc-voice/session|offer|ice-candidate|end`。
 * 媒体面走 `react-native-webrtc` 的原生 RTCPeerConnection，不再用 WebView 冒充。
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { Button, Input, Tappable } from '@ihui/ui-native'
import { Phone, PhoneOff } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
import { mediaDevices, RTCPeerConnection, type MediaStream } from 'react-native-webrtc'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type CallStatus = 'idle' | 'pending' | 'ringing' | 'connected' | 'ended'

interface SessionResponse {
  sessionId: string
  status: string
}

interface SignalResponse {
  sessionId: string
  status?: string
  delivered?: boolean
}

export function EduAiVoiceScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [calleeId, setCalleeId] = useState('')
  const [status, setStatus] = useState<CallStatus>('idle')
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [ending, setEnding] = useState(false)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const sessionIdRef = useRef<string | null>(null)

  const cleanup = useCallback(() => {
    pcRef.current?.close()
    pcRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    sessionIdRef.current = null
  }, [])

  useEffect(() => cleanup, [cleanup])

  const startCall = async () => {
    const id = calleeId.trim()
    if (!id || starting) return
    setError('')
    setStatus('idle')
    setStarting(true)
    try {
      const stream = await mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const pc = new RTCPeerConnection()
      pcRef.current = pc
      stream.getTracks().forEach((track) => pc.addTrack(track, stream))

      pc.onicecandidate = (event) => {
        // react-native-webrtc 的 d.ts 把事件窄成 Event<string>，运行时的 candidate 需按真实形状取。
        const candidate = (
          event as unknown as {
            candidate?: { toJSON(): unknown } | null
          }
        ).candidate
        if (!candidate || !sessionIdRef.current) return
        void fetchApi<SignalResponse>('/api/webrtc-voice/ice-candidate', {
          method: 'POST',
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            candidate: candidate.toJSON(),
          }),
        }).catch(() => {
          // 单个 ICE 候选失败不终止通话，后续候选仍可连通。
        })
      }

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        if (state === 'connected') setStatus('connected')
        else if (state === 'disconnected' || state === 'failed') setStatus('ended')
      }

      const offer = await pc.createOffer({})
      await pc.setLocalDescription(offer)

      const session = await fetchApi<SessionResponse>('/api/webrtc-voice/session', {
        method: 'POST',
        body: JSON.stringify({ calleeId: id, offer }),
      })
      if (!session.success || !session.data?.sessionId) {
        throw new Error(session.error || '创建语音会话失败')
      }
      sessionIdRef.current = session.data.sessionId
      setStatus('pending')

      const signal = await fetchApi<SignalResponse>('/api/webrtc-voice/offer', {
        method: 'POST',
        body: JSON.stringify({ sessionId: session.data.sessionId, offer }),
      })
      if (!signal.success) throw new Error(signal.error || '发送呼叫失败')
      if (signal.data?.status) setStatus(signal.data.status as CallStatus)
    } catch (e) {
      cleanup()
      setStatus('idle')
      setError(e instanceof Error ? e.message : '呼叫失败')
    } finally {
      setStarting(false)
    }
  }

  const endCall = async () => {
    const sid = sessionIdRef.current
    setEnding(true)
    setError('')
    try {
      if (sid) {
        await fetchApi<SignalResponse>('/api/webrtc-voice/end', {
          method: 'POST',
          body: JSON.stringify({ sessionId: sid }),
        })
      }
    } catch {
      // 本地已释放麦克风；信令失败不让用户卡在通话中。
    } finally {
      cleanup()
      setStatus('ended')
      setEnding(false)
    }
  }

  const active = status === 'pending' || status === 'ringing' || status === 'connected'
  const statusText =
    status === 'pending' || status === 'ringing'
      ? '正在呼叫…'
      : status === 'connected'
        ? '通话中'
        : status === 'ended'
          ? '通话已结束'
          : '暂无进行中的通话'
  const tk = tokens
  const fieldStyle = [
    styles.input,
    {
      borderWidth: STROKE_WIDTH.base,
      color: tk.text.primary,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.inputBg,
    },
  ]

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={t('eduAi.voice.title')}
          />
        </PageShell.Header>
      }
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('eduAi.voice.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <View style={styles.titleRow}>
          <Phone size={ICON_SIZES['2xl']} color={tk.brand.cta} />
          <Text style={[styles.title, { color: tk.text.primary }]}>{t('eduAi.voice.title')}</Text>
        </View>
        <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
          输入对方用户 ID，用原生 WebRTC 建立一对一语音通话。
        </Text>

        <View
          style={[
            styles.card,
            {
              borderWidth: STROKE_WIDTH.base,
              backgroundColor: tk.surface.card,
              borderColor: tk.stroke.subtle,
            },
          ]}
        >
          <Text style={[styles.label, { color: tk.text.secondary }]}>
            {t('eduAi.voice.calleeId')}
          </Text>
          <Input
            plain
            value={calleeId}
            onChangeText={setCalleeId}
            editable={!active && !starting}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="例如 u_123456"
            placeholderTextColor={tk.text.medium}
            style={fieldStyle}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {!active ? (
            <Button
              variant="default"
              onPress={() => void startCall()}
              disabled={starting || !calleeId.trim()}
              style={styles.primaryButton}
            >
              <Phone size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
              <Text style={[styles.buttonText, { color: tk.brand.ctaForeground }]}>
                {starting ? '正在呼叫…' : '发起通话'}
              </Text>
            </Button>
          ) : null}
        </View>

        {active || status === 'ended' ? (
          <View
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.subtle,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{statusText}</Text>
            <Text style={[styles.hint, { color: tk.text.secondary }]}>
              {active
                ? '通话建立后请保持 App 在前台，麦克风由系统权限控制。'
                : '可以重新输入用户 ID 再发起。'}
            </Text>
            {active ? (
              <Tappable
                onPress={() => void endCall()}
                disabled={ending}
                style={[styles.primaryButton, styles.dangerButton, { opacity: ending ? 0.55 : 1 }]}
              >
                <PhoneOff size={ICON_SIZES.md} color={tk.surface.onBrand} />
                <Text style={[styles.buttonText, { color: tk.surface.onBrand }]}>
                  {ending ? '正在挂断…' : '挂断'}
                </Text>
              </Tappable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  card: {
    borderRadius: rnRadiusFor.panel,
    paddingVertical: rnSpacing.lg,
    gap: rnSpacing.sm,
  },
  cardTitle: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  label: { fontSize: rnType.label.size },
  input: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    fontSize: rnType.body.size,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.md,
    marginTop: rnSpacing.xs,
  },
  dangerButton: { backgroundColor: tokens.danger.DEFAULT },
  buttonText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  error: {
    color: tokens.danger.deepText,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  hint: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
