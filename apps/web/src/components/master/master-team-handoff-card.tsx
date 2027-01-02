// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { AlertCircle, FileCheck2 } from 'lucide-react'
import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { toFriendlyOr } from '@ihui/shared/utils'
import { handoffAgentTeam } from '@/lib/agent-team'
import { createClientId } from '@/lib/client-id'
import { memberName } from './master-teams-model'
import type { MasterTeamsController } from './use-master-teams'

const SHA256_RE = /^[a-fA-F0-9]{64}$/

/** 团队产物转交：选收件智能体 + 填服务器上的产物路径，摘要可留空由后端现算。 */
export function MasterTeamHandoffCard({ team }: { team: MasterTeamsController }) {
  const { t, selected, members, agentNames, refreshInbox } = team
  const [recipient, setRecipient] = React.useState('')
  const [artifactPath, setArtifactPath] = React.useState('')
  const [sha256, setSha256] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState('')
  const [error, setError] = React.useState('')
  const teamId = selected?.team.id ?? ''
  const teamIdRef = React.useRef(teamId)
  teamIdRef.current = teamId
  const idempotencyRef = React.useRef<{ signature: string; key: string } | null>(null)

  React.useEffect(() => {
    idempotencyRef.current = null
    setRecipient('')
    setArtifactPath('')
    setSha256('')
    setNotice('')
    setError('')
  }, [teamId])

  if (!selected) return null
  const agentMembers = members.filter((member) => member.memberKind === 'agent')
  if (selected.team.status !== 'active') return null

  const trimmedSha = sha256.trim()
  const shaOk = trimmedSha === '' || SHA256_RE.test(trimmedSha)
  const canSubmit = Boolean(recipient) && artifactPath.trim() !== '' && shaOk && !busy

  const submit = async () => {
    if (!canSubmit) return
    const targetTeamId = selected.team.id
    const signature = `${targetTeamId}\u0000${recipient}\u0000${artifactPath.trim()}\u0000${trimmedSha.toLowerCase()}`
    let pending = idempotencyRef.current
    if (!pending || pending.signature !== signature) {
      pending = { signature, key: `handoff_${createClientId()}` }
      idempotencyRef.current = pending
    }
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await handoffAgentTeam(targetTeamId, {
        artifactPath: artifactPath.trim(),
        toMember: { memberKind: 'agent', memberId: recipient },
        ...(trimmedSha ? { sha256: trimmedSha } : {}),
        idempotencyKey: pending.key,
      })
      idempotencyRef.current = null
      if (teamIdRef.current !== targetTeamId) return
      setArtifactPath('')
      setSha256('')
      setNotice(t('teamsHandoffSuccess'))
      try {
        await refreshInbox(targetTeamId)
      } catch {
        // 转交已经成功，通讯刷新失败不能反过来把成功回执改写成失败。
      }
    } catch (cause) {
      if (teamIdRef.current !== targetTeamId) return
      setError(toFriendlyOr(cause, t('teamsHandoffFailed')))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-lg bg-master-canvas p-4" data-testid="master-team-handoff-card">
      <p className="flex items-center gap-1.5 text-size-label font-medium text-master-ink">
        <FileCheck2 className="h-3.5 w-3.5 text-master-ink-muted" />
        {t('teamsHandoffTitle')}
      </p>
      <p className="mt-1 text-size-body-sm leading-5 text-master-ink-faint">
        {t('teamsHandoffDesc')}
      </p>
      {agentMembers.length === 0 ? (
        <p className="mt-2 text-size-body-sm text-master-ink-faint">{t('teamsHandoffNoAgents')}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <NativeSelect
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              disabled={busy}
              aria-label={t('teamsHandoffRecipientAria')}
              data-testid="master-team-handoff-recipient"
              className="h-8 w-32 shrink-0 rounded-md border border-line-container bg-master-surface px-2 text-size-label text-master-ink outline-none transition focus:border-line-focus"
            >
              <option value="">{t('teamsHandoffRecipientPlaceholder')}</option>
              {agentMembers.map((member) => (
                <option key={member.id} value={member.memberId}>
                  {memberName(member, selected.team.ownerId, agentNames, t)}
                </option>
              ))}
            </NativeSelect>
            <Input
              value={artifactPath}
              onChange={(event) => setArtifactPath(event.target.value)}
              disabled={busy}
              placeholder={t('teamsHandoffPathPlaceholder')}
              aria-label={t('teamsHandoffPathAria')}
              data-testid="master-team-handoff-path"
              maxLength={1024}
              className="h-8 min-w-[12rem] flex-1 rounded-md border border-line-container bg-master-surface px-2 text-size-label text-master-ink shadow-none outline-none transition placeholder:text-master-ink-faint focus:border-line-focus"
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Input
              value={sha256}
              onChange={(event) => setSha256(event.target.value)}
              disabled={busy}
              placeholder={t('teamsHandoffShaPlaceholder')}
              aria-label={t('teamsHandoffShaAria')}
              data-testid="master-team-handoff-sha"
              maxLength={64}
              className="h-8 min-w-[12rem] flex-1 rounded-md border border-line-container bg-master-surface px-2 font-mono text-size-caption text-master-ink shadow-none outline-none transition placeholder:font-sans placeholder:text-master-ink-faint focus:border-line-focus"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              padX="2.5"
              data-testid="master-team-handoff-submit"
              disabled={!canSubmit}
              onClick={() => void submit()}
              className="shrink-0 gap-1 bg-master-canvas text-size-label text-master-ink shadow-none transition hover:bg-master-soft-2 hover:text-master-ink disabled:opacity-40"
            >
              {busy ? t('teamsHandoffSubmitting') : t('teamsHandoffSubmit')}
            </Button>
          </div>
          {!shaOk ? (
            <p className="mt-1.5 text-size-body-sm text-master-red">
              {t('teamsHandoffShaInvalid')}
            </p>
          ) : null}
        </>
      )}
      {notice ? (
        <p
          role="status"
          data-testid="master-team-handoff-notice"
          className="mt-2 text-size-body-sm text-master-green"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          data-testid="master-team-handoff-error"
          className="mt-2 flex items-start gap-1.5 text-size-body-sm text-master-red"
        >
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="min-w-0 flex-1">{error}</span>
        </p>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
