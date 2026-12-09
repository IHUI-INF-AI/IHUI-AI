// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管(mobile-rn 宿主,2026-12-04 立;同日改接共享会话层)。
 *
 * 屏体与状态层都住在 `@ihui/rn-app`(与小程序同一份),本文件只做平台上必须由
 * 本端完成的两件事:把 `fetchApi` 接给共享 hook、把 AsyncStorage 接给它。
 * 会话 ID 现在会落盘 —— 进程被系统回收后再进来能接着上次那段聊,不是从空态开始。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigation, useNavigationState } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import AsyncStorage from '@react-native-async-storage/async-storage'

import { fetchApi } from '@ihui/api-client'
import {
  MasterScreen as SharedMasterScreen,
  useMasterAgents,
  useMasterArtifacts,
  useMasterChat,
  type MasterArtifactApiPayload,
  type MasterChatStorage,
  type MasterRequest,
} from '@ihui/rn-app'
import { RN_ORIGIN_ROUTES, originFromRoute } from '@ihui/rn-app/features/master/master-origin'
import { useMasterPulse } from '@ihui/rn-app/features/master/use-master-pulse'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { masterStream } from '../api/master-stream'
import { useVoiceRecorder } from '../hooks/use-voice-recorder'
import { useTtsPlayback } from '../hooks/use-tts-playback'
import { WEB_BASE_URL } from '../lib/config'

type Nav = NativeStackNavigationProp<RootStackParamList, 'Master'>

/** AsyncStorage 本身就是 Promise 口径,这里只做形状对齐,不加一层无意义的包装逻辑。 */
const storage: MasterChatStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
}

/** 两端共用同一个请求实现(@ihui/api-client),所以这里没有平台分支。 */
const request: MasterRequest = (url, init) => fetchApi(url, init)

export function MasterScreen() {
  const navigation = useNavigation<Nav>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const chat = useMasterChat({ request, stream: masterStream, storage })
  // 智能体管理(2026-12-06):清单与删除走共享 hook,屏只负责画。
  const agents = useMasterAgents({ request })
  // 总管三态(2026-12-09):在跑/待确认/失败常驻，判据与 Web 同源。
  const pulse = useMasterPulse({
    loadRuns: async () => {
      const res = await fetchApi<{
        items?: Array<{ status?: string; createdAt?: string }>
      }>(`${WEB_BASE_URL}/api/agent-registry/runs`, { params: { limit: 100, excludeHidden: 1 } })
      if (!res.success) throw new Error()
      return res.data?.items ?? []
    },
    loadPending: async () => {
      const res = await fetchApi<{ items?: unknown[]; total?: number }>(
        `${WEB_BASE_URL}/api/agent-registry/approvals`,
        { params: { status: 'pending', limit: 1 } },
      )
      if (!res.success) throw new Error()
      return res.data?.total ?? res.data?.items?.length ?? 0
    },
  })

  /**
   * 会话产物（2026-12-09）：输入框上方那条「产物 N」的计数来源。
   * 发送中不刷（产物是总管跑完才落盘的，中途刷只会拿到旧值）；
   * 发送结束、切会话、进程恢复时各同步一次。
   */
  const artifacts = useMasterArtifacts({
    load: async (sessionId) => {
      const res = await fetchApi<MasterArtifactApiPayload>(`${WEB_BASE_URL}/api/master/artifacts`, {
        params: { sessionId },
      })
      if (!res.success) throw new Error()
      return res.data ?? {}
    },
  })
  const { sync: syncArtifacts } = artifacts

  useEffect(() => {
    void syncArtifacts(chat.sessionId ?? null)
  }, [chat.sessionId, chat.sending, syncArtifacts])

  /**
   * 语音输入（2026-12-09）：点一下录、再点一下停，转写完成直接发出去。
   * 与首页/智能体对话页同一条录音腿（expo-audio → ai-service /api/voice/stt），
   * 不在这屏另造一套录音实现。
   */
  const [voiceError, setVoiceError] = useState('')
  /**
   * 连续对话（2026-12-09）：开启后说完一句自动转写发送、回答结束自动接着听。
   * 断句靠 useVoiceRecorder 的静音检测（说过话后闭口 1.2 秒即收尾）；
   * 没权限/转写被拒立刻退出连续模式，绝不无限重录。
   */
  const [handsFree, setHandsFree] = useState(false)
  const handsFreeRef = useRef(false)
  const voiceStartRef = useRef<() => void>(() => {})
  const stopHandsFree = () => {
    handsFreeRef.current = false
    setHandsFree(false)
  }
  const voice = useVoiceRecorder({
    autoStopOnSilenceMs: handsFree ? 1200 : 0,
    onComplete: (text) => {
      const trimmed = text.trim()
      if (trimmed) {
        setVoiceError('')
        void chat.send(trimmed)
        return
      }
      if (!handsFreeRef.current) return
      // 静音收尾/没说话：隔一瞬再开，别和转写的 finally 抢状态
      setTimeout(() => {
        if (handsFreeRef.current) voiceStartRef.current()
      }, 250)
    },
    onUnavailable: () => {
      stopHandsFree()
      setVoiceError(t('masterVoice.unavailable'))
    },
    onSttFailed: () => {
      stopHandsFree()
      setVoiceError(t('home.recordStartRetry'))
    },
  })
  voiceStartRef.current = () => voice.start()

  /**
   * 朗读回复（2026-12-09）：连续对话的最后一块 —— 回复读出来，读完自动接回麦克风。
   * 手动点某条回复的喇叭也走这里；不在连续模式时 onEnded 不接力续听。
   */
  const messagesRef = useRef(chat.messages)
  messagesRef.current = chat.messages
  const scheduleListen = (delay: number) => {
    setTimeout(() => {
      if (handsFreeRef.current) voiceStartRef.current()
    }, delay)
  }
  const tts = useTtsPlayback({
    onEnded: () => scheduleListen(250),
    onError: () => scheduleListen(250),
  })

  // 回答结束自动续听：只在 sending 由 true 落回 false 的那一下触发，避免和
  // 「点停 → 等转写」的中间态抢录音（那时 recording/transcribing 还没落定）。
  const prevSendingRef = useRef(chat.sending)
  useEffect(() => {
    const wasSending = prevSendingRef.current
    prevSendingRef.current = chat.sending
    if (!wasSending || chat.sending || !handsFreeRef.current) return
    if (voice.recording || voice.transcribing) return
    const last = [...messagesRef.current]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.error && m.content.trim())
    if (last) {
      // 连续对话：先把回复读出来，读完（或读失败）再由 tts 回调接回麦克风
      void tts.speak(last.id, last.content)
      return
    }
    const timer = setTimeout(() => {
      if (handsFreeRef.current) voiceStartRef.current()
    }, 300)
    return () => clearTimeout(timer)
  }, [chat.sending, voice.recording, voice.transcribing, tts.speak])

  const toggleHandsFree = () => {
    if (handsFreeRef.current) {
      handsFreeRef.current = false
      setHandsFree(false)
      // 退出即停：正在录的半句不发送（退出是「别听了」，不是「把半句发出去」）
      if (voice.recording) void voice.cancel()
      return
    }
    handsFreeRef.current = true
    setHandsFree(true)
    setVoiceError('')
    voice.start()
  }

  /**
   * 导航栈里紧挨总管的那一页就是"用户从哪来"。取不到(栈只有总管一层)时
   * 不显示感知条 —— 空来源比假来源安全(见 master-origin.ts 的登记口径)。
   */
  const originRoute = useNavigationState((state) => {
    const routes = state?.routes ?? []
    return routes.length >= 2 ? routes[routes.length - 2] : null
  })
  const origin = useMemo(
    () =>
      originRoute
        ? originFromRoute(
            RN_ORIGIN_ROUTES,
            originRoute.name,
            originRoute.params as Record<string, unknown> | undefined,
          )
        : null,
    [originRoute],
  )

  return (
    <SharedMasterScreen
      colorScheme={resolvedTheme}
      messages={chat.messages}
      sending={chat.sending}
      errorText={chat.errorText || undefined}
      restoring={chat.restoring}
      sessions={chat.sessions}
      sessionsLoading={chat.sessionsLoading}
      currentSessionId={chat.sessionId}
      onSend={(text) => void chat.send(text)}
      onNewSession={chat.newSession}
      onOpenSession={(id) => void chat.openSession(id)}
      onDeleteSession={(id) => void chat.deleteSession(id)}
      onRefreshSessions={() => void chat.refreshSessions()}
      onBack={() => navigation.goBack()}
      originPageName={origin?.pageName ?? null}
      originEntityId={origin?.entityId ?? null}
      originPathname={origin?.pathname ?? null}
      agents={agents.items}
      agentsLoading={agents.loading}
      agentDeleteBusyId={agents.deletingId}
      agentDeleteError={agents.errorText}
      onRefreshAgents={() => void agents.refresh()}
      onDeleteAgent={(id) => void agents.remove(id)}
      agentDraftLoader={agents.loadDraft}
      agentDraftSaver={agents.saveDraft}
      // 2026-12-09：手机上也能新建智能体 —— 与 Web 面板同一条 POST，
      // 机器名由 @ihui/shared 的 masterAgentSlug 生成，成功即重拉清单。
      onCreateAgent={agents.createDefinition}
      agentCreating={agents.creating}
      agentCreateError={agents.createError}
      createAgentLabel={t('masterAgents.create')}
      onOpenAgent={(id) => navigation.navigate('AgentDetail', { id })}
      onDeleteDefinition={(id) => void agents.removeDefinition(id)}
      definitionDeleteBusyId={agents.definitionDeletingId}
      definitionDeleteError={agents.definitionDeleteError}
      onOpenTasks={() => navigation.navigate('MasterTasks')}
      onOpenApprovals={() => navigation.navigate('MasterApprovals')}
      onOpenArtifacts={() => {
        if (chat.sessionId) navigation.navigate('MasterArtifacts', { sessionId: chat.sessionId })
      }}
      artifactsCount={artifacts.items.length}
      onVoiceToggle={() => {
        if (voice.recording) void voice.stop()
        else voice.start()
      }}
      voiceRecording={voice.recording}
      voiceBusy={voice.transcribing}
      voiceErrorText={voiceError}
      onVoiceHandsFreeToggle={toggleHandsFree}
      voiceHandsFree={handsFree}
      voiceHandsFreeLabel={t('masterVoice.handsFree')}
      voiceStatusText={
        handsFree
          ? voice.recording
            ? t('masterVoice.listening')
            : t('masterVoice.continueAfterReply')
          : ''
      }
      onSpeakMessage={(id, text) => void tts.speak(id, text)}
      speakingMessageId={tts.speakingId}
      onStopSpeak={tts.stop}
      speakLabel={t('masterVoice.speak')}
      stopSpeakLabel={t('masterVoice.stopSpeak')}
      pulse={pulse}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
