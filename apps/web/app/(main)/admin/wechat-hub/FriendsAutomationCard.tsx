// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 新朋友自动化卡：扫描待处理的好友申请 / 进群邀请，逐条二次确认后通过。
 *
 * 四道闸：账号策略默认关、写动作必须显式 confirmed、每小时频次上限、审计留痕。
 * 扫描是只读路径；通过是写动作，会点微信客户端，策略关闭时前端先拦一道，后端再拦一道。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck, UserPlus } from 'lucide-react'
import { Loading, Button, Card, CardContent, Input, Label, Switch } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { ApiError } from '@ihui/api-client'
// AGENTS §4:原生 confirm() 禁用，二次确认走项目自有 useConfirm 弹窗出口
import { useConfirm } from '@/hooks/use-confirm'
import type { WechatFriendRequestKind } from '@ihui/types'
import { formatWechatMonthDayTime } from './format-time'
import { wechatHubApi } from './wechat-hub-api'
import { downloadBlob } from '@/lib/download'
import { AiAlert } from '@/components/ai/ai-assist'

const MIN_LIMIT = 1
const MAX_LIMIT = 10

const KIND_KEYS: Record<WechatFriendRequestKind, 'kindFriend' | 'kindGroup'> = {
  friend: 'kindFriend',
  'group-invite': 'kindGroup',
}

const FRIEND_ERROR_KEYS = {
  WECHAT_FRIENDS_DISABLED: 'errDisabled',
  CONFIRM_REQUIRED: 'errConfirmRequired',
  RATE_LIMITED: 'errRateLimited',
  REQUEST_NOT_FOUND: 'errNotFound',
} as const

interface FriendErrorView {
  title: string
  detail: string
}

export default function FriendsAutomationCard({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatFriendsAutomation')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const describeFriendError = (e: unknown): FriendErrorView => {
    const errorCode = e instanceof ApiError ? e.errorCode : undefined
    const rawMessage = toFriendlyOr(e, '')
    const mappedTitle = errorCode && Object.prototype.hasOwnProperty.call(FRIEND_ERROR_KEYS, errorCode) ? t(FRIEND_ERROR_KEYS[errorCode as keyof typeof FRIEND_ERROR_KEYS]) : undefined
    if (mappedTitle) return { title: mappedTitle, detail: rawMessage && rawMessage !== mappedTitle ? rawMessage : '' }
    return { title: rawMessage || t('opFailed'), detail: '' }
  }
  const forceNextScan = React.useRef(false)
  const overviewQuery = useQuery({
    queryKey: ['wechat-hub', 'friends', accountId],
    // 桥侧每 3 分钟后台巡检一次、请求默认读缓存；卡片 30 秒自动刷一次即可秒显新申请。
    // 「立即扫描」把 forceNextScan 置 true，下一次请求会要求桥做一次实时采集。
    queryFn: async () => {
      const force = forceNextScan.current
      forceNextScan.current = false
      return wechatHubApi.friendsOverview(accountId, force)
    },
    refetchInterval: 30_000,
  })
  const overview = overviewQuery.data
  const policy = overview?.policy
  const scan = overview?.scan
  const audit = overview?.audit ?? []

  const [limitDraft, setLimitDraft] = React.useState('')
  const [draftTouched, setDraftTouched] = React.useState(false)
  const [policyError, setPolicyError] = React.useState<FriendErrorView | null>(null)
  const [acceptError, setAcceptError] = React.useState<FriendErrorView | null>(null)
  const [pendingRequestId, setPendingRequestId] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState(false)
  // 通过后回执里的剩余额度：让用户直接看到「今天还能通过几个」，不用自己算。
  const [lastQuota, setLastQuota] = React.useState<{ today: number; hour: number } | null>(null)
  const [exportError, setExportError] = React.useState<string | null>(null)

  // 后端策略刷新后，未手动改过的草稿跟随最新值，避免输入框显示旧上限
  React.useEffect(() => {
    if (policy && !draftTouched) setLimitDraft(String(policy.maxAcceptsPerHour))
  }, [policy, draftTouched])

  const policyMutation = useMutation({
    mutationFn: (patch: { enabled?: boolean; maxAcceptsPerHour?: number }) =>
      wechatHubApi.updateFriendsPolicy(accountId, patch),
    onSuccess: () => {
      setPolicyError(null)
      setDraftTouched(false)
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'friends', accountId] })
    },
    onError: (e) => setPolicyError(describeFriendError(e)),
  })

  const acceptMutation = useMutation({
    mutationFn: (requestId: string) => wechatHubApi.acceptFriend(accountId, requestId, true),
    onSuccess: (view) => {
      setAcceptError(null)
      setPendingRequestId(null)
      if (typeof view.remainingToday === 'number' || typeof view.remainingThisHour === 'number') {
        setLastQuota({
          today: view.remainingToday ?? 0,
          hour: view.remainingThisHour ?? 0,
        })
      }
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'friends', accountId] })
    },
    onError: (e) => {
      setPendingRequestId(null)
      setAcceptError(describeFriendError(e))
      // 被闸拦下也会记一条审计，刷新后跟着更新
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'friends', accountId] })
    },
  })

  const parsedLimit = Number(limitDraft)
  const limitValid =
    Number.isInteger(parsedLimit) && parsedLimit >= MIN_LIMIT && parsedLimit <= MAX_LIMIT
  const canSaveLimit =
    policy !== undefined && limitValid && parsedLimit !== policy.maxAcceptsPerHour

  const handleAccept = async (request: {
    requestId: string
    nickname: string
    kind: WechatFriendRequestKind
  }) => {
    // 策略关闭时前端先拦一道，不给后端送写请求
    if (!policy?.enabled) {
      setAcceptError({ title: t('policyClosed'), detail: '' })
      return
    }
    const kindLabel = t(KIND_KEYS[request.kind])
    const ok = await confirm({
      title: t('confirmTitle'),
      description: t('confirmDesc', { nickname: request.nickname, kind: kindLabel }),
      confirmText: t('confirmPass'),
    })
    if (!ok) return
    setAcceptError(null)
    setPendingRequestId(request.requestId)
    acceptMutation.mutate(request.requestId)
  }

  const auditEntries = audit.slice(-5).reverse()

  // 审计导出走带鉴权的 Blob 下载：接口要 Bearer token，直接给 <a href> 会被 401 挡掉。
  const handleExportAudit = async () => {
    setExporting(true)
    setExportError(null)
    try {
      const blob = await wechatHubApi.friendsAuditCsv(accountId)
      const stamp = new Date().toISOString().slice(0, 10)
      downloadBlob(blob, `friends-audit-${stamp}.csv`)
    } catch (e) {
      setExportError(toFriendlyOr(e, t('exportFailed')))
    } finally {
      setExporting(false)
    }
  }

  if (overviewQuery.isLoading && !overview) {
    return (
      <Card>
        <CardContent className="font-[weight:inherit] flex items-center gap-2 py-2 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          <span>{t('loadingRequests')}</span>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4" />
            <p className="text-body font-medium">{t('title')}</p>
            {policy?.enabled ? (
              <span className="font-[weight:inherit] text-label text-muted-foreground">
                {t('enabledStatus', { count: policy.maxAcceptsPerHour })}
              </span>
            ) : (
              <span className="font-[weight:inherit] text-label text-muted-foreground">
                {t('disabledStatus')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={exporting || overviewQuery.isLoading}
              onClick={() => void handleExportAudit()}
            >
              {exporting ? <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" /> : null}
              <span>{t('exportAudit')}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={overviewQuery.isFetching}
              onClick={() => {
                // 手动刷新走实时采集：桥在后台用消息点击读一次，不会把微信拉到前台
                forceNextScan.current = true
                void overviewQuery.refetch()
              }}
            >
              {overviewQuery.isFetching ? (
                <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" />
              ) : null}
              <span>{t('scanNow')}</span>
            </Button>
          </div>
        </div>

        <div className="space-y-2 rounded-md p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              <p className="text-body font-medium">{t('policyTitle')}</p>
            </div>
            <Switch
              checked={policy?.enabled ?? false}
              onCheckedChange={(enabled) => policyMutation.mutate({ enabled })}
              aria-label={t('switchAria')}
              disabled={policyMutation.isPending}
            />
          </div>
          {policy?.enabled ? (
            <>
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label
                    htmlFor="wechat-friends-max-per-hour"
                    className="font-[weight:inherit] text-label text-muted-foreground"
                  >
                    {t('maxPerHour')}
                  </Label>
                  <Input
                    id="wechat-friends-max-per-hour"
                    type="number"
                    min={MIN_LIMIT}
                    max={MAX_LIMIT}
                    value={limitDraft}
                    onChange={(event) => {
                      setLimitDraft(event.target.value)
                      setDraftTouched(true)
                    }}
                    className="font-[weight:inherit] h-8 w-24 px-2 text-body"
                  />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!canSaveLimit || policyMutation.isPending}
                  onClick={() => {
                    if (!limitValid) return
                    policyMutation.mutate({ maxAcceptsPerHour: parsedLimit })
                  }}
                >
                  {policyMutation.isPending ? (
                    <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" />
                  ) : null}
                  <span>{t('saveLimit')}</span>
                </Button>
              </div>
              {limitDraft && !limitValid ? (
                <span className="font-[weight:inherit] text-label text-red-500 dark:text-red-400">
                  {t('limitInvalid', { min: MIN_LIMIT, max: MAX_LIMIT })}
                </span>
              ) : null}
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('gatesHint', { day: policy.maxAcceptsPerDay ?? 10, gap: policy.minGapSeconds ?? 60 })}
              </p>
            </>
          ) : (
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              {t('disabledHint', { max: policy?.maxAcceptsPerHour ?? MAX_LIMIT })}
            </p>
          )}
          {policyError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
              variant="danger"
              title={policyError.title}
              description={policyError.detail || undefined}
            />
          ) : null}
        </div>

        {scan?.status === 'disabled' ? (
          <Alert
            variant="info"
            title={t('bridgeDisabled')}
          />
        ) : scan?.status === 'failed' ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('scanFailed')}
            description={scan.reason || t('bridgeNoReason')}
          />
        ) : scan ? (
          <div className="space-y-2">
            {scan.stale ? (
              <p className="font-[weight:inherit] text-label text-amber-600 dark:text-amber-400">
                {t('staleSnapshot', { seconds: Math.round((scan.cacheAgeMs ?? 0) / 1000) })}
              </p>
            ) : null}
            {scan.requests.length === 0 ? (
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('emptyRequests', { count: scan.rawCount })}
              </p>
            ) : (
              <ul className="space-y-2">
                {scan.requests.map((request) => {
                  const cannotClick = !request.clickable
                  const buttonDisabled =
                    !policy?.enabled ||
                    cannotClick ||
                    pendingRequestId === request.requestId ||
                    acceptMutation.isPending
                  return (
                    <li
                      key={request.requestId}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line-divider px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-[weight:inherit] truncate text-body">
                            {request.nickname || t('nicknameMissing')}
                          </span>
                          <span className="font-[weight:inherit] text-label text-muted-foreground">
                            {t(KIND_KEYS[request.kind])}
                          </span>
                          <span className="font-[weight:inherit] text-label text-muted-foreground">
                            {formatWechatMonthDayTime(
                              Number.isFinite(request.seenAt) ? request.seenAt : null,
                              '—',
                            )}
                          </span>
                        </div>
                        {request.source ? (
                          <p className="font-[weight:inherit] text-label text-muted-foreground">
                            {t('source', { source: request.source })}
                          </p>
                        ) : null}
                        {cannotClick ? (
                          <p className="font-[weight:inherit] text-label text-amber-600 dark:text-amber-400">
                            {t('notClickable')}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={buttonDisabled}
                        onClick={() => handleAccept(request)}
                      >
                        {pendingRequestId === request.requestId ? (
                          <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" />
                        ) : null}
                        <span>{t('pass')}</span>
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : (
          <p className="font-[weight:inherit] text-label text-muted-foreground">{t('noScanResult')}</p>
        )}

        {acceptError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={acceptError.title}
            description={acceptError.detail || undefined}
          />
        ) : null}

        {exportError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('exportAuditFailed')}
            description={exportError}
          />
        ) : null}

        {lastQuota ? (
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {t('quotaNotice', { hour: lastQuota.hour, today: lastQuota.today })}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-body font-medium">{t('recentActions')}</span>
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              {t('recentFive')}
            </span>
          </div>
          {auditEntries.length === 0 ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">{t('noAudit')}</p>
          ) : (
            <ul className="font-[weight:inherit] space-y-0.5 text-label">
              {auditEntries.map((entry, index) => (
                <li
                  key={`${entry.at}-${entry.requestId}-${index}`}
                  className="flex flex-wrap items-baseline gap-x-2"
                >
                  <span className="text-muted-foreground">
                    {formatWechatMonthDayTime(Number.isFinite(entry.at) ? entry.at : null, '—')}
                  </span>
                  <span className="truncate">{entry.nickname || t('unnamed')}</span>
                  {entry.ok ? (
                    <span className="text-emerald-600 dark:text-emerald-400">{t('success')}</span>
                  ) : (
                    <span className="text-red-600 dark:text-red-400">{t('failed')}</span>
                  )}
                  {entry.errorCode ? (
                    <span className="text-muted-foreground">{entry.errorCode}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        {overviewQuery.isError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('loadFailed')}
            description={toFriendlyOr(overviewQuery.error, '')}
          />
        ) : null}
        {/* useConfirm 的弹窗必须挂进组件树，否则二次确认点了没反应 */}
        <ConfirmDialogRenderer />
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠