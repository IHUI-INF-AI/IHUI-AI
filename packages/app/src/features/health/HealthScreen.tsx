// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康共享屏（RN 原生）：健康指标跟踪 + 人体结构点选 + 健康智能体对话。
// 完整 3D 可旋转解剖模型由 Web 桌面端 /hospital 承载；移动端对齐指标、结构检索与对话能力。

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { OptionChip } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import { getHealthOverview, healthChat, type HealthOverviewResult } from '@ihui/api-client'
import {
  buildHealthFallbackReply,
  isTransientHealthChatError,
  resolveStructureBrief,
  type AnatomySelection,
} from '@ihui/shared/health'
import type { OnToast } from '@ihui/types'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { PageShell } from '../../components/PageShell'
import { ErrorState } from '../../components/ScreenStates'
import { getTokens, type AppThemeMode } from '../../theme/tokens'
import { HealthBodyPanel } from './HealthBodyPanel'
import { HealthChatPanel, type HealthChatMessage } from './HealthChatPanel'
import type { DeviceHealthNative } from './health-device-sync'
import { HealthReportCard } from './HealthReportCard'
import { HealthTrackPanel } from './HealthTrackPanel'
import { createStyles } from './health-styles'

export interface HealthScreenProps {
  t: (key: string, values?: Record<string, string | number>) => string
  locale?: string
  colorScheme?: AppThemeMode
  onBack?: () => void
  onToast?: OnToast
  onConfirm?: (title: string, message: string, confirmText: string) => Promise<boolean>
  /** 宿主注入的设备健康数据桥；不传或无原生模块时手动录入仍可用。 */
  deviceHealthNative?: DeviceHealthNative | null
}

type HealthTab = 'track' | 'body' | 'chat'

export function HealthScreen({
  t,
  locale = 'zh-CN',
  colorScheme = 'light',
  onBack,
  onToast,
  onConfirm,
  deviceHealthNative,
}: HealthScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [tab, setTab] = useState<HealthTab>('track')
  const [overview, setOverview] = useState<HealthOverviewResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const seqRef = useRef(0)

  const load = useCallback(async () => {
    const seq = (seqRef.current += 1)
    setLoadError(null)
    try {
      const res = await getHealthOverview(30)
      if (seq !== seqRef.current) return
      if (!res.success) {
        setLoadError(res.error || t('health.loadError'))
        return
      }
      setOverview(res.data)
    } catch (err) {
      if (seq !== seqRef.current) return
      setLoadError(err instanceof Error ? err.message : t('health.loadError'))
    } finally {
      if (seq === seqRef.current) setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const [selection, setSelection] = useState<AnatomySelection | null>(null)
  const brief = useMemo(() => (selection ? resolveStructureBrief(selection) : null), [selection])

  const [messages, setMessages] = useState<HealthChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  const handleSend = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? chatInput).trim()
      if (!text || sending) return
      const history = messages.slice(-8)
      setMessages([...messages, { role: 'user', content: text }])
      setChatInput('')
      setChatError(null)
      setSending(true)
      try {
        const res = await healthChat({ message: text, selection, history })
        if (!res.success) {
          const raw = res.error || ''
          if (isTransientHealthChatError(raw, res.status)) {
            setMessages((prev) => [
              ...prev,
              { role: 'assistant', content: buildHealthFallbackReply(brief) },
            ])
            return
          }
          setChatError(raw || t('health.chatFail'))
          return
        }
        setMessages((prev) => [...prev, { role: 'assistant', content: res.data.content }])
        if (res.data.autoRecorded || res.data.autoReported) {
          onToast?.(t(res.data.autoReported ? 'health.autoSavedReport' : 'health.autoSaved'))
          void load()
        }
      } catch (err) {
        const raw = err instanceof Error ? err.message : ''
        if (isTransientHealthChatError(raw)) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: buildHealthFallbackReply(brief) },
          ])
          return
        }
        setChatError(raw || t('health.chatFail'))
      } finally {
        setSending(false)
      }
    },
    [brief, chatInput, load, messages, onToast, selection, sending, t],
  )

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header colorScheme={colorScheme}>
          {onBack ? (
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          ) : null}
          <Text>{t('health.title')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('health.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="health-hero"
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.wrap}>
          <OptionChip
            label={t('health.tabs.track')}
            selected={tab === 'track'}
            onPress={() => setTab('track')}
            variant="soft"
            role="tab"
          />
          <OptionChip
            label={t('health.tabs.body')}
            selected={tab === 'body'}
            onPress={() => setTab('body')}
            variant="soft"
            role="tab"
          />
          <OptionChip
            label={t('health.tabs.chat')}
            selected={tab === 'chat'}
            onPress={() => setTab('chat')}
            variant="soft"
            role="tab"
          />
        </View>

        {tab === 'track' ? (
          overview ? (
            <>
              <HealthReportCard
                t={t}
                styles={styles}
                locale={locale}
                colorScheme={colorScheme}
                reports={overview.reports ?? []}
              />
              <HealthTrackPanel
                t={t}
                styles={styles}
                locale={locale}
                overview={overview}
                deviceHealthNative={deviceHealthNative}
                onReload={load}
                onToast={onToast}
                onConfirm={onConfirm}
              />
            </>
          ) : loading ? (
            <View style={styles.card}>
              <Text style={styles.muted}>{t('health.loading')}</Text>
            </View>
          ) : (
            <ErrorState
              dense
              message={loadError || t('health.loadError')}
              onRetry={() => {
                setLoading(true)
                void load()
              }}
              colorScheme={colorScheme}
            />
          )
        ) : null}

        {tab === 'body' ? (
          <HealthBodyPanel
            t={t}
            styles={styles}
            colorScheme={colorScheme}
            selection={selection}
            brief={brief}
            onSelect={(next) => setSelection(next)}
            onAsk={() => setTab('chat')}
            onClear={() => setSelection(null)}
          />
        ) : null}

        {tab === 'chat' ? (
          <HealthChatPanel
            t={t}
            styles={styles}
            messages={messages}
            input={chatInput}
            sending={sending}
            error={chatError}
            brief={brief}
            onInputChange={(value) => {
              setChatInput(value)
              setChatError(null)
            }}
            onSend={(text) => void handleSend(text)}
            onClearSelection={() => setSelection(null)}
          />
        ) : null}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
