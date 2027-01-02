// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管(mobile-rn 宿主,2026-12-04 立;同日改接共享会话层)。
 *
 * 屏体与状态层都住在 `@ihui/rn-app`(与小程序同一份),本文件只做平台上必须由
 * 本端完成的两件事:把 `fetchApi` 接给共享 hook、把 AsyncStorage 接给它。
 * 会话 ID 现在会落盘 —— 进程被系统回收后再进来能接着上次那段聊,不是从空态开始。
 *
 * 2026-12-10 O76 第三十三刀：语音/朗读/连续对话的四段时序搬去
 * `hooks/use-master-voice-loop.ts`，本文件只剩取数接线与 props 传递。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useNavigationState,
  useRoute,
  type RouteProp,
} from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

import { convertFileToMarkdown, fetchApi, fetchChatModels } from '@ihui/api-client'
import { buildRunFollowupText, normalizeMasterTierModelMap } from '@ihui/shared'
import {
  countTodaySchedules,
  getMasterStarterPromptItems,
  type TodayScheduleLite,
} from '@ihui/shared'
import { readMasterAttachmentContext } from '@ihui/shared/master/attachments'
import {
  MasterScreen as SharedMasterScreen,
  parseMasterHealthPayload,
  useMasterAgents,
  useMasterArtifacts,
  useMasterChat,
  useMasterReports,
  type MasterArtifactApiPayload,
} from '@ihui/rn-app'
import { RN_ORIGIN_ROUTES, originFromRoute } from '@ihui/rn-app/features/master/master-origin'
import { useMasterPulse } from '@ihui/rn-app/features/master/use-master-pulse'
// 记忆与沟通偏好(2026-12-11)：此前只有 Web 驾驶舱能看/能调，手机端补上同一份数据。
import { useMasterMemory } from '@ihui/rn-app/features/master/use-master-memory'
import { useMasterPersona } from '@ihui/rn-app/features/master/use-master-persona'
// 晨报(2026-12-17)：与 Web 同一份判据与话术，当天只在第一次进总管时播一次。
import { useMasterMorningBrief } from '@ihui/rn-app/features/master/use-master-morning-brief'
import { useMasterStarterRole } from '@ihui/rn-app/features/master/use-master-starter-role'
// 总管留言条(2026-12-17)：刚有结果 / 审批压着 / 最近失败，与 Web 的 MasterNudge 对齐。
import { useMasterNudge } from '@ihui/rn-app/features/master/use-master-nudge'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import {
  masterChatStorage as storage,
  masterChatRequest as request,
} from '../utils/master-chat-bridge'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { masterStream } from '../api/master-stream'
import { useMasterVoiceLoop } from '../hooks/use-master-voice-loop'
import { copyText } from '../lib/clipboard-copy'
import { useMasterAttachments } from '../hooks/use-master-attachments'
import { MasterInputSlot } from '../components/chat/MasterInputSlot'
import { masterAttachmentText as mat } from '../components/chat/master-attachment-text'
import { MasterTierPicker, type MasterTierModelChoice } from '../components/chat/MasterTierPicker'
import { buildMasterTierModelOptions } from '@ihui/shared/chat/model-picker'

type Nav = NativeStackNavigationProp<RootStackParamList, 'Master'>

const resolveMasterImageUrl = (url: string): string => resolveContentCoverUrl(url) ?? url

export function MasterScreen() {
  const navigation = useNavigation<Nav>()
  const route = useRoute<RouteProp<RootStackParamList, 'Master'>>()
  const { resolvedTheme } = useTheme()
  const { locale, t } = useI18n()
  // 空态开口示例跟随当前语言（此前硬编码中文，切英日韩仍是中文）。
  const [starterRole, setStarterRole] = useMasterStarterRole(storage)
  const starterPrompts = useMemo(
    () => getMasterStarterPromptItems(t, { role: starterRole }),
    [t, starterRole],
  )
  // 总管屏失焦（跳去任务/审批/定时等子屏）时停掉本屏的留言条轮询，回来再重读。
  const isFocused = useIsFocused()
  // 2026-12-16：从「我的任务」失败卡点恢复动作后，带一句预填恢复指令回总管。
  // 落进本地 state 并清掉路由参数：同一条口令只生效一次，退出重进不会把旧话又盖回输入框。
  const [prefill, setPrefill] = useState<{ draft: string; token: number } | null>(null)
  useEffect(() => {
    const draft = route.params?.prefill
    if (!draft) return
    setPrefill({ draft, token: route.params?.prefillToken ?? Date.now() })
    navigation.setParams({ prefill: undefined, prefillToken: undefined })
  }, [navigation, route.params?.prefill, route.params?.prefillToken])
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
  // 2026-12-22 与 Web 总管同一份请求体：进入总管前的来源页作为 page_context 上送，
  // Web 侧是常驻侧栏采集当前页，RN 侧是全屏页从某页跳进来 —— 都是"总管现在看的是哪一页"。
  const persona = useMasterPersona(request)
  const [tierModelChoices, setTierModelChoices] = useState<MasterTierModelChoice[]>([])
  const tierModelsLoadingRef = useRef(false)
  const loadTierModelChoices = useCallback(() => {
    if (tierModelsLoadingRef.current) return
    tierModelsLoadingRef.current = true
    void fetchChatModels()
      .then((res) => {
        // 与 Web 共用唯一口径：只留总管服务端真能调度的平台/运营号池模型，
        // 号池值统一成 `<provider>/<id>` 句柄，个人号池模型不混进档位列表。
        setTierModelChoices(
          buildMasterTierModelOptions(res?.models ?? []).map((opt) => ({
            value: opt.value,
            label: opt.label,
          })),
        )
      })
      .catch(() => {})
      .finally(() => {
        tierModelsLoadingRef.current = false
      })
  }, [])
  const masterName = persona.displayName?.trim() || t('masterOrg.masterName')
  const chatPageContext = useMemo(
    () =>
      origin
        ? {
            pageName: origin.pageName ?? origin.pathname,
            pathname: origin.pathname,
            ...(origin.entityId ? { heading: `记录：${origin.entityId}` } : {}),
          }
        : null,
    [origin],
  )
  // Next 前门的总管 rewrite 源是 `/api/master/chat/:path*`：apiBase 取 `/master` 后，
  // 共享 hook 拼出的 `/master/chat{,/stream,/sessions,/history}` 才会命中 rewrite 到
  // ai-service 的 `/api/v1/ai/master/chat/<path>`；默认 `/v1/ai/master` 会绕过 rewrite 打到 8802。
  const chat = useMasterChat({
    request,
    stream: masterStream,
    storage,
    apiBase: '/master',
    masterName,
    pageContext: chatPageContext,
  })
  // 智能体管理(2026-12-06):清单与删除走共享 hook,屏只负责画。
  const agents = useMasterAgents({ request })
  // 记忆与沟通偏好(2026-12-11):与 Web 驾驶舱同一对端点,手机改完桌面下一句就生效。
  const memory = useMasterMemory(request)
  // 值班汇报（2026-12-17）：与 Web 收件箱同一条 reports 接口，未读数给更多菜单画角标。
  const reports = useMasterReports({ request, enabled: isFocused })
  // 总管晨报(2026-12-17)：与 Web 的 MasterMorningBrief 同一条 `/api/agent-registry/runs`、
  // 同一份 shared 判据；当天播过水位写进 AsyncStorage，取不到不播也不记。
  const morningBrief = useMasterMorningBrief({ request, storage, enabled: isFocused })
  // 总管三态(2026-12-09):在跑/待确认/失败常驻，判据与 Web 同源。
  // 2026-12-17 改走统一 API 通道（fetchApi 相对路径 → API_BASE_URL + 直连回退），
  // 不再依赖裸域 WEB_BASE_URL；失败原因原样上抛给状态行显示。
  const pulse = useMasterPulse(
    {
      loadRuns: async () => {
        const res = await fetchApi<{
          items?: Array<{ status?: string; createdAt?: string }>
        }>('/api/agent-registry/runs', { params: { limit: 100, excludeHidden: 1 } })
        if (!res.success) throw new Error(res.error || '请求失败')
        return res.data?.items ?? []
      },
      loadPending: async () => {
        const res = await fetchApi<{ items?: unknown[]; total?: number }>(
          '/api/agent-registry/approvals',
          { params: { status: 'pending', limit: 1 } },
        )
        if (!res.success) throw new Error(res.error || '请求失败')
        return res.data?.total ?? res.data?.items?.length ?? 0
      },
    },
    30_000,
    isFocused,
  )
  // 附件队列(2026-12-23)：与 Web 同一份筛选/读取判据，RN 只补选文件与上传。
  const attachments = useMasterAttachments()

  // 总管留言条(2026-12-17)：本会话刚有结果 / 待确认压着 / 最近失败，优先级与 Web 同源。
  const masterNudge = useMasterNudge({
    request,
    storage,
    sessionId: chat.sessionId,
    pending: pulse.pending,
    enabled: isFocused,
  })

  // 今日总账（2026-12-16）：空态四数字里的「今日定时」由宿主现读，和 Web 同一接口、
  // 同一条 countTodaySchedules 判据；每次回到总管都重读，定时页刚改完回来立刻对得上。
  const [todaySchedule, setTodaySchedule] = useState<number | null>(null)
  const [todayScheduleLoading, setTodayScheduleLoading] = useState(true)
  // 体检红灯数（2026-12-17）：与 Web「总管动态」同一个 critical 口径，给更多菜单画角标；
  // 取不到就置 null，绝不画 0 冒充健康。
  const [healthCriticalCount, setHealthCriticalCount] = useState<number | null>(null)
  const fetchTodayBoard = useCallback(async () => {
    const [scheduleResult, healthResult] = await Promise.allSettled([
      fetchApi<{ items?: TodayScheduleLite[] }>('/api/master/schedule'),
      fetchApi<unknown>('/api/agent-registry/runs/health?days=7'),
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
  useFocusEffect(
    useCallback(() => {
      let cancelled = false
      setTodayScheduleLoading(true)
      void fetchTodayBoard().then(({ schedule, critical }) => {
        if (cancelled) return
        setTodaySchedule(schedule)
        setHealthCriticalCount(critical)
        setTodayScheduleLoading(false)
      })
      return () => {
        cancelled = true
      }
    }, [fetchTodayBoard]),
  )
  // 今日总账右上角刷新（2026-12-17 对齐 Web）：不等 30 秒轮询，三态与今日定时一起重读。
  const refreshPulse = pulse.refresh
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
   * 会话产物（2026-12-09）：输入框上方那条「产物 N」的计数来源。
   * 发送中不刷（产物是总管跑完才落盘的，中途刷只会拿到旧值）；
   * 发送结束、切会话、进程恢复时各同步一次。
   */
  const artifacts = useMasterArtifacts({
    load: async (sessionId) => {
      const res = await fetchApi<MasterArtifactApiPayload>('/api/master/artifacts', {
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

  /** 带附件发送：先把已上传附件读成正文块，再走共享 chat.send（与 Web 总管同一条 attachment_context）。 */
  const sendWithAttachments = useCallback(
    async (text: string) => {
      const files = attachments.readyFiles()
      if (files.length === 0) {
        await chat.send(text)
        return
      }
      attachments.setConverting(true)
      let block: Awaited<ReturnType<typeof readMasterAttachmentContext>> | null = null
      try {
        block = await readMasterAttachmentContext(
          files,
          async (fileId) => {
            const res = await convertFileToMarkdown(fileId)
            if (!res.success || !res.data) {
              return { success: false, error: res.error || mat(locale, 'readFailed') }
            }
            return { success: true, markdown: res.data.markdown }
          },
          (key) => {
            const map: Record<string, string> = {
              attachmentImageUnreadable: mat(locale, 'imageUnreadable'),
              attachmentParseFailed: mat(locale, 'parseFailed'),
              attachmentReadFailed: mat(locale, 'readFailed'),
            }
            return map[key] ?? mat(locale, 'readFailed')
          },
          t,
        )
      } catch {
        block = {
          context: '',
          failures: files.map((file) => `${file.name}:${mat(locale, 'readFailed')}`),
        }
      } finally {
        attachments.setConverting(false)
      }
      if (!block) return
      const failuresText =
        block.failures.length > 0
          ? mat(locale, 'failures', {
              failures: block.failures.map((item) => `- ${item}`).join('\n'),
            })
          : undefined
      attachments.reset()
      await chat.send(text, {
        attachments: files,
        attachmentContext: block.context || undefined,
        attachmentFailuresText: failuresText,
      })
    },
    [attachments, chat, locale],
  )

  /**
   * 流式中发送草稿：不打断当前回复，等本轮收尾后按队列发出（对齐主对话 followUpMode 默认排队）。
   */
  const pendingFollowUpRef = useRef<string | null>(null)
  useEffect(() => {
    if (chat.sending || !pendingFollowUpRef.current) return
    const text = pendingFollowUpRef.current
    pendingFollowUpRef.current = null
    void sendWithAttachments(text)
  }, [chat.sending, sendWithAttachments])

  /**
   * 语音输入 + 朗读回复（2026-12-17 改为按住说话、松手即发）：按下麦克风开始录音，
   * 松手结束转写并自动发送；朗读仍由每条回复的喇叭按钮手动触发。
   */
  const { voiceError, voice, tts } = useMasterVoiceLoop({
    send: (text) => void chat.send(text),
    t,
  })

  return (
    <SharedMasterScreen
      colorScheme={resolvedTheme}
      masterName={masterName}
      request={request}
      messages={chat.messages}
      resolveImageUrl={resolveMasterImageUrl}
      sending={chat.sending}
      errorText={chat.errorText || undefined}
      restoring={chat.restoring}
      starterPrompts={starterPrompts}
      starterRole={starterRole}
      onChangeStarterRole={setStarterRole}
      sessions={chat.sessions}
      sessionsLoading={chat.sessionsLoading}
      currentSessionId={chat.sessionId}
      onSend={(text) => void sendWithAttachments(text)}
      onStop={() => chat.stop()}
      onQueueFollowUp={(text) => {
        pendingFollowUpRef.current = text
      }}
      renderComposer={(state) => (
        <MasterInputSlot
          state={state}
          attachmentItems={attachments.items}
          onAttachPress={() => void attachments.pickFiles()}
          onRetryAttachment={attachments.retry}
          onRemoveAttachment={attachments.remove}
          sendBlocked={!attachments.canSend || attachments.converting}
          disclaimer={mat(locale, 'disclaimer')}
          holdToTalk
          onVoiceStart={() => voice.start()}
          onVoiceEnd={() => void voice.stop()}
          voiceDuration={voice.duration}
          voiceLevel={voice.level}
          modelSlot={
            <MasterTierPicker
              value={persona.value.modelTier}
              saving={persona.saving || !persona.loaded}
              disabled={state.sending || !persona.loaded}
              onSelect={(next) =>
                persona.save({
                  ...persona.value,
                  modelTier: next,
                  modelTierModels: normalizeMasterTierModelMap(persona.value.modelTierModels),
                })
              }
              tierModels={persona.value.modelTierModels}
              modelChoices={tierModelChoices}
              onRequestModels={() => {
                if (tierModelChoices.length === 0) loadTierModelChoices()
              }}
              onSelectTierModel={(tier, model) =>
                persona.save({
                  ...persona.value,
                  modelTierModels: {
                    ...normalizeMasterTierModelMap(persona.value.modelTierModels),
                    [tier]: model,
                  },
                })
              }
            />
          }
        />
      )}
      onNewSession={chat.newSession}
      prefillDraft={prefill?.draft ?? null}
      prefillToken={prefill?.token ?? null}
      onOpenSession={(id) => void chat.openSession(id)}
      onDeleteSession={(id) => void chat.deleteSession(id)}
      onRenameSession={(id, title) => chat.renameSession(id, title)}
      onRefreshSessions={() => void chat.refreshSessions()}
      memoryNotice={chat.memoryNotice}
      onDismissMemoryNotice={chat.dismissMemoryNotice}
      onUndoMemoryNotice={chat.undoMemoryNotice}
      undoChanges={chat.undoChanges}
      undoManual={chat.undoManual}
      undoing={chat.undoing}
      onUndoLatest={chat.undoLatest}
      onOpenUndoManual={(href) => {
        if (href.includes('view=collab')) navigation.navigate('MasterTeams')
        else if (href.includes('view=schedule')) navigation.navigate('MasterSchedule')
        else if (href.includes('/master/approvals')) navigation.navigate('MasterApprovals')
        else if (href.includes('/subagents')) navigation.navigate('Subagents')
        else if (href.includes('/agent-workbench') || href.includes('/agents'))
          navigation.navigate('MyAgents')
        else navigation.navigate('Master')
      }}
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
      agentVersionsLoader={agents.loadVersions}
      agentVersionRoller={agents.rollbackDraft}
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
      onToggleDefinitions={agents.toggleDefinitions}
      definitionToggling={agents.definitionToggling}
      definitionToggleError={agents.definitionToggleError}
      onOpenTasks={() => navigation.navigate('MasterTasks')}
      onOpenSchedule={() => navigation.navigate('MasterSchedule')}
      onOpenApprovals={() => navigation.navigate('MasterApprovals')}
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
        navigation.setParams({ prefill: text, prefillToken: Date.now() })
      }}
      onRetryRun={async (runId, reassignTo) => {
        const target = (reassignTo ?? '').trim()
        const res = await request(`/api/master/runs/${encodeURIComponent(runId)}/retry`, {
          method: 'POST',
          ...(target ? { body: JSON.stringify({ reassignTo: target }) } : {}),
        })
        if (!res.success) throw new Error(res.message || res.error || 'RETRY_FAILED')
      }}
      onOpenHealth={() => navigation.navigate('MasterHealth')}
      healthLabel={t('masterHealth.title')}
      healthCriticalCount={healthCriticalCount}
      onOpenOrg={() => navigation.navigate('MasterOrg')}
      orgLabel={t('masterOrg.title')}
      onOpenLedger={() => navigation.navigate('MasterLedger')}
      onOpenExpand={() => navigation.navigate('MasterExpand')}
      onOpenMonetize={() => navigation.navigate('MasterMonetize')}
      onOpenTeams={() => navigation.navigate('MasterTeams')}
      teamsLabel={t('agentTeamBoard.title')}
      onOpenSubagents={() => navigation.navigate('Subagents')}
      onOpenOrchestration={() => navigation.navigate('AiOrchestration')}
      onOpenAgentRuntime={() => navigation.navigate('AgentRuntime')}
      onOpenAgentTimeline={() => navigation.navigate('AgentTimeline')}
      onOpenAgentChat={(definitionId, name) =>
        navigation.navigate('MasterAgentChat', { agentId: definitionId, name })
      }
      onOpenArtifacts={() => {
        if (chat.sessionId) navigation.navigate('MasterArtifacts', { sessionId: chat.sessionId })
      }}
      artifactsCount={artifacts.items.length}
      todaySchedule={todaySchedule}
      todayScheduleLoading={todayScheduleLoading}
      onRefreshTodayBoard={refreshTodayBoard}
      todayBoardRefreshing={todayScheduleLoading}
      morningBrief={morningBrief.brief}
      onDismissMorningBrief={morningBrief.dismiss}
      nudge={masterNudge.nudge}
      onDismissNudge={masterNudge.dismiss}
      sessionTasks={masterNudge.taskDock}
      voiceRecording={voice.recording}
      voiceBusy={voice.transcribing}
      voiceErrorText={voiceError}
      onSpeakMessage={(id, text) => void tts.speak(id, text)}
      onCopyMessage={(text) => void copyText(text)}
      speakingMessageId={tts.speakingId}
      onStopSpeak={tts.stop}
      speakLabel={t('masterVoice.speak')}
      stopSpeakLabel={t('masterVoice.stopSpeak')}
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
        onCopyBriefing: (text) => copyText(text),
        onCopyReport: (text) => copyText(text),
      }}
      reportsLabel="值班汇报"
      pulse={pulse}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
