// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 子智能体单聊（mobile-rn 宿主，2026-12-16 立）。
 *
 * Web 驾驶舱每只智能体都有单独对话抽屉（不派单、不改配置，直接问它专长的事）；
 * 手机上此前只能经总管转述，聊不了「只跟它说」。屏体直接复用 `@ihui/rn-app` 的
 * `MasterScreen` 与 `useMasterChat`，只把接口前缀换成单聊端点：
 * - 会话列表/流式/删除：`/api/master/chat/{definitionId}/chat/*`（经 Next 重写到 ai-service）
 * - 历史回放：三端共用的 `/api/master/chat/history`
 * 会话指针按智能体分开存，换一只不会串历史。
 */
import { useMemo, useRef, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MasterScreen as SharedMasterScreen, useMasterChat } from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { masterStream } from '../api/master-stream'
import {
  masterChatStorage as storage,
  masterChatRequest as request,
} from '../utils/master-chat-bridge'
import { useVoiceRecorder } from '../hooks/use-voice-recorder'
import { MasterInputSlot } from '../components/chat/MasterInputSlot'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

const resolveMasterImageUrl = (url: string): string => resolveContentCoverUrl(url) ?? url

type Nav = NativeStackNavigationProp<RootStackParamList, 'MasterAgentChat'>
type ChatRoute = RouteProp<RootStackParamList, 'MasterAgentChat'>

export function MasterAgentChatScreen() {
  const navigation = useNavigation<Nav>()
  const route = useRoute<ChatRoute>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [voiceError, setVoiceError] = useState('')
  const composerRef = useRef<{ draft: string; setDraft: (text: string) => void } | null>(null)
  // 输入区走首页那张唯一统一的 AI 输入卡（InputArea），语音转写追加进草稿不覆盖已输入内容。
  const voiceRecorder = useVoiceRecorder({
    onComplete: (text) => {
      if (!text) return
      const composer = composerRef.current
      if (!composer) return
      composer.setDraft(composer.draft ? `${composer.draft} ${text}` : text)
    },
    onUnavailable: () => setVoiceError(t('home.micPermHint')),
    onSttFailed: () => setVoiceError(t('home.recordStartRetry')),
  })
  const agentId = String(route.params?.agentId ?? '')
  const agentName = (route.params?.name ?? '').trim()
  const displayName = agentName || '这个智能体'
  // 聊清楚了要它干活：退回总管并预填「@名字 」，和 Web 单聊右上角「交给总管」同一路径。
  const delegateToMaster = agentName
    ? () =>
        navigation.navigate('Master', {
          prefill: `@${agentName} `,
          prefillToken: Date.now(),
        })
    : undefined

  // 共享 hook 会在 apiBase 后拼 `/chat`、`/chat/stream`、`/chat/sessions`；
  // 这里给到 `/api/master/chat/{id}`，最终是 `/api/master/chat/{id}/chat/*`，
  // 命中 Next rewrite 到 ai-service 的 `/api/v1/ai/master/agents/{id}/chat/*`。
  // 用站内相对路径走 fetchApi，使其享受 API_BASE_URL 的直连优先与自动回退。
  const apiBase = useMemo(() => `/api/master/chat/${encodeURIComponent(agentId)}`, [agentId])
  const historyBase = useMemo(() => '/api/master', [])

  const chat = useMasterChat({
    request,
    stream: masterStream,
    storage,
    storageKey: `ihui.master.agentchat.${agentId}`,
    apiBase,
    historyBase,
  })

  const welcomeLines = useMemo(
    () => [
      `这是和「${displayName}」的单独对话`,
      '不派单、不改配置，直接问它专长的事',
      '要它干活，回总管 @它 下任务',
    ],
    [displayName],
  )

  return (
    <SharedMasterScreen
      colorScheme={resolvedTheme}
      masterName={displayName}
      messages={chat.messages}
      resolveImageUrl={resolveMasterImageUrl}
      sending={chat.sending}
      errorText={chat.errorText || voiceError || undefined}
      restoring={chat.restoring}
      renderComposer={(state) => {
        composerRef.current = { draft: state.draft, setDraft: state.setDraft }
        return (
          <MasterInputSlot
            state={{
              ...state,
              onVoiceToggle: () => {
                if (voiceRecorder.recording) void voiceRecorder.stop()
                else void voiceRecorder.start()
              },
              voiceRecording: voiceRecorder.recording,
              voiceBusy: voiceRecorder.transcribing,
            }}
            onVoiceStart={() => void voiceRecorder.start()}
            onVoiceEnd={() => {
              if (voiceRecorder.recording) void voiceRecorder.stop()
            }}
            voiceDuration={voiceRecorder.duration}
            voiceLevel={voiceRecorder.level}
          />
        )
      }}
      sessions={chat.sessions}
      sessionsLoading={chat.sessionsLoading}
      currentSessionId={chat.sessionId}
      onSend={(text) => void chat.send(text)}
      onNewSession={chat.newSession}
      onOpenSession={(id) => void chat.openSession(id)}
      onDeleteSession={(id) => void chat.deleteSession(id)}
      onRenameSession={(id, title) => chat.renameSession(id, title)}
      onRefreshSessions={() => void chat.refreshSessions()}
      memoryNotice={chat.memoryNotice}
      onDismissMemoryNotice={chat.dismissMemoryNotice}
      onUndoMemoryNotice={chat.undoMemoryNotice}
      onBack={() => navigation.goBack()}
      welcomeLines={welcomeLines}
      placeholder={`问「${displayName}」任何事，它按自己的专长回答`}
      onDelegateToMaster={delegateToMaster}
      delegateLabel={agentName ? `交给总管派活给「${agentName}」` : undefined}
    />
  )
}

export default MasterAgentChatScreen
