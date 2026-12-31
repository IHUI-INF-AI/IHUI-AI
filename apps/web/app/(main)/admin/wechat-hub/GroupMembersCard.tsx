// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Users } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
type TFn = (key: string, values?: Record<string, string | number>) => string
import { wechatHubApi } from './wechat-hub-api'

/** 群成员快照：bridge 后端可主动拉取；iLink 不支持群聊。 */
export default function GroupMembersCard({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatHubUi') as unknown as TFn
  const [conversationId, setConversationId] = React.useState('none')
  const queryClient = useQueryClient()
  const conversationsQuery = useQuery({
    queryKey: ['wechat-hub', 'conversations', accountId],
    queryFn: () => wechatHubApi.conversations(accountId, 100),
    refetchInterval: 30_000,
  })
  const membersQuery = useQuery({
    queryKey: ['wechat-hub', 'group-members', accountId, conversationId],
    queryFn: () => wechatHubApi.groupMembers(accountId, conversationId),
    enabled: conversationId !== 'none',
  })
  const syncMutation = useMutation({
    mutationFn: () => wechatHubApi.syncGroupMembers(accountId, conversationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['wechat-hub', 'group-members', accountId, conversationId],
      })
      await queryClient.invalidateQueries({
        queryKey: ['wechat-hub', 'conversations', accountId],
      })
    },
  })
  const groups = (conversationsQuery.data ?? []).filter((item) => item.kind === 'group')
  const resetSyncMutation = syncMutation.reset
  React.useEffect(() => {
    resetSyncMutation()
    // 切换群后清掉上一个群的同步结果，避免误导。
  }, [conversationId, resetSyncMutation])

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-body">
          <Users className="h-4 w-4" />
          {t('groupMembers')}
        </CardTitle>
        <CardDescription>{t('groupMembersDesc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Select value={conversationId} onValueChange={setConversationId}>
            <SelectTrigger>
              <SelectValue placeholder={t('selectGroup')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('noneSelected')}</SelectItem>
              {groups.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.title || group.platformChatId}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            disabled={conversationId === 'none' || syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
          >
            {syncMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
            ) : (
              <RefreshCw className="mr-1 h-4 w-4" />
            )}
            {t('pullMembers')}
          </Button>
        </div>
        {syncMutation.isError ? (
          <p className="font-[weight:inherit] text-body text-destructive">
            {toFriendlyOr(syncMutation.error, t('syncFailed'))}
          </p>
        ) : syncMutation.data && !syncMutation.data.result.ok ? (
          <p className="font-[weight:inherit] text-body text-destructive">
            {syncMutation.data.result.reason ||
              (syncMutation.data.result.status === 'unsupported'
                ? t('unsupportedPull')
                : t('syncFailed'))}
          </p>
        ) : syncMutation.data ? (
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            {t('syncedSummary', { synced: syncMutation.data.synced, removed: syncMutation.data.removed })}
          </p>
        ) : null}
        {conversationId === 'none' ? (
          <p className="font-[weight:inherit] text-body text-muted-foreground">{t('selectFirst')}</p>
        ) : membersQuery.isLoading ? (
          <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loadingMembers')}
          </div>
        ) : (membersQuery.data ?? []).length === 0 ? (
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            {t('noMembers')}
          </p>
        ) : (
          <div className="max-h-[220px] space-y-1 overflow-y-auto pr-1">
            {(membersQuery.data ?? []).map((member) => (
              <div
                key={member.id}
                className="font-[weight:inherit] flex items-center justify-between rounded-md bg-muted-soft px-2 py-1.5 text-body"
              >
                <span className="truncate">
                  {member.nickname || member.memberId}
                  <span className="font-[weight:inherit] ml-2 text-label text-muted-foreground">
                    {member.role}
                  </span>
                </span>
                <span className="font-[weight:inherit] ml-2 shrink-0 text-label text-muted-foreground">
                  @{member.memberId}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠