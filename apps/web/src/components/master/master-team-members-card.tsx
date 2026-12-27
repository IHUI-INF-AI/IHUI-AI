// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { UserPlus, X } from 'lucide-react'
import { Button, NativeSelect } from '@ihui/ui-react'
import { formatTeamTime, memberName } from './master-teams-model'
import type { MasterTeamsController } from './use-master-teams'

export function MasterTeamMembersCard({ team }: { team: MasterTeamsController }) {
  const {
    t,
    selected,
    members,
    detailLoading,
    busy,
    setConfirmDissolve,
    agentOptions,
    agentNames,
    agentPick,
    setAgentPick,
    agentLoadError,
    agentLoaded,
    memberBusy,
    availableAgents,
    addMember,
    removeMember,
  } = team
  if (!selected) return null

  return (
    <div className="rounded-lg bg-master-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-size-strong leading-6 text-master-ink">{selected.team.name}</p>
          <p className="mt-1 text-size-label text-master-ink-subtle">
            {selected.team.status === 'active' ? t('teamsStatusActive') : t('teamsStatusDissolved')}
            {t('teamsMetaLine', {
              count: selected.memberCount,
              time: formatTeamTime(selected.team.createdAt),
            })}
          </p>
        </div>
        {selected.team.status === 'active' && (
          <Button
            type="button"
            variant="bare"
            size="sm"
            disabled={busy}
            onClick={() => setConfirmDissolve(true)}
            className="border border-line-container bg-master-canvas text-size-label text-master-red transition hover:bg-master-soft-2 disabled:opacity-50"
          >
            {t('teamsDissolveTeam')}
          </Button>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-1.5">
        {detailLoading && (
          <p className="text-size-label text-master-ink-faint">{t('teamsLoadingMembers')}</p>
        )}
        {!detailLoading && members.length === 0 && (
          <p className="text-size-label text-master-ink-faint">{t('teamsNoMembers')}</p>
        )}
        {members.map((member) => {
          const label = memberName(member, selected.team.ownerId, agentNames, t)
          return (
            <div
              key={member.id}
              className="flex items-center justify-between gap-2 rounded-md bg-master-soft-2 px-3 py-2 text-size-label"
            >
              <span className="min-w-0 truncate text-master-ink">{label}</span>
              <span className="flex shrink-0 items-center gap-2 text-size-body-sm text-master-ink-subtle">
                {member.memberKind === 'human' ? t('teamsKindHuman') : t('teamsKindAgent')} ·{' '}
                {member.role === 'lead' ? t('teamsRoleLead') : t('teamsRoleMember')}
                {selected.team.status === 'active' && member.memberKind === 'agent' && (
                  <Button
                    type="button"
                    variant="icon-muted"
                    size="icon-3xs"
                    disabled={memberBusy}
                    aria-label={t('teamsRemoveMemberAria', { name: label })}
                    onClick={() => void removeMember(member)}
                    className="text-master-ink-faint hover:bg-master-soft-4 hover:text-master-red disabled:opacity-40 [&_svg]:size-3"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </span>
            </div>
          )
        })}
      </div>

      {selected.team.status === 'active' && (
        <div className="mt-2 flex items-center gap-2">
          <NativeSelect
            value={agentPick}
            onChange={(event) => setAgentPick(event.target.value)}
            aria-label={t('teamsAddSelectAria')}
            className="h-8 min-w-0 flex-1 rounded-md border border-line-container bg-master-surface px-2 text-size-label text-master-ink outline-none transition focus:border-line-focus"
          >
            <option value="">{t('teamsAddPlaceholder')}</option>
            {availableAgents.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </NativeSelect>
          <Button
            type="button"
            variant="bare"
            size="sm"
            disabled={!agentPick || memberBusy}
            onClick={() => void addMember()}
            className="shrink-0 gap-1 border border-line-container bg-master-canvas px-2.5 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-40 [&_svg]:size-3.5"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {t('teamsAddBtn')}
          </Button>
        </div>
      )}
      {selected.team.status === 'active' && agentLoadError && (
        <p className="mt-1.5 text-size-body-sm text-master-ink-faint">
          {t('teamsAgentLoadInline', { error: agentLoadError })}
        </p>
      )}
      {selected.team.status === 'active' &&
        agentLoaded &&
        !agentLoadError &&
        agentOptions.length === 0 && (
          <p className="mt-1.5 text-size-body-sm text-master-ink-faint">
            {t('teamsNoAgentsInline')}
          </p>
        )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
