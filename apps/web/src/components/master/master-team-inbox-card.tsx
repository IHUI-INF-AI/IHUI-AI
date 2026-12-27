// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { isOwnUnread } from '@ihui/shared/agent-teams'
import { CheckCheck, Inbox, RefreshCw, Send, Users } from 'lucide-react'
import { Button, NativeSelect } from '@ihui/ui-react'
import { memberName, teamInboxAccess } from './master-teams-model'
import { MasterTeamInboxList } from './master-team-inbox-list'
import type { MasterTeamsController } from './use-master-teams'

export function MasterTeamInboxCard({ team }: { team: MasterTeamsController }) {
  const {
    t,
    selected,
    members,
    agentNames,
    inbox,
    inboxLoading,
    inboxError,
    msgText,
    setMsgText,
    msgPick,
    setMsgPick,
    msgDispatch,
    setMsgDispatch,
    sending,
    discussing,
    readingAll,
    refreshInbox,
    sendMessage,
    discuss,
    markAllRead,
  } = team
  if (!selected) return null
  const agentMembers = members.filter((member) => member.memberKind === 'agent')
  const { viewer } = teamInboxAccess(members, selected.team.ownerId)

  return (
    <div className="rounded-lg bg-master-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-size-label font-medium text-master-ink">
          <Inbox className="h-3.5 w-3.5 text-master-ink-muted" />
          {t('teamsInboxTitle')}
        </p>
        <Button
          type="button"
          variant="bare"
          size="xs"
          onClick={() => void refreshInbox(selected.team.id)}
          aria-label={t('teamsInboxRefreshAria')}
          className="shrink-0 gap-1.5 border border-line-divider px-2 text-size-label text-master-ink transition hover:bg-master-soft-4 [&_svg]:size-3.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${inboxLoading ? 'animate-spin' : ''}`} />
          {t('teamsInboxSeeReplies')}
        </Button>
        {inbox.some((entry) => isOwnUnread(entry, viewer)) && (
          <Button
            type="button"
            variant="bare"
            size="xs"
            disabled={readingAll}
            onClick={() => void markAllRead()}
            aria-label={t('teamsInboxMarkAllAria')}
            className="shrink-0 gap-1.5 border border-line-divider px-2 text-size-label text-master-ink transition hover:bg-master-soft-4 disabled:opacity-50 [&_svg]:size-3.5"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {readingAll ? t('teamsInboxMarking') : t('teamsInboxMarkAll')}
          </Button>
        )}
      </div>
      <p className="mt-1 text-size-body-sm leading-5 text-master-ink-faint">
        {t('teamsInboxDesc')}
      </p>

      {selected.team.status === 'active' &&
        (agentMembers.length > 0 ? (
          <>
            <div className="mt-2 flex items-center gap-2">
              <NativeSelect
                value={msgPick}
                onChange={(event) => setMsgPick(event.target.value)}
                aria-label={t('teamsRecipientAria')}
                className="h-8 w-28 shrink-0 rounded-md border border-line-container bg-master-surface px-2 text-size-label text-master-ink outline-none transition focus:border-line-focus"
              >
                <option value="">{t('teamsRecipientPlaceholder')}</option>
                {agentMembers.map((member) => (
                  <option key={member.id} value={member.memberId}>
                    {memberName(member, selected.team.ownerId, agentNames, t)}
                  </option>
                ))}
              </NativeSelect>
              <input
                value={msgText}
                onChange={(event) => setMsgText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void sendMessage()
                }}
                placeholder={t('teamsMsgPlaceholder')}
                aria-label={t('teamsMsgAria')}
                maxLength={4000}
                className="h-8 min-w-0 flex-1 rounded-md border border-line-container bg-master-surface px-2 text-size-label text-master-ink outline-none transition placeholder:text-master-ink-faint focus:border-line-focus"
              />
              <Button
                type="button"
                variant="bare"
                size="sm"
                aria-label={t('teamsSendAria')}
                disabled={!msgPick || !msgText.trim() || sending || discussing}
                onClick={() => void sendMessage()}
                className="shrink-0 gap-1 border border-line-container bg-master-canvas px-2.5 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-40 [&_svg]:size-3.5"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? t('teamsSending') : t('teamsSend')}
              </Button>
            </div>

            {agentMembers.length >= 2 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <Button
                  type="button"
                  variant="bare"
                  size="sm"
                  disabled={!msgText.trim() || discussing || sending}
                  onClick={() => void discuss()}
                  className="shrink-0 gap-1 border border-line-container bg-master-canvas px-2.5 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-40 [&_svg]:size-3.5"
                >
                  <Users className="h-3.5 w-3.5" />
                  {discussing ? t('teamsDiscussing') : t('teamsDiscuss')}
                </Button>
                <span className="text-size-body-sm leading-5 text-master-ink-faint">
                  {t('teamsDiscussHint')}
                </span>
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-size-body-sm text-master-ink-muted">
                <input
                  type="checkbox"
                  checked={msgDispatch}
                  onChange={(event) => setMsgDispatch(event.target.checked)}
                  className="h-3.5 w-3.5 rounded-md border border-line-container focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  style={{ accentColor: 'var(--color-master-gold)' }}
                />
                {t('teamsLetExecute')}
              </label>
              <span className="text-size-body-sm text-master-ink-faint">
                {msgDispatch ? t('teamsExecuteHintOn') : t('teamsExecuteHintOff')}
              </span>
            </div>
          </>
        ) : (
          <p className="mt-2 text-size-body-sm text-master-ink-faint">{t('teamsNeedAgents')}</p>
        ))}

      {inboxError && (
        <p className="mt-2 flex items-start gap-1.5 text-size-body-sm text-master-red">
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="min-w-0 flex-1">{inboxError}</span>
        </p>
      )}
      {inboxLoading && inbox.length === 0 && (
        <p className="mt-2 text-size-label text-master-ink-faint">{t('teamsLoadingInbox')}</p>
      )}
      {!inboxLoading && inbox.length === 0 && !inboxError && (
        <p className="mt-2 text-size-label text-master-ink-faint">{t('teamsInboxEmpty')}</p>
      )}
      {inbox.length > 0 && <MasterTeamInboxList team={team} />}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
