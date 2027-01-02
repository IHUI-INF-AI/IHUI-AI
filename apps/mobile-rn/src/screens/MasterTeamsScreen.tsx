// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 · 协作团队（mobile-rn 宿主，2026-12-17 立）。
 *
 * 屏体与状态机全部在 `@ihui/rn-app`（`AgentTeamsScreen` + `useAgentTeams`），
 * 与 Web 共用同一份；本文件只注入 RN 的 `fetchApi` HTTP 适配器、语言与主题。
 */
import { useNavigation } from '@react-navigation/native'

import { fetchApi } from '@ihui/api-client'
import {
  AgentTeamsScreen,
  useAgentTeams,
  type AgentTeamsApi,
  type AgentTeamsAgentOption,
} from '@ihui/rn-app'
import type {
  AgentTeam,
  AgentTeamInboxEntry,
  AgentTeamListRow,
  AgentTeamMemberKind,
  AgentTeamView,
} from '@ihui/shared/agent-teams'

import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'

interface ApiEnvelope<T> {
  success: boolean
  data?: T
  message?: string
}

async function unwrap<T>(pending: Promise<ApiEnvelope<T>>): Promise<T> {
  const res = await pending
  if (!res.success) throw new Error(res.message || '请求失败，请稍后再试')
  return res.data as T
}

interface AgentDefinitionLite {
  id: string
  displayName?: string
  name?: string
}

function memberPath(id: string, memberKind: AgentTeamMemberKind, memberId: string): string {
  return `/api/agent-teams/${encodeURIComponent(id)}/members/${memberKind}/${encodeURIComponent(memberId)}`
}

/** RN 侧 HTTP 适配器：Bearer/CSRF/续期由 fetchApi 统一处理，业务口径复用共享 hook。 */
const rnAgentTeamsApi: AgentTeamsApi = {
  listTeams: (options = {}) =>
    unwrap(
      fetchApi<{ items: AgentTeamListRow[] }>('/api/agent-teams', {
        params: {
          ...(options.includeDissolved ? { includeDissolved: '1' } : {}),
          ...(options.limit ? { limit: options.limit } : {}),
        },
      }),
    ),
  createTeam: (name) =>
    unwrap(
      fetchApi<AgentTeamView>('/api/agent-teams', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    ),
  getTeam: (id) => unwrap(fetchApi<AgentTeamView>(`/api/agent-teams/${encodeURIComponent(id)}`)),
  dissolveTeam: (id) =>
    unwrap(fetchApi<AgentTeam>(`/api/agent-teams/${encodeURIComponent(id)}`, { method: 'DELETE' })),
  addMember: (id, input) =>
    unwrap(
      fetchApi<unknown>(`/api/agent-teams/${encodeURIComponent(id)}/members`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    ),
  removeMember: (id, memberKind, memberId) =>
    unwrap(fetchApi<unknown>(memberPath(id, memberKind, memberId), { method: 'DELETE' })),
  listInbox: (id) =>
    unwrap(
      fetchApi<{ entries: AgentTeamInboxEntry[] }>(
        `/api/agent-teams/${encodeURIComponent(id)}/inbox`,
      ),
    ),
  sendMessage: (id, input) =>
    unwrap(
      fetchApi<{ dispatch?: { state?: string; error?: string; reason?: string } }>(
        `/api/agent-teams/${encodeURIComponent(id)}/inbox`,
        {
          method: 'POST',
          body: JSON.stringify({
            // 公共接口要求带 fromMember 字段；服务层只认当前登录人做发件人。
            fromMember: { memberKind: 'human', memberId: 'self' },
            toMember: { memberKind: input.toMemberKind, memberId: input.toMemberId },
            kind: 'message',
            payload: { text: input.text },
            idempotencyKey: input.idempotencyKey,
            dispatch: input.dispatch === true,
          }),
        },
      ),
    ),
  markAllRead: (id) =>
    unwrap(
      fetchApi<{ marked: number }>(`/api/agent-teams/${encodeURIComponent(id)}/inbox/read-all`, {
        method: 'POST',
      }),
    ),
  discussTeam: (id, input) =>
    unwrap(
      fetchApi<{
        discussion?: { state?: string; reason?: string; agents?: number; rounds?: number }
      }>(`/api/agent-teams/${encodeURIComponent(id)}/discuss`, {
        method: 'POST',
        body: JSON.stringify({ text: input.text, idempotencyKey: input.idempotencyKey }),
      }),
    ),
  handoffTeam: (id, input) =>
    unwrap(
      fetchApi<unknown>(`/api/agent-teams/${encodeURIComponent(id)}/handoffs`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    ),
  listAgents: async (): Promise<AgentTeamsAgentOption[]> => {
    const payload = await unwrap(
      fetchApi<{ items?: AgentDefinitionLite[] }>('/api/agent-registry/definitions', {
        params: { status: 'active', limit: 100 },
      }),
    )
    return (payload.items ?? []).map((item) => ({
      id: item.id,
      label: item.displayName?.trim() || item.name?.trim() || item.id.slice(0, 8),
    }))
  },
}

export function MasterTeamsScreen() {
  const navigation = useNavigation()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const tt = (key: string, values?: Record<string, string | number>) =>
    t(key, values as Record<string, string | number> | undefined)
  const dataProps = useAgentTeams(rnAgentTeamsApi, tt)

  return (
    <AgentTeamsScreen
      t={tt}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      {...dataProps}
    />
  )
}

export default MasterTeamsScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
