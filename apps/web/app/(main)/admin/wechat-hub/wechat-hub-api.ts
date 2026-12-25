// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 微信智联前端 API 封装。
 *
 * 复用 @ihui/api-client 的 wechat-hub 端点(AGENTS.md §3 禁止端内直接 fetch)，
 * 这里只做错误归一化，方便 useQuery / useMutation 直接消费。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { translateRuntime } from '@/i18n/fallback'
import {
  ApiError,
  analyzeWechat,
  askWechat,
  askWechatSql,
  broadcastWechat,
  callWechatMcpTool,
  connectWechatAccount,
  createWechatAccount,
  createWechatAutoReplyRule,
  deleteWechatAccount,
  deleteWechatAutoReplyRule,
  deleteWechatKnowledge,
  deleteWechatJob,
  deleteWechatRemoteContact,
  disconnectWechatAccount,
  exportWechatMessages,
  importWechatMessages as importWechatMessagesApi,
  fetchApi,
  fetchRaw,
  fetchWechatAccounts,
  fetchWechatActions,
  fetchWechatAutoReplyRules,
  fetchWechatCapabilities,
  fetchWechatCommands,
  fetchWechatContacts,
  fetchWechatBridgeStatus,
  fetchWechatConversations,
  fetchWechatDigestSchedule,
  fetchWechatGroupMembers,
  fetchWechatGroupWriteAudit,
  fetchWechatGroupWritePolicy,
  fetchWechatKnowledge,
  fetchWechatJobs,
  fetchWechatMcpTools,
  fetchWechatMasterReporting,
  fetchWechatMessages,
  fetchWechatMoments,
  fetchWechatMomentArchive,
  fetchWechatMomentMediaBlob,
  fetchWechatMomentMediaList,
  fetchWechatQrCode,
  fetchWechatStatus,
  ingestWechatKnowledge,
  publishWechatMoment,
  previewWechatAutoReplyRule,
  previewWechatGroupAction,
  runWechatDigest,
  runWechatGroupAction,
  runWechatJobsNow,
  runWechatReport,
  saveWechatDigestSchedule,
  saveWechatJob,
  searchWechatKnowledge,
  sendWechatMessage,
  switchWechatChat,
  syncWechatContacts,
  syncWechatGroupMembers,
  syncWechatHistory,
  testWechatOutboundWebhook,
  transcribeWechatVoice,
  updateWechatAutoReplyRule,
  updateWechatContact,
  updateWechatGroupWritePolicy,
  updateWechatSettings,
  updateWechatMasterReporting,
  toggleWechatJob,
} from '@ihui/api-client'
import type {
  WechatAccountCreateInput,
  WechatAccountStatusView,
  WechatAccountView,
  WechatActionLogView,
  WechatActionResult,
  WechatAnalysisKind,
  WechatAnalysisRunView,
  WechatAskInput,
  WechatAskResult,
  WechatAskSqlResult,
  WechatAutoReplyPreviewInput,
  WechatAutoReplyPreviewResult,
  WechatAutoReplyRuleInput,
  WechatAutoReplyRuleView,
  WechatBackendCapability,
  WechatBroadcastInput,
  WechatBroadcastResult,
  WechatCommandView,
  WechatContactUpdateInput,
  WechatContactView,
  WechatConversationView,
  WechatDigestScheduleInput,
  WechatDigestScheduleView,
  WechatExportInput,
  WechatExportResult,
  WechatFriendAcceptView,
  WechatFriendsOverview,
  WechatFriendsPolicy,
  WechatGroupActionInput,
  WechatGroupActionPlan,
  WechatGroupMemberView,
  WechatGroupMembersSyncResult,
  WechatBridgeStatusView,
  WechatGroupWriteAuditView,
  WechatGroupWritePolicy,
  WechatHistorySyncInput,
  WechatHistorySyncResult,
  WechatImportMessagesInput,
  WechatImportMessagesResult,
  WechatJobInput,
  WechatJobRunResult,
  WechatJobView,
  WechatKnowledgeDocView,
  WechatKnowledgeHit,
  WechatMcpTool,
  WechatMasterReportingPatch,
  WechatMasterReportingPrefs,
  WechatMessageView,
  WechatMomentArchiveInput,
  WechatMomentArchiveView,
  WechatMomentFetchInput,
  WechatMomentFetchResult,
  WechatMomentInput,
  WechatMomentMediaFileView,
  WechatQrCodeView,
  WechatReportInput,
  WechatReportResult,
  WechatSendInput,
  WechatSendResult,
  WechatVoiceTranscribeBatchResult,
  WechatVoiceTranscribeResult,
} from '@ihui/types'

const rt = (key: string): string => translateRuntime('admin.wechatHubApiErrors', key)

async function call<T>(fn: () => Promise<T>, fallback: string): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    throw new Error(toFriendlyOr(e, fallback))
  }
}

/**
 * 群写动作专用保留包装：ApiError 原样抛出，errorCode 不被降级成普通 Error，
 * 面板才能按错误码分流中文结论；其余异常仍走和 call() 一致的归一化。
 */
async function callKept<T>(fn: () => Promise<T>, fallback: string): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new Error(toFriendlyOr(e, fallback))
  }
}

/**
 * 新朋友自动化端点：桥侧写动作默认关，需 BRIDGE_FRIENDS_AUTOMATION=on 且账号策略显式开启。
 * 信封处理与群写端点同形：失败分支把 status / errorCode 一并塞进 ApiError，
 * 交给面板按错误码分流中文结论；读取路径（扫描/策略/审计）不触发任何写动作。
 */

/** GET /wechat-hub/accounts/:id/friends/requests — 策略 + 扫描结果 + 审计聚合视图 */
async function fetchWechatFriendsOverview(
  accountId: string,
  force = false,
): Promise<WechatFriendsOverview> {
  const res = await fetchApi<WechatFriendsOverview>(
    `/wechat-hub/accounts/${accountId}/friends/requests${force ? '?force=1' : ''}`,
    { method: 'GET' },
  )
  if (!res.success) throw new ApiError(res.error || rt('fetchFriendRequestsFailed'), res.status, res.errorCode)
  return res.data
}

/** POST /wechat-hub/accounts/:id/friends/accept — 必须显式 confirmed:true 才放行写动作 */
async function acceptWechatFriend(
  accountId: string,
  requestId: string,
  confirmed: boolean,
): Promise<WechatFriendAcceptView> {
  const res = await fetchApi<WechatFriendAcceptView>(
    `/wechat-hub/accounts/${accountId}/friends/accept`,
    { method: 'POST', body: JSON.stringify({ requestId, confirmed }) },
  )
  if (!res.success) throw new ApiError(res.error || rt('acceptFriendRequestFailed'), res.status, res.errorCode)
  return res.data
}

/** GET /wechat-hub/accounts/:id/friends/audit?format=csv — 审计导出（CSV 附件，带 BOM） */
async function exportWechatFriendsAuditCsv(accountId: string): Promise<Blob> {
  return fetchRaw(`/wechat-hub/accounts/${accountId}/friends/audit?format=csv`, { method: 'GET' })
}

/** GET /wechat-hub/accounts/:id/friends/policy — 好友自动化开关与每小时上限 */
async function fetchWechatFriendsPolicy(accountId: string): Promise<WechatFriendsPolicy> {
  const res = await fetchApi<WechatFriendsPolicy>(
    `/wechat-hub/accounts/${accountId}/friends/policy`,
    { method: 'GET' },
  )
  if (!res.success) throw new ApiError(res.error || rt('fetchFriendPolicyFailed'), res.status, res.errorCode)
  return res.data
}

/** PUT /wechat-hub/accounts/:id/friends/policy */
async function updateWechatFriendsPolicy(
  accountId: string,
  patch: Partial<Pick<WechatFriendsPolicy, 'enabled' | 'maxAcceptsPerHour'>>,
): Promise<WechatFriendsPolicy> {
  const res = await fetchApi<WechatFriendsPolicy>(
    `/wechat-hub/accounts/${accountId}/friends/policy`,
    { method: 'PUT', body: JSON.stringify(patch) },
  )
  if (!res.success) throw new ApiError(res.error || rt('saveFriendPolicyFailed'), res.status, res.errorCode)
  return res.data
}

export const wechatHubApi = {
  capabilities: (): Promise<WechatBackendCapability[]> =>
    call(fetchWechatCapabilities, rt('fetchCapabilitiesFailed')),
  accounts: (): Promise<WechatAccountView[]> => call(fetchWechatAccounts, rt('fetchAccountsFailed')),
  createAccount: (input: WechatAccountCreateInput): Promise<WechatAccountView> =>
    call(() => createWechatAccount(input), rt('createAccountFailed')),
  deleteAccount: (id: string): Promise<void> =>
    call(() => deleteWechatAccount(id), rt('deleteAccountFailed')),
  connect: (id: string): Promise<void> => call(() => connectWechatAccount(id), rt('connectAccountFailed')),
  disconnect: (id: string): Promise<void> =>
    call(() => disconnectWechatAccount(id), rt('disconnectAccountFailed')),
  status: (id: string): Promise<WechatAccountStatusView> =>
    call(() => fetchWechatStatus(id), rt('fetchStatusFailed')),
  qrcode: (id: string): Promise<WechatQrCodeView | null> =>
    call(() => fetchWechatQrCode(id), rt('fetchQrCodeFailed')),
  updateSettings: (
    id: string,
    patch: {
      allowlistEnabled?: boolean
      allowedTargets?: string[]
      blockedWords?: string[]
      rateLimitPerMinute?: number
      outboundWebhookUrl?: string
      agentModel?: string
      commandsEnabled?: boolean
      commandsInGroup?: boolean
      disabledCommands?: string[]
      masterEnabled?: boolean
    },
  ): Promise<WechatAccountView> => call(() => updateWechatSettings(id, patch), rt('saveSettingsFailed')),
  testOutboundWebhook: (id: string, url?: string): Promise<void> =>
    call(() => testWechatOutboundWebhook(id, url), rt('testWebhookFailed')),
  conversations: (id: string, limit = 50): Promise<WechatConversationView[]> =>
    call(() => fetchWechatConversations(id, limit), rt('fetchConversationsFailed')),
  messages: (id: string, conversationId: string | null, limit = 50): Promise<WechatMessageView[]> =>
    call(() => fetchWechatMessages(id, conversationId, limit), rt('fetchMessagesFailed')),
  actions: (id: string, limit = 100): Promise<WechatActionLogView[]> =>
    call(() => fetchWechatActions(id, limit), rt('fetchActionsFailed')),
  send: (input: WechatSendInput): Promise<WechatSendResult> =>
    call(() => sendWechatMessage(input), rt('sendMessageFailed')),
  analyze: (input: {
    accountId: string
    conversationId?: string
    kind: WechatAnalysisKind
    limit?: number
    model?: string
    force?: boolean
  }): Promise<WechatAnalysisRunView> => call(() => analyzeWechat(input), rt('analyzeFailed')),
  mcpTools: (): Promise<WechatMcpTool[]> => call(fetchWechatMcpTools, rt('fetchMcpToolsFailed')),
  callTool: (name: string, args: Record<string, unknown>): Promise<unknown> =>
    call(() => callWechatMcpTool(name, args), rt('callMcpToolFailed')),
  contacts: (id: string, query = ''): Promise<WechatContactView[]> =>
    call(() => fetchWechatContacts(id, query), rt('fetchContactsFailed')),
  updateContact: (
    id: string,
    contactId: string,
    patch: WechatContactUpdateInput,
  ): Promise<WechatContactView> =>
    call(() => updateWechatContact(id, contactId, patch), rt('saveContactFailed')),
  groupMembers: (id: string, conversationId: string): Promise<WechatGroupMemberView[]> =>
    call(() => fetchWechatGroupMembers(id, conversationId), rt('fetchGroupMembersFailed')),
  syncGroupMembers: (id: string, conversationId: string): Promise<WechatGroupMembersSyncResult> =>
    call(() => syncWechatGroupMembers(id, conversationId), rt('syncGroupMembersFailed')),
  autoReplyRules: (id: string): Promise<WechatAutoReplyRuleView[]> =>
    call(() => fetchWechatAutoReplyRules(id), rt('fetchAutoReplyRulesFailed')),
  createAutoReplyRule: (
    id: string,
    input: WechatAutoReplyRuleInput,
  ): Promise<WechatAutoReplyRuleView> =>
    call(() => createWechatAutoReplyRule(id, input), rt('createAutoReplyRuleFailed')),
  updateAutoReplyRule: (
    id: string,
    ruleId: string,
    input: WechatAutoReplyRuleInput,
  ): Promise<WechatAutoReplyRuleView> =>
    call(() => updateWechatAutoReplyRule(id, ruleId, input), rt('updateAutoReplyRuleFailed')),
  deleteAutoReplyRule: (id: string, ruleId: string): Promise<void> =>
    call(() => deleteWechatAutoReplyRule(id, ruleId), rt('deleteAutoReplyRuleFailed')),
  previewAutoReplyRule: (
    id: string,
    ruleId: string,
    input: WechatAutoReplyPreviewInput,
  ): Promise<WechatAutoReplyPreviewResult> =>
    call(() => previewWechatAutoReplyRule(id, ruleId, input), rt('previewAutoReplyFailed')),
  exportMessages: (id: string, input: WechatExportInput = {}): Promise<WechatExportResult> =>
    call(() => exportWechatMessages(id, input), rt('exportMessagesFailed')),
  importMessages: (
    id: string,
    input: WechatImportMessagesInput,
  ): Promise<WechatImportMessagesResult> =>
    call(() => importWechatMessagesApi(id, input), rt('importMessagesFailed')),
  syncHistory: (id: string, input: WechatHistorySyncInput = {}): Promise<WechatHistorySyncResult> =>
    call(() => syncWechatHistory(id, input), rt('syncHistoryFailed')),
  digestSchedule: (id: string): Promise<WechatDigestScheduleView | null> =>
    call(() => fetchWechatDigestSchedule(id), rt('fetchDigestScheduleFailed')),
  saveDigestSchedule: (
    id: string,
    input: WechatDigestScheduleInput,
  ): Promise<WechatDigestScheduleView> =>
    call(() => saveWechatDigestSchedule(id, input), rt('saveDigestScheduleFailed')),
  runDigest: (id: string): Promise<WechatDigestScheduleView> =>
    call(() => runWechatDigest(id), rt('runDigestFailed')),
  syncContacts: (
    id: string,
  ): Promise<{
    synced: number
    inserted: number
    updated: number
    result: WechatActionResult
  }> => call(() => syncWechatContacts(id), rt('syncContactsFailed')),
  deleteRemoteContact: (id: string, contactId: string): Promise<WechatActionResult> =>
    call(() => deleteWechatRemoteContact(id, contactId), rt('deleteRemoteContactFailed')),
  runGroupAction: (id: string, input: WechatGroupActionInput): Promise<WechatActionResult> =>
    callKept(() => runWechatGroupAction(id, input), rt('groupActionFailed')),
  groupPlan: (id: string, input: WechatGroupActionInput): Promise<WechatGroupActionPlan> =>
    callKept(() => previewWechatGroupAction(id, input), rt('previewGroupActionFailed')),
  groupPolicy: (id: string): Promise<WechatGroupWritePolicy> =>
    callKept(() => fetchWechatGroupWritePolicy(id), rt('fetchGroupWritePolicyFailed')),
  updateGroupPolicy: (
    id: string,
    patch: Partial<
      Pick<WechatGroupWritePolicy, 'enabled' | 'maxTargetsPerAction' | 'maxActionsPerHour'>
    >,
  ): Promise<WechatGroupWritePolicy> =>
    callKept(() => updateWechatGroupWritePolicy(id, patch), rt('saveGroupWritePolicyFailed')),
  friendsOverview: (id: string, force = false): Promise<WechatFriendsOverview> =>
    callKept(() => fetchWechatFriendsOverview(id, force), rt('fetchFriendRequestsFailed')),
  acceptFriend: (
    id: string,
    requestId: string,
    confirmed: boolean,
  ): Promise<WechatFriendAcceptView> =>
    callKept(() => acceptWechatFriend(id, requestId, confirmed), rt('acceptFriendRequestFailed')),
  friendsAuditCsv: (id: string): Promise<Blob> =>
    callKept(() => exportWechatFriendsAuditCsv(id), rt('exportFriendsAuditFailed')),
  friendsPolicy: (id: string): Promise<WechatFriendsPolicy> =>
    callKept(() => fetchWechatFriendsPolicy(id), rt('fetchFriendPolicyFailed')),
  updateFriendsPolicy: (
    id: string,
    patch: Partial<Pick<WechatFriendsPolicy, 'enabled' | 'maxAcceptsPerHour'>>,
  ): Promise<WechatFriendsPolicy> =>
    callKept(() => updateWechatFriendsPolicy(id, patch), rt('saveFriendPolicyFailed')),
  switchChat: (id: string, title: string): Promise<WechatActionResult> =>
    call(() => switchWechatChat(id, title), rt('switchChatFailed')),
  publishMoment: (id: string, input: WechatMomentInput): Promise<WechatActionResult> =>
    call(() => publishWechatMoment(id, input), rt('publishMomentFailed')),
  fetchMoments: (
    id: string,
    input: WechatMomentFetchInput = {},
  ): Promise<WechatMomentFetchResult> =>
    call(() => fetchWechatMoments(id, input), rt('fetchMomentsFailed')),
  fetchMomentArchive: (
    id: string,
    input: WechatMomentArchiveInput = {},
  ): Promise<WechatMomentArchiveView> =>
    call(() => fetchWechatMomentArchive(id, input), rt('fetchMomentArchiveFailed')),
  fetchMomentMediaList: (id: string, momentId: string): Promise<WechatMomentMediaFileView[]> =>
    call(() => fetchWechatMomentMediaList(id, momentId), rt('fetchMomentMediaListFailed')),
  fetchMomentMediaBlob: (id: string, momentId: string, name: string): Promise<Blob> =>
    call(() => fetchWechatMomentMediaBlob(id, momentId, name), rt('fetchMomentMediaFailed')),
  knowledge: (id: string): Promise<WechatKnowledgeDocView[]> =>
    call(() => fetchWechatKnowledge(id), rt('fetchKnowledgeFailed')),
  ingestKnowledge: (id: string, input: { title: string; text: string }) =>
    call(() => ingestWechatKnowledge(id, input), rt('ingestKnowledgeFailed')),
  searchKnowledge: (id: string, query: string, topK = 5): Promise<WechatKnowledgeHit[]> =>
    call(() => searchWechatKnowledge(id, query, topK), rt('searchKnowledgeFailed')),
  deleteKnowledge: (id: string, docId: number): Promise<{ deleted: boolean }> =>
    call(() => deleteWechatKnowledge(id, docId), rt('deleteKnowledgeFailed')),
  broadcast: (
    id: string,
    input: Omit<WechatBroadcastInput, 'accountId'>,
  ): Promise<WechatBroadcastResult> => call(() => broadcastWechat(id, input), rt('broadcastFailed')),
  commands: (id: string): Promise<WechatCommandView[]> =>
    call(() => fetchWechatCommands(id), rt('fetchCommandsFailed')),
  report: (id: string, input: WechatReportInput): Promise<WechatReportResult> =>
    call(() => runWechatReport(id, input), rt('runReportFailed')),
  ask: (id: string, input: WechatAskInput): Promise<WechatAskResult> =>
    call(() => askWechat(id, input), rt('askHistoryFailed')),
  askSql: (id: string, input: { question: string }): Promise<WechatAskSqlResult> =>
    call(() => askWechatSql(id, input), rt('askSqlFailed')),
  groupAudit: (id: string): Promise<WechatGroupWriteAuditView> =>
    callKept(() => fetchWechatGroupWriteAudit(id), rt('fetchGroupWriteAuditFailed')),
  bridgeStatus: (id: string): Promise<WechatBridgeStatusView> =>
    callKept(() => fetchWechatBridgeStatus(id), rt('bridgeHealthFailed')),
  jobs: (id: string): Promise<WechatJobView[]> =>
    call(() => fetchWechatJobs(id), rt('fetchJobsFailed')),
  saveJob: (id: string, input: WechatJobInput): Promise<WechatJobView> =>
    call(() => saveWechatJob(id, input), rt('saveJobFailed')),
  toggleJob: (id: string, jobId: string, enabled: boolean): Promise<WechatJobView> =>
    call(() => toggleWechatJob(id, jobId, enabled), rt('toggleJobFailed')),
  deleteJob: (id: string, jobId: string): Promise<{ deleted: boolean }> =>
    call(() => deleteWechatJob(id, jobId), rt('deleteJobFailed')),
  runJobsNow: (): Promise<WechatJobRunResult[]> => call(runWechatJobsNow, rt('runJobsNowFailed')),
  transcribeVoice: (
    id: string,
    input: { messageId?: string; limit?: number } = {},
  ): Promise<WechatVoiceTranscribeResult | WechatVoiceTranscribeBatchResult> =>
    call(() => transcribeWechatVoice(id, input), rt('transcribeVoiceFailed')),
  masterReporting: (): Promise<WechatMasterReportingPrefs> =>
    call(fetchWechatMasterReporting, rt('fetchMasterReportingFailed')),
  updateMasterReporting: (patch: WechatMasterReportingPatch): Promise<WechatMasterReportingPrefs> =>
    call(() => updateWechatMasterReporting(patch), rt('saveMasterReportingFailed')),
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠