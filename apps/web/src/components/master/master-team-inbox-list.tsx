// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { isDispatchFailed, isOwnUnread } from '@ihui/shared/agent-teams'
import { CheckCheck } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import {
  INBOX_KIND_KEY,
  canMarkInboxEntry,
  formatTeamBytes,
  formatTeamTime,
  inboxPerson,
  teamInboxAccess,
} from './master-teams-model'
import type { MasterTeamsController } from './use-master-teams'

export function MasterTeamInboxList({ team }: { team: MasterTeamsController }) {
  const { t, selected, members, agentNames, inbox, readingId, markRead } = team
  if (!selected) return null
  const ownerId = selected.team.ownerId
  const { iAmLead, viewer } = teamInboxAccess(members, ownerId)

  return (
    <ul className="mt-2 space-y-1">
      {inbox.map((entry) => {
        const from = inboxPerson(entry.fromMemberKind, entry.fromMemberId, ownerId, agentNames, t)
        const to = inboxPerson(entry.toMemberKind, entry.toMemberId, ownerId, agentNames, t)
        const text = typeof entry.payload.text === 'string' ? entry.payload.text : ''
        const artifactPath =
          typeof entry.payload.artifactPath === 'string' ? entry.payload.artifactPath : ''
        const sizeBytes =
          typeof entry.payload.sizeBytes === 'number' ? entry.payload.sizeBytes : null
        // 未读 / 派单失败两条判据都来自 @ihui/shared/agent-teams(2026-12-08 上收):
        // 端内不再各写一份条件,RN 补界面时直接复用同一份口径。
        const unread = isOwnUnread(entry, viewer)
        const dispatchFailed = isDispatchFailed(entry.payload)
        const discussionSummary =
          entry.payload.teamDiscussionSummary === true ||
          entry.payload.teamDiscussionSummary === 'true'
        const kindKey = INBOX_KIND_KEY[entry.kind]
        return (
          <li
            key={entry.id}
            className={`rounded-md px-3 py-2 text-size-label ${
              dispatchFailed ? 'bg-master-red-soft' : 'bg-master-soft-2'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 truncate text-master-ink">
                <span className="text-master-ink-muted">
                  {discussionSummary ? t('teamsDiscussionSummary') : from}
                </span>
                {!discussionSummary && (
                  <>
                    {t('teamsSentTo')}
                    <span>{to}</span>
                  </>
                )}
                <span
                  className={`ml-1.5 rounded-xs px-1 text-size-body-sm ${
                    dispatchFailed
                      ? 'bg-master-red text-master-canvas'
                      : 'bg-master-canvas text-master-ink-faint'
                  }`}
                >
                  {dispatchFailed ? t('teamsDispatchFailed') : kindKey ? t(kindKey) : entry.kind}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-size-body-sm text-master-ink-faint">
                {formatTeamTime(entry.createdAt)}
                {unread && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-master-gold"
                    aria-label={t('teamsUnread')}
                  />
                )}
                {canMarkInboxEntry(entry, ownerId, iAmLead) && (
                  <Button size="auto"
                    type="button"
                    variant="bare"
                    disabled={readingId === entry.id}
                    onClick={() => void markRead(entry)}
                    className="gap-0.5 rounded-md px-1 py-0.5 text-master-ink-faint transition hover:bg-master-soft-4 hover:text-master-ink disabled:opacity-40 [&_svg]:size-3"
                  >
                    <CheckCheck className="h-3 w-3" />
                    {t('teamsMarkRead')}
                  </Button>
                )}
              </span>
            </div>
            {text && (
              <p
                className={`mt-1 whitespace-pre-wrap break-words ${
                  dispatchFailed ? 'text-master-red' : 'text-master-ink'
                }`}
              >
                {text}
              </p>
            )}
            {artifactPath && (
              <p className="mt-1 break-all text-master-ink-muted">
                {t('teamsArtifactPrefix')}
                {artifactPath}
                {sizeBytes !== null
                  ? t('teamsSizeInline', { size: formatTeamBytes(sizeBytes) })
                  : ''}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
