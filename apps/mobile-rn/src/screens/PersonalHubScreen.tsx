// © 2026 IHUI AI (智汇AI) · 版权所有者: 李
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  getHubInbox,
  markHubItemRead,
  sendHubTurn,
  syncHubInbox,
  type HubInboxView,
} from '@ihui/api-client'
import { PersonalHubScreen as SharedPersonalHubScreen } from '@ihui/rn-app'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

function newClientTurnId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function PersonalHubScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [view, setView] = useState<HubInboxView | null>(null)
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [markingId, setMarkingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true)
      else setLoading(true)
      try {
        const next = await getHubInbox()
        setView(next)
        setError(null)
      } catch (e) {
        setError(toFriendlyOr(e, t('common.loadFailed')))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [t],
  )

  useEffect(() => {
    void load()
  }, [load])

  const submit = useCallback(async () => {
    const text = draft.trim()
    if (text.length === 0 || submitting) return
    setSubmitting(true)
    setFeedback(null)
    try {
      const result = await sendHubTurn({ text, channel: 'mobile', clientTurnId: newClientTurnId() })
      setDraft('')
      if (result.destination === 'record') {
        setFeedback(t('hub.noted'))
      } else if (result.destination === 'defer') {
        setFeedback(t('hub.deferred'))
      } else if (result.disposition === 'accepted') {
        const started = result.dispatched.filter((row) => !row.error).length
        setFeedback(t('hub.created', { count: started }))
      } else if (result.disposition === 'duplicate') {
        setFeedback(t('hub.duplicate'))
      } else {
        setFeedback(t('hub.notAccepted', { disposition: result.disposition }))
      }
      await load(true)
    } catch (e) {
      setFeedback(t('hub.actionFailed', { message: toFriendlyOr(e, t('common.error')) }))
    } finally {
      setSubmitting(false)
    }
  }, [draft, load, submitting, t])

  const sync = useCallback(async () => {
    setSyncing(true)
    setFeedback(null)
    try {
      const next = await syncHubInbox()
      setView(next)
      setError(null)
    } catch (e) {
      setFeedback(t('hub.actionFailed', { message: toFriendlyOr(e, t('common.error')) }))
    } finally {
      setSyncing(false)
    }
  }, [t])

  const markRead = useCallback(
    async (itemId: string) => {
      setMarkingId(itemId)
      try {
        await markHubItemRead(itemId)
        await load(true)
      } catch (e) {
        setFeedback(t('hub.actionFailed', { message: toFriendlyOr(e, t('common.error')) }))
      } finally {
        setMarkingId(null)
      }
    },
    [load, t],
  )

  return (
    <SharedPersonalHubScreen
      t={t}
      view={view}
      loading={loading}
      refreshing={refreshing}
      syncing={syncing}
      submitting={submitting}
      markingId={markingId}
      error={error}
      feedback={feedback}
      draft={draft}
      colorScheme={resolvedTheme}
      onDraftChange={setDraft}
      onSubmit={() => void submit()}
      onSync={() => void sync()}
      onRefresh={() => void load(true)}
      onMarkRead={(id: string) => void markRead(id)}
      onBack={() => navigation.goBack()}
    />
  )
}
