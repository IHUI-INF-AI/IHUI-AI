// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ClipboardList, CalendarClock, Lock } from 'lucide-react'

import { getMySignUps, cancelSignUp, submitSignUp } from '@ihui/api-client'
import { Loading, Badge, Button } from '@ihui/ui-react'
import { AuthGatePrompt, ListPager, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'

interface SignUpRow {
  id: string
  examId: string
  status: string
  signedAt: string
  examTitle?: string | null
  examStartTime?: string | null
  examEndTime?: string | null
}

interface SignUpsData {
  list: SignUpRow[]
  total: number
}

const PAGE_SIZE = 10

/** 后端判据(判据源 apps/api/src/routes/exam.ts 报名域注释)对本账号可能返回的拒绝状态码;
 *  2026-09-25 C 方案后会员按 user_id 归属放行(正常路径拿本人数据),403 态保留为防御分支
 *  (如 /signup/list 管理查询面)。错误对象带上它,UI 才能把"无权读取"与"其它失败"分流 */
const FORBIDDEN_STATUS = 403
type ForbiddenAwareError = Error & { status?: number }

const EXAM_STATUS_KEYS: Record<'pending' | 'attended' | 'canceled', string> = {
  pending: 'status.pending',
  attended: 'status.attended',
  canceled: 'status.canceled',
}

const STATUS_CLS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  attended: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  canceled: 'bg-muted text-muted-foreground',
}

function statusClsOf(s: string) {
  return STATUS_CLS[s] ?? 'bg-muted text-muted-foreground'
}

export default function MemberExamSignUpPage() {
  const t = useTranslations('memberExamSignUpPage')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)

  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'exam', 'signups', page],
    queryFn: async () => {
      const r = await getMySignUps({ page, pageSize: PAGE_SIZE })
      if (!r.success) {
        // 状态码必须带出来:403 是"本路由对普通会员结构性不可用",与其它失败混在一起就藏掉了结论
        const e = new Error(r.error) as ForbiddenAwareError
        e.status = r.status
        throw e
      }
      return r.data as SignUpsData
    },
    enabled: allow,
    // 403 是永久结论而非抖动,重试只会把同一个拒绝打四遍
    retry: (failureCount, err) =>
      (err as ForbiddenAwareError).status === FORBIDDEN_STATUS ? false : failureCount < 3,
  })

  const cancelMut = useMutation({
    mutationFn: (signupId: string) => cancelSignUp(signupId),
    onSuccess: (r) => {
      if (r.success) {
        toast.success(t('cancelSuccess'))
        qc.invalidateQueries({ queryKey: ['member', 'exam', 'signups'] })
      } else {
        toast.error(r.error || t('cancelFailed'))
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const submitMut = useMutation({
    mutationFn: (signupId: string) => submitSignUp(signupId),
    onSuccess: (r) => {
      if (r.success) {
        toast.success(t('submitSuccess'))
        qc.invalidateQueries({ queryKey: ['member', 'exam', 'signups'] })
      } else {
        toast.error(r.error || t('submitFailed'))
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const queryError = error as ForbiddenAwareError | null
  // 403 防御分支:2026-09-25 C 方案后会员按 user_id 归属放行,正常路径拿本人报名;
  // 此态仅在授权拒绝(如管理查询面被会员触达)时出现,必须说出来,
  // 不得用"暂无报名记录"把一次授权拒绝洗成"你没有数据"。
  const denied = queryError?.status === FORBIDDEN_STATUS
  /** signupId = 报名行主键(`/signup/my` 返回的 `id`),不是 examId —— 后端 DELETE /signup/:sid
   *  按 `eq(examSignUp.id, sid)` 删行,传 examId 会删掉另一场考试(或别人)的报名。 */
  function handleCancel(signupId: string) {
    void confirmDialog({ title: t('cancelConfirm') }).then((ok) => {
      if (ok) cancelMut.mutate(signupId)
    })
  }

  /** submit 的归属由后端 JWT 判定(C 方案),UI 只传 signupId —— 报名行主键,不是 examId。 */
  function handleSubmit(signupId: string) {
    void confirmDialog({ title: t('submitConfirm') }).then((ok) => {
      if (ok) submitMut.mutate(signupId)
    })
  }

  function statusLabel(s: string) {
    if (s === 'pending' || s === 'attended' || s === 'canceled') {
      return t(EXAM_STATUS_KEYS[s as 'pending' | 'attended' | 'canceled']!)
    }
    return s || t('status.unknown')
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <ClipboardList className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('description')}</p>
      </div>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : queryError ? (
        denied ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
            <Lock className="h-8 w-8 text-muted-foreground opacity-40" />
            <p className="text-body font-medium">{t('adminOnly.title')}</p>
            <p className="text-body text-muted-foreground">{t('adminOnly.description')}</p>
          </div>
        ) : (
          <ErrorState
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(queryError)}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        )
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
          <ClipboardList className="h-8 w-8 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line-container">
          <div className="overflow-x-auto">
            <table className="w-full text-body">
              <thead className="bg-muted/50 text-left text-label text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('columns.examName')}</th>
                  <th className="px-3 py-2 font-medium">{t('columns.signedAt')}</th>
                  <th className="px-3 py-2 font-medium">{t('columns.examTime')}</th>
                  <th className="px-3 py-2 font-medium">{t('columns.status')}</th>
                  <th className="px-3 py-2 text-right font-medium">{t('columns.action')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const sc = statusClsOf(r.status)
                  const canCancel = r.status === 'pending'
                  return (
                    <tr key={r.id} className="transition-colors hover:bg-muted/30">
                      <td className="px-3 py-2 font-medium">
                        {r.examTitle ?? r.examId.slice(0, 8)}
                      </td>
                      <td className="px-3 py-2 text-label text-muted-foreground">
                        {r.signedAt ? formatLocalDateTime(r.signedAt, locale) : '-'}
                      </td>
                      <td className="px-3 py-2 text-label text-muted-foreground">
                        {r.examStartTime ? (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" />
                            {formatLocalDateTime(r.examStartTime, locale)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            'h-auto border-transparent hover:bg-transparent',
                            cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                              sc,
                            ),
                          )}
                        >
                          {statusLabel(r.status)}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {canCancel ? (
                          <span className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={submitMut.isPending}
                              onClick={() => handleSubmit(r.id)}
                            >
                              {t('submitBtn')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              disabled={cancelMut.isPending}
                              onClick={() => handleCancel(r.id)}
                            >
                              {t('cancelBtn')}
                            </Button>
                          </span>
                        ) : (
                          <span className="text-label text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {allow && total > PAGE_SIZE && (
        <ListPager
          summary={t('total', { n: total })}
          page={page}
          totalPages={totalPages}
          pageLabel={`${page} / ${totalPages}`}
          prevLabel={t('prevPage')}
          nextLabel={t('nextPage')}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
