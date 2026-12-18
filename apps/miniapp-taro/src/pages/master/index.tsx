// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 · 小程序页(2026-12-04 立;同日改接共享会话层)。
 *
 * 屏体与状态层都是 `@ihui/rn-app` 的同一份,本文件只剩小程序端必须自己做的一件事:
 * 把 Taro storage 接给共享 hook。刻意走 deep path 引 hook 而不是包根 ——
 * 包根会把整棵 app 模块图拉进主包(主包硬上限 2,097,152 B 的教训见 pages/agent-market)。
 */
import { useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import { MasterScreen as SharedMasterScreen } from '@ihui/rn-app/features/master/MasterScreen'
import { useMasterChat } from '@ihui/rn-app/features/master/use-master-chat'
// 智能体清单 hook 同样走 deep path:包根会把整棵 app 模块图拉进主包
import { useMasterAgents } from '@ihui/rn-app/features/master/use-master-agents'
import { useMasterPulse } from '@ihui/rn-app/features/master/use-master-pulse'
import {
  useMasterArtifacts,
  type MasterArtifactApiPayload,
} from '@ihui/rn-app/features/master/use-master-artifacts'
import type { MasterChatStorage, MasterRequest } from '@ihui/rn-app/features/master/use-master-chat'
import {
  TARO_ORIGIN_ROUTES,
  originFromRoute,
  type MasterOrigin,
} from '@ihui/rn-app/features/master/master-origin'

import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'
import { masterStream } from '@/api/master-stream'
import { BASE_URL } from '@/utils/api-config'
import { useTtsPlayback } from '@/utils/tts-playback'
import streamingRecognizer from '@/utils/streaming-recognizer'

/**
 * Taro storage 是同步 API,hook 要 Promise 口径 —— 用 Promise.resolve 包一层。
 * 取不到值(mini 端返回空串)一律归一成 null,免得空串被当成一个合法会话 ID。
 */
const storage: MasterChatStorage = {
  getItem: (key) => {
    const raw = Taro.getStorageSync(key)
    return Promise.resolve(typeof raw === 'string' && raw ? raw : null)
  },
  setItem: (key, value) => Promise.resolve(Taro.setStorageSync(key, value)),
  removeItem: (key) => Promise.resolve(Taro.removeStorageSync(key)),
}

/** 与 RN 同一个请求实现(@ihui/api-client),两端无平台分支。 */
const request: MasterRequest = (url, init) => fetchApi(url, init)

export default function MasterPage() {
  const { resolvedTheme } = useTheme()
  const chat = useMasterChat({ request, stream: masterStream, storage })
  const agents = useMasterAgents({ request })
  // 总管三态(2026-12-09):与 RN、Web 同一条判据。
  const pulse = useMasterPulse({
    loadRuns: async () => {
      const res = await fetchApi<{
        items?: Array<{ status?: string; createdAt?: string }>
      }>(`${BASE_URL}/agent-registry/runs`, { params: { limit: 100, excludeHidden: 1 } })
      if (!res.success) throw new Error()
      return res.data?.items ?? []
    },
    loadPending: async () => {
      const res = await fetchApi<{ items?: unknown[]; total?: number }>(
        `${BASE_URL}/agent-registry/approvals`,
        { params: { status: 'pending', limit: 1 } },
      )
      if (!res.success) throw new Error()
      return res.data?.total ?? res.data?.items?.length ?? 0
    },
  })

  /**
   * 会话产物（2026-12-09）：输入框上方「产物 N」的计数来源，与 RN 同一份 hook。
   * 发送中不刷（产物在总管跑完才落盘），发送结束/切会话时各同步一次。
   */
  const artifacts = useMasterArtifacts({
    load: async (sessionId) => {
      const res = await fetchApi<MasterArtifactApiPayload>(`${BASE_URL}/master/artifacts`, {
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
   * 语音输入（2026-12-09）：与小程序 AI 对话页同一条录音腿
   * （Taro.getRecorderManager → ai-service /api/voice/stt），点一下录、再点一下停。
   * 转写结果直接发出去；录音中页面被卸载时 cancel，避免后台一直占着麦克风。
   */
  const [voiceRecording, setVoiceRecording] = useState(false)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  /**
   * 连续对话（2026-12-09）：小程序没有音量接口（RecorderManager 只给编码后的帧，
   * 算不出静音），这一端做「半自动」——说完点一下麦克风结束，总管回答完自动接着听。
   * 不假装全自动：全自动断句需要端侧音量检测，平台给不了。
   */
  const [handsFree, setHandsFree] = useState(false)
  const handsFreeRef = useRef(false)
  const startVoiceRef = useRef<(ms?: number) => void>(() => {})
  const sendRef = useRef(chat.send)
  sendRef.current = chat.send
  /**
   * 最新一轮消息：续听 effect 要取「最后一条总管回复」来朗读，
   * 不能把 messages 放进 effect 依赖 —— 消息每渲染都换引用，会把续听触发成连发。
   */
  const messagesRef = useRef(chat.messages)
  messagesRef.current = chat.messages

  /**
   * 连续对话续听：播完/播不了都接回麦克风；延迟一点避开播放器收尾与转写 finally。
   * 只用 ref 判状态，函数本身每次渲染重建也不会捕获旧值。
   */
  const scheduleListen = (delay: number) => {
    setTimeout(() => {
      if (handsFreeRef.current) startVoiceRef.current(1200)
    }, delay)
  }

  /**
   * 朗读回复（2026-12-09）：连续对话的最后一块 —— 回复能被读出来，
   * 读完再自动接回麦克风，整个循环不用看屏、不用点按钮。
   * 手动点某条回复的喇叭同样走这里；不在连续模式时不接力续听。
   */
  const tts = useTtsPlayback({
    onEnded: () => scheduleListen(200),
    onError: () => scheduleListen(200),
  })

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
      // 出错就退出连续，别在坏掉的录音链上无限重试
      handsFreeRef.current = false
      setHandsFree(false)
      setVoiceError(String(message ?? ''))
    })
    // done = 本次录音收尾（有没有文字都会来）：空录音也复位转写态，不让按钮卡死
    streamingRecognizer.on('done', () => {
      setVoiceRecording(false)
      setVoiceBusy(false)
    })
    return () => {
      streamingRecognizer.cancel()
      // 单例回调没有 off：卸载时换成空实现，不让上一页的发送逻辑吃到下一轮结果。
      streamingRecognizer.on('final', () => {})
      streamingRecognizer.on('error', () => {})
      streamingRecognizer.on('done', () => {})
    }
  }, [])

  const startVoice = (autoStopOnSilenceMs?: number) => {
    if (streamingRecognizer.getIsRecording()) return
    setVoiceError('')
    void streamingRecognizer.startRecognizing({ autoStopOnSilenceMs }).then(
      () => setVoiceRecording(true),
      () => {
        setVoiceRecording(false)
        setVoiceBusy(false)
        handsFreeRef.current = false
        setHandsFree(false)
        setVoiceError('麦克风没开起来，检查权限后再试')
      },
    )
  }
  startVoiceRef.current = startVoice

  const toggleVoice = () => {
    if (voiceRecording) {
      setVoiceRecording(false)
      setVoiceBusy(true)
      void streamingRecognizer.stopRecognizing()
      return
    }
    startVoice(handsFreeRef.current ? 1200 : undefined)
  }

  // 回答结束自动续听：只在 sending 由 true 落回 false 那一下开新一段（带静音断句）
  const prevSendingRef = useRef(chat.sending)
  useEffect(() => {
    const wasSending = prevSendingRef.current
    prevSendingRef.current = chat.sending
    if (!wasSending || chat.sending || !handsFreeRef.current) return
    if (voiceRecording || voiceBusy) return
    const last = [...messagesRef.current]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.error && m.content.trim())
    if (last) {
      // 连续对话：先把回复读出来，读完（或读失败）再由 tts 回调接回麦克风
      void tts.speak(last.id, last.content)
      return
    }
    const timer = setTimeout(() => {
      if (handsFreeRef.current) startVoiceRef.current(1200)
    }, 300)
    return () => clearTimeout(timer)
  }, [chat.sending, voiceRecording, voiceBusy, tts.speak])

  const toggleHandsFree = () => {
    if (handsFreeRef.current) {
      handsFreeRef.current = false
      setHandsFree(false)
      // 退出即停：正在录的半句不发送
      if (streamingRecognizer.getIsRecording()) streamingRecognizer.cancel()
      setVoiceRecording(false)
      setVoiceBusy(false)
      return
    }
    handsFreeRef.current = true
    setHandsFree(true)
    startVoice(1200)
  }

  /**
   * 来源页:小程序页面栈里紧挨总管的那一页。
   * 必须挂在 useDidShow 上而不是 useMemo([]) —— 页面实例会被栈复用,
   * 用户可能从订单进来聊完、返回、再从钱包进来,来源要跟着重算。
   */
  const [origin, setOrigin] = useState<MasterOrigin | null>(null)
  Taro.useDidShow(() => {
    const pages = Taro.getCurrentPages()
    const prev = pages.length >= 2 ? pages[pages.length - 2] : null
    const route = prev?.route
    /**
     * 页面参数:微信原生与 Taro 3 都叫 `options`,Taro 4 的类型注释把 `options` 写成了
     * "组件选项"、另有一支叫 `params` —— 两处都取一次,谁在就用谁,避免整个
     * entityParam(订单号/考试 ID 这类记录号)静默失效。
     */
    const carrier = prev as unknown as {
      options?: Record<string, unknown>
      params?: Record<string, unknown>
    }
    const params = carrier?.options ?? carrier?.params
    setOrigin(route ? originFromRoute(TARO_ORIGIN_ROUTES, route, params) : null)
  })

  return (
    <ThemeRoot>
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
        onBack={() => {
          // 小程序无导航栈可返时静默:页面本身是入口,返回键属可选项
          if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
        }}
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
        // 2026-12-09：小程序里也能新建智能体；提交链路与 Web/RN 同一条。
        onCreateAgent={agents.createDefinition}
        agentCreating={agents.creating}
        agentCreateError={agents.createError}
        onDeleteDefinition={(id) => void agents.removeDefinition(id)}
        definitionDeleteBusyId={agents.definitionDeletingId}
        definitionDeleteError={agents.definitionDeleteError}
        onOpenTasks={() => void Taro.navigateTo({ url: '/pkg-user/master-tasks/index' })}
        onOpenApprovals={() => void Taro.navigateTo({ url: '/pkg-user/master-approvals/index' })}
        onOpenArtifacts={() => {
          if (chat.sessionId) {
            void Taro.navigateTo({
              url: `/pkg-user/master-artifacts/index?sessionId=${encodeURIComponent(chat.sessionId)}`,
            })
          }
        }}
        artifactsCount={artifacts.items.length}
        onVoiceToggle={toggleVoice}
        voiceRecording={voiceRecording}
        voiceBusy={voiceBusy}
        voiceErrorText={voiceError}
        onVoiceHandsFreeToggle={toggleHandsFree}
        voiceHandsFree={handsFree}
        voiceHandsFreeLabel="连续对话"
        onSpeakMessage={(id, text) => void tts.speak(id, text)}
        speakingMessageId={tts.speakingId}
        onStopSpeak={tts.stop}
        voiceStatusText={
          handsFree ? (voiceRecording ? '在听，说完自动发送' : '回答完自动接着听') : ''
        }
        pulse={pulse}
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
