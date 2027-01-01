// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 · 子智能体单聊（小程序宿主，对齐 RN `apps/mobile-rn/src/screens/MasterAgentChatScreen.tsx`）。
 *
 * 屏体与共享会话层全部复用 `@ihui/rn-app` 的 `MasterScreen` + `useMasterChat`，
 * 本页只做小程序宿主该做的事：读路由参数、接 Taro 存储/请求/录音/朗读；
 * 接口前缀与 RN 同一条：`/api/master/chat/{definitionId}/chat/*` + 历史 `/api/master/chat/history`，
 * 会话指针按智能体分开存，换一只不会串历史。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'

import { MasterScreen as SharedMasterScreen } from '@ihui/rn-app/features/master/MasterScreen'
import { useMasterChat } from '@ihui/rn-app/features/master/use-master-chat'

import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'
import { masterStream } from '@/api/master-stream'
import { masterChatRequest as request, masterChatStorage as storage } from '@/utils/master-chat-bridge'
import { useTtsPlayback } from '@/utils/tts-playback'
import streamingRecognizer from '@/utils/streaming-recognizer'

export default function MasterAgentChatPage() {
  const { resolvedTheme } = useTheme()
  const router = useRouter()
  const agentId = String(router.params.agentId ?? '')
  const agentName = String(router.params.name ?? '').trim()
  const displayName = agentName || '这个智能体'

  const [voiceRecording, setVoiceRecording] = useState(false)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceError, setVoiceError] = useState('')

  const apiBase = useMemo(() => `/api/master/chat/${encodeURIComponent(agentId)}`, [agentId])
  const historyBase = '/api/master'
  const chat = useMasterChat({
    request,
    stream: masterStream,
    storage,
    storageKey: `ihui.master.agentchat.${agentId}`,
    apiBase,
    historyBase,
  })
  const sendRef = useRef(chat.send)
  sendRef.current = chat.send

  const tts = useTtsPlayback()

  useEffect(() => {
    streamingRecognizer.on('final', (text) => {
      setVoiceRecording(false)
      setVoiceBusy(false)
      setVoiceError('')
      const trimmed = String(text ?? '').trim()
      if (trimmed) void sendRef.current(trimmed)
    })
    streamingRecognizer.on('error', (message) => {
      setVoiceRecording(false)
      setVoiceBusy(false)
      setVoiceError(String(message ?? ''))
    })
    streamingRecognizer.on('done', () => {
      setVoiceRecording(false)
      setVoiceBusy(false)
    })
    return () => {
      streamingRecognizer.cancel()
      streamingRecognizer.on('final', () => {})
      streamingRecognizer.on('error', () => {})
      streamingRecognizer.on('done', () => {})
    }
  }, [])

  const toggleVoice = () => {
    if (voiceRecording) {
      setVoiceRecording(false)
      setVoiceBusy(true)
      void streamingRecognizer.stopRecognizing()
      return
    }
    if (streamingRecognizer.getIsRecording()) return
    setVoiceError('')
    void streamingRecognizer.startRecognizing({}).then(
      () => setVoiceRecording(true),
      () => {
        setVoiceRecording(false)
        setVoiceBusy(false)
        setVoiceError('麦克风没开起来，检查权限后再试')
      },
    )
  }

  const welcomeLines = useMemo(
    () => [
      `这是和「${displayName}」的单独对话`,
      '不派单、不改配置，直接问它专长的事',
      '要它干活，回总管 @它 下任务',
    ],
    [displayName],
  )

  const delegateToMaster = agentName
    ? () => {
        Taro.eventCenter.trigger('master:prefill', {
          draft: `@${agentName} `,
          token: Date.now(),
        })
        if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
      }
    : undefined

  return (
    <ThemeRoot>
      <SharedMasterScreen
        colorScheme={resolvedTheme}
        masterName={displayName}
        messages={chat.messages}
        sending={chat.sending}
        errorText={chat.errorText || voiceError || undefined}
        restoring={chat.restoring}
        sessions={chat.sessions}
        sessionsLoading={chat.sessionsLoading}
        currentSessionId={chat.sessionId}
        onSend={(text) => void chat.send(text)}
        onStop={() => chat.stop()}
        onNewSession={chat.newSession}
        onOpenSession={(id) => void chat.openSession(id)}
        onDeleteSession={(id) => void chat.deleteSession(id)}
        onRenameSession={(id, title) => chat.renameSession(id, title)}
        onRefreshSessions={() => void chat.refreshSessions()}
        memoryNotice={chat.memoryNotice}
        onDismissMemoryNotice={chat.dismissMemoryNotice}
        onUndoMemoryNotice={chat.undoMemoryNotice}
        onBack={() => {
          if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
        }}
        welcomeLines={welcomeLines}
        placeholder={`问「${displayName}」任何事，它按自己的专长回答`}
        onDelegateToMaster={delegateToMaster}
        delegateLabel={agentName ? `交给总管派活给「${agentName}」` : undefined}
        onVoiceToggle={toggleVoice}
        voiceRecording={voiceRecording}
        voiceBusy={voiceBusy}
        voiceErrorText={voiceError}
        onSpeakMessage={(id, text) => void tts.speak(id, text)}
        speakingMessageId={tts.speakingId}
        onStopSpeak={tts.stop}
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
