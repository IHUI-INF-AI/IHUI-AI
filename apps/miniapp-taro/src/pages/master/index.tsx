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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import {
  buildRunFollowupText,
  countTodaySchedules,
  getMasterStarterPromptItems,
  type TodayScheduleLite,
} from '@ihui/shared'
import { MasterScreen as SharedMasterScreen } from '@ihui/rn-app/features/master/MasterScreen'
import { parseMasterHealthPayload } from '@ihui/rn-app/features/master/master-health-meta'
import { useMasterChat } from '@ihui/rn-app/features/master/use-master-chat'
// 智能体清单 hook 同样走 deep path:包根会把整棵 app 模块图拉进主包
import { useMasterAgents } from '@ihui/rn-app/features/master/use-master-agents'
import { useMasterPulse } from '@ihui/rn-app/features/master/use-master-pulse'
import { useMasterMemory } from '@ihui/rn-app/features/master/use-master-memory'
import { useMasterPersona } from '@ihui/rn-app/features/master/use-master-persona'
import { useMasterReports } from '@ihui/rn-app/features/master/use-master-reports'
import { useMasterMorningBrief } from '@ihui/rn-app/features/master/use-master-morning-brief'
import { useMasterStarterRole } from '@ihui/rn-app/features/master/use-master-starter-role'
import { useMasterNudge } from '@ihui/rn-app/features/master/use-master-nudge'
import {
  useMasterArtifacts,
  type MasterArtifactApiPayload,
} from '@ihui/rn-app/features/master/use-master-artifacts'
import {
  masterChatRequest as request,
  masterChatStorage as storage,
} from '@/utils/master-chat-bridge'
import {
  TARO_ORIGIN_ROUTES,
  originFromRoute,
  type MasterOrigin,
} from '@ihui/rn-app/features/master/master-origin'

import ThemeRoot from '@/components/ThemeRoot'
import { useI18n } from '@/i18n'
import { useTheme } from '@/rn-compat/theme'
import { masterStream } from '@/api/master-stream'
import { BASE_URL } from '@/utils/api-config'
import { useTtsPlayback } from '@/utils/tts-playback'
import streamingRecognizer from '@/utils/streaming-recognizer'

/** 复制到剪贴板：小程序走 Taro 剪贴板桥；回执按共享屏「复制成功」契约给布尔值。 */
async function copyText(text: string): Promise<boolean> {
  try {
    await Taro.setClipboardData({ data: text })
    return true
  } catch {
    return false
  }
}

export default function MasterPage() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  // 空态开口示例跟随当前语言（此前硬编码中文，切英日韩仍是中文）。
  const [starterRole, setStarterRole] = useMasterStarterRole(storage)
  const starterPrompts = useMemo(
    () => getMasterStarterPromptItems(t, { role: starterRole }),
    [t, starterRole],
  )
  const chat = useMasterChat({ request, stream: masterStream, storage })
  const agents = useMasterAgents({ request })
  // 页面可见性：与 RN useIsFocused 同口径，失焦/后台时停掉留言条与晨报轮询。
  const [pageActive, setPageActive] = useState(true)
  Taro.useDidHide(() => setPageActive(false))
  // 记忆 / 沟通偏好 / 值班汇报 / 晨报 / 留言条：与 RN 用同一批共享 hook。
  const memory = useMasterMemory(request)
  const persona = useMasterPersona(request)
  const reports = useMasterReports({ request, enabled: pageActive })
  const morningBrief = useMasterMorningBrief({ request, storage, enabled: pageActive })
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
   * 今日总账 + 体检角标（2026-12-23 对齐 RN 总管）：与 RN 同一份接口与解析口径；
   * 定时任务数用于今日总账卡，体检 critical 数用于「更多」菜单角标。
   */
  const [todaySchedule, setTodaySchedule] = useState<number | null>(null)
  const [todayScheduleLoading, setTodayScheduleLoading] = useState(true)
  const [healthCriticalCount, setHealthCriticalCount] = useState<number | null>(null)
  const fetchTodayBoard = useCallback(async () => {
    const [scheduleResult, healthResult] = await Promise.allSettled([
      fetchApi<{ items?: TodayScheduleLite[] }>(`${BASE_URL}/master/schedule`),
      fetchApi<unknown>(`${BASE_URL}/agent-registry/runs/health`, { params: { days: 7 } }),
    ])
    let schedule: number | null = null
    const items =
      scheduleResult.status === 'fulfilled' && scheduleResult.value.success
        ? scheduleResult.value.data?.items
        : undefined
    if (Array.isArray(items)) schedule = countTodaySchedules(items)
    let critical: number | null = null
    if (healthResult.status === 'fulfilled' && healthResult.value.success) {
      const payload = parseMasterHealthPayload(healthResult.value.data)
      critical = payload ? payload.counts.critical : null
    }
    return { schedule, critical }
  }, [])
  const refreshPulse = pulse.refresh
  const masterNudge = useMasterNudge({
    request,
    storage,
    sessionId: chat.sessionId,
    pending: pulse.pending,
    enabled: pageActive,
  })
  const refreshTodayBoard = useCallback(() => {
    setTodayScheduleLoading(true)
    refreshPulse()
    void fetchTodayBoard().then(({ schedule, critical }) => {
      setTodaySchedule(schedule)
      setHealthCriticalCount(critical)
      setTodayScheduleLoading(false)
    })
  }, [fetchTodayBoard, refreshPulse])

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
   * 流式中发送草稿：不打断当前回复，等本轮收尾后按队列发出（与 Web/RN 总管输入卡同契约）。
   */
  const pendingFollowUpRef = useRef<string | null>(null)
  useEffect(() => {
    if (chat.sending || !pendingFollowUpRef.current) return
    const text = pendingFollowUpRef.current
    pendingFollowUpRef.current = null
    void sendRef.current(text)
  }, [chat.sending])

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
  /** 子智能体单聊点「交给总管派活」退回本页时，把预填口令交给共享输入区（与 RN route.params.prefill 对齐）。 */
  const [prefill, setPrefill] = useState<{ draft: string; token: number } | null>(null)
  useEffect(() => {
    const onPrefill = (payload?: { draft?: string; token?: number }) => {
      const draft = String(payload?.draft ?? '')
      if (!draft) return
      setPrefill({ draft, token: payload?.token ?? Date.now() })
    }
    Taro.eventCenter.on('master:prefill', onPrefill)
    return () => {
      Taro.eventCenter.off('master:prefill', onPrefill)
    }
  }, [])
  Taro.useDidShow(() => {
    setPageActive(true)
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
    setTodayScheduleLoading(true)
    void fetchTodayBoard().then(({ schedule, critical }) => {
      setTodaySchedule(schedule)
      setHealthCriticalCount(critical)
      setTodayScheduleLoading(false)
    })
  })

  return (
    <ThemeRoot>
      <SharedMasterScreen
        colorScheme={resolvedTheme}
        messages={chat.messages}
        starterPrompts={starterPrompts}
        starterRole={starterRole}
        onChangeStarterRole={setStarterRole}
        sending={chat.sending}
        errorText={chat.errorText || undefined}
        restoring={chat.restoring}
        memoryNotice={chat.memoryNotice}
        onDismissMemoryNotice={chat.dismissMemoryNotice}
        onUndoMemoryNotice={chat.undoMemoryNotice}
        undoChanges={chat.undoChanges}
        undoManual={chat.undoManual}
        undoing={chat.undoing}
        onUndoLatest={chat.undoLatest}
        onOpenUndoManual={(href) => {
          const target = href.includes('view=collab')
            ? '/pkg-user/agent-teams/index'
            : href.includes('view=schedule')
              ? '/pkg-mirror/master-schedule/index'
              : href.includes('/master/approvals')
                ? '/pkg-user/master-approvals/index'
                : href.includes('/subagents')
                  ? '/pkg-user/subagents/index'
                  : '/pkg-user/my-agents/index'
          void Taro.navigateTo({ url: target })
        }}
        onCopyMessage={copyText}
        sessions={chat.sessions}
        sessionsLoading={chat.sessionsLoading}
        currentSessionId={chat.sessionId}
        onSend={(text) => void chat.send(text)}
        onStop={() => chat.stop()}
        onQueueFollowUp={(text) => {
          pendingFollowUpRef.current = text
        }}
        onNewSession={chat.newSession}
        prefillDraft={prefill?.draft ?? null}
        prefillToken={prefill?.token ?? null}
        onOpenSession={(id) => void chat.openSession(id)}
        onDeleteSession={(id) => void chat.deleteSession(id)}
        onRenameSession={(id, title) => chat.renameSession(id, title)}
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
        onOpenAgent={(id) =>
          void Taro.navigateTo({ url: `/pkg-ai/ai/agent-detail?id=${encodeURIComponent(id)}` })
        }
        agentDraftLoader={agents.loadDraft}
        agentDraftSaver={agents.saveDraft}
        // 2026-12-09：小程序里也能新建智能体；提交链路与 Web/RN 同一条。
        onCreateAgent={agents.createDefinition}
        agentCreating={agents.creating}
        agentCreateError={agents.createError}
        onDeleteDefinition={(id) => void agents.removeDefinition(id)}
        definitionDeleteBusyId={agents.definitionDeletingId}
        definitionDeleteError={agents.definitionDeleteError}
        onToggleDefinitions={agents.toggleDefinitions}
        definitionToggling={agents.definitionToggling}
        definitionToggleError={agents.definitionToggleError}
        onOpenTasks={() => void Taro.navigateTo({ url: '/pkg-user/master-tasks/index' })}
        onOpenSchedule={() => void Taro.navigateTo({ url: '/pkg-mirror/master-schedule/index' })}
        onOpenApprovals={() => void Taro.navigateTo({ url: '/pkg-user/master-approvals/index' })}
        onFollowupRun={(run, kind, revisedGoal) => {
          const text = buildRunFollowupText(
            kind,
            {
              runId: run.id ?? '',
              definitionName: run.definitionDisplayName?.trim() || run.definitionName || '',
              goal: run.goal ?? '',
              revisedGoal: revisedGoal ?? null,
              errorMessage: run.errorMessage,
              status: run.status,
              startedAt: run.startedAt,
              endedAt: null,
            },
            t,
          )
          Taro.eventCenter.trigger('master:prefill', { draft: text, token: Date.now() })
        }}
        onRetryRun={async (runId, reassignTo) => {
          const target = (reassignTo ?? '').trim()
          const res = await request(`/api/master/runs/${encodeURIComponent(runId)}/retry`, {
            method: 'POST',
            ...(target ? { body: JSON.stringify({ reassignTo: target }) } : {}),
          })
          if (!res.success) throw new Error(res.message || res.error || 'RETRY_FAILED')
        }}
        onOpenHealth={() => void Taro.navigateTo({ url: '/pkg-mirror/master-health/index' })}
        healthCriticalCount={healthCriticalCount}
        onOpenOrg={() => void Taro.navigateTo({ url: '/pkg-mirror/master-org/index' })}
        onOpenLedger={() => void Taro.navigateTo({ url: '/pkg-mirror/master-ledger/index' })}
        onOpenExpand={() => void Taro.navigateTo({ url: '/pkg-mirror/master-expand/index' })}
        onOpenMonetize={() => void Taro.navigateTo({ url: '/pkg-mirror/master-monetize/index' })}
        onOpenTeams={() => void Taro.navigateTo({ url: '/pkg-user/agent-teams/index' })}
        onOpenSubagents={() => void Taro.navigateTo({ url: '/pkg-user/subagents/index' })}
        onOpenOrchestration={() =>
          void Taro.navigateTo({ url: '/pkg-mirror3/ai-orchestration/index' })
        }
        onOpenAgentRuntime={() => void Taro.navigateTo({ url: '/pkg-mirror3/agent-runtime/index' })}
        onOpenAgentTimeline={() =>
          void Taro.navigateTo({ url: '/pkg-mirror3/agent-timeline/index' })
        }
        onOpenAgentChat={(definitionId, name) =>
          void Taro.navigateTo({
            url:
              `/pkg-mirror/master-agent-chat/index?agentId=${encodeURIComponent(definitionId)}` +
              `&name=${encodeURIComponent(name)}`,
          })
        }
        onOpenArtifacts={() => {
          if (chat.sessionId) {
            void Taro.navigateTo({
              url: `/pkg-user/master-artifacts/index?sessionId=${encodeURIComponent(chat.sessionId)}`,
            })
          }
        }}
        artifactsCount={artifacts.items.length}
        // 2026-12-27 三端对账 P3：共享屏「更多」里的操作记录入口以 request 是否存在决定出不出行，
        // 漏传会让小程序少一行「操作记录」（RN 宿主一直传）。这里与 RN 同口径注入同一条请求函数。
        request={request}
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
        todaySchedule={todaySchedule}
        todayScheduleLoading={todayScheduleLoading}
        onRefreshTodayBoard={refreshTodayBoard}
        todayBoardRefreshing={todayScheduleLoading}
        morningBrief={morningBrief.brief}
        onDismissMorningBrief={morningBrief.dismiss}
        nudge={masterNudge.nudge}
        onDismissNudge={masterNudge.dismiss}
        sessionTasks={masterNudge.taskDock}
        memory={{
          groups: memory.groups,
          loading: memory.loading,
          error: memory.error,
          onRefresh: () => void memory.refresh(),
          onWrite: memory.write,
          onUpdate: memory.update,
          onForget: memory.forget,
          actionBusy: memory.actionBusy,
          actionError: memory.actionError,
        }}
        memoryLabel="记忆"
        persona={{
          value: persona.value,
          displayName: persona.displayName,
          saving: persona.saving,
          error: persona.error,
          onSave: persona.save,
          onRenameDisplayName: persona.renameDisplayName,
        }}
        personaLabel="沟通偏好"
        reports={{
          items: reports.items,
          total: reports.total,
          hasMore: reports.hasMore,
          loadingMore: reports.loadingMore,
          unread: reports.unread,
          execution: reports.execution,
          executing: reports.executing,
          suggesting: reports.suggesting,
          loading: reports.loading,
          refreshing: reports.refreshing,
          marking: reports.marking,
          executingId: reports.executingId,
          followupId: reports.followupId,
          batchExecuting: reports.batchExecuting,
          batchFollowupExecuting: reports.batchFollowupExecuting,
          errorText: reports.errorText,
          onRefresh: reports.refresh,
          onMarkAllRead: reports.markAllRead,
          onExecute: reports.executeReport,
          onExecuteBatch: reports.executeReports,
          onRequestFollowup: reports.requestFollowup,
          onRequestFollowups: reports.requestFollowups,
          onLoadMore: reports.loadMore,
          onCopyBriefing: copyText,
          onCopyReport: copyText,
        }}
        reportsLabel="值班汇报"
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
