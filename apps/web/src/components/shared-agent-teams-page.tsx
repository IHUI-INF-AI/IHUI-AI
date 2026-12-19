// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 智能体协作团队 —— Web 侧共享承载器（2026-12-08 立，2026-12-17 状态层上收）。
 *
 * 立因：这个域的界面本体在 `packages/app/src/features/agent-teams/AgentTeamsScreen.tsx`，
 * 状态机、数据口径与派生行已全部收进同目录的 `useAgentTeams` 共享 hook；
 * 本文件只保留 Web 特有的 HTTP 适配器（Bearer/CSRF 走 `@/lib/api` 的 `apiOrThrow`）。
 * RN 端注入自己的 fetchApi 适配器，两端共用同一份状态与界面。
 */
import { useTranslations } from 'next-intl'
import { AgentTeamsScreen } from '@ihui/rn-app/features/agent-teams/AgentTeamsScreen'
import {
  useAgentTeams,
  type AgentTeamsApi,
  type AgentTeamsAgentOption,
} from '@ihui/rn-app/features/agent-teams/use-agent-teams'
import type { TFunction } from '@ihui/types'
import { useTheme } from '@/hooks/use-theme'
import {
  addAgentTeamMember,
  createAgentTeam,
  discussTeam,
  dissolveAgentTeam,
  getAgentTeam,
  listAgentTeams,
  listTeamInbox,
  markAllTeamInboxRead,
  removeAgentTeamMember,
  sendTeamMessage,
} from '@/lib/agent-team'
import { masterApi } from '@/components/master/master-api'
import { buildTeamCoordinationPrompt } from '@/components/master/team-coordination'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import { useAiPanelStore } from '@/stores/ai-panel'

interface AgentDefinitionLite {
  id: string
  displayName?: string
  name?: string
}

async function listTeamAgentOptions(): Promise<AgentTeamsAgentOption[]> {
  const payload = await masterApi<{ items?: AgentDefinitionLite[] }>(
    '/api/agent-registry/definitions?status=active&limit=100',
  )
  return (payload.items ?? []).map((item) => ({
    id: item.id,
    label: item.displayName?.trim() || item.name?.trim() || item.id.slice(0, 8),
  }))
}

/** Web 侧 HTTP 适配器：与 RN 端只差请求壳，状态与界面全部复用共享 hook。 */
const webAgentTeamsApi: AgentTeamsApi = {
  listTeams: (options = {}) => listAgentTeams(options),
  createTeam: (name) => createAgentTeam(name),
  getTeam: (id) => getAgentTeam(id),
  dissolveTeam: (id) => dissolveAgentTeam(id),
  addMember: (id, input) => addAgentTeamMember(id, input),
  removeMember: (id, memberKind, memberId) => removeAgentTeamMember(id, memberKind, memberId),
  listInbox: (id) => listTeamInbox(id),
  sendMessage: (id, input) => sendTeamMessage(id, input),
  markAllRead: (id) => markAllTeamInboxRead(id),
  discussTeam: (id, input) => discussTeam(id, input),
  listAgents: listTeamAgentOptions,
}

export function SharedAgentTeamsPage({ onAfterHandoff }: { onAfterHandoff?: () => void } = {}) {
  const t = useTranslations() as unknown as TFunction
  const { resolvedTheme } = useTheme()
  const colorScheme = resolvedTheme === 'dark' ? 'dark' : 'light'
  const dataProps = useAgentTeams(webAgentTeamsApi)

  const handleCoordinateMaster = () => {
    setPendingAiPrompt(buildTeamCoordinationPrompt(dataProps.teams))
    useAiPanelStore.getState().openMaster()
    // 旧布局里总管面板会被工作区抽屉的遮罩盖住，交接后先收起抽屉，
    // 用户才能立刻看到已预填好的总管输入框。
    onAfterHandoff?.()
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <AgentTeamsScreen
        t={t}
        colorScheme={colorScheme}
        {...dataProps}
        onCoordinateMaster={handleCoordinateMaster}
      />
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
