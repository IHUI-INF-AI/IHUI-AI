// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 员工报销自助页(2026-11-24 十一波)。
 *
 * 背景:后端自助面(POST /my/submit、GET /my)在四波就落地,管理面注释也写着
 * "提单在员工自助端",但 web 侧从来没有那一页 —— 员工拿到的是"端点存在、入口不存在"。
 * 本页补上入口:表单见 claim-form.tsx(审批人自动预选、票据逐件上传),列表见 claim-list.tsx。
 * 归属与权限全在服务端(requireSelf + 本人档案解析),前端不传 employeeId。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { RefreshCw } from 'lucide-react'

import { Loading, Button } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ClaimForm, type Roster } from './claim-form'
import { ClaimList, type Claim } from './claim-list'
import type { T } from './labels'

const EXP = '/api/hr-expense'

export default function MyExpensePage() {
  const t = useTranslations('hrGap') as unknown as T
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const { ready, allow } = useAuthGate()

  const rosterQ = useQuery({
    queryKey: ['hrx', 'my', 'approvers'],
    queryFn: () => api<Roster>(`${EXP}/my/approvers`),
    enabled: allow,
    retry: false,
  })
  const listQ = useQuery({
    queryKey: ['hrx', 'my', 'list'],
    queryFn: () => api<{ list: Claim[] }>(`${EXP}/my`),
    enabled: allow,
    retry: false,
  })

  if (!ready) {
    return (
      <FeaturePageShell title={t('myExpenseTitle')}>
        <div className="flex items-center justify-center gap-2 py-6 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('checkingAuth')}
        </div>
      </FeaturePageShell>
    )
  }
  if (!allow) {
    return (
      <FeaturePageShell title={t('myExpenseTitle')}>
        <AuthGatePrompt message={t('loginRequiredExpense')} />
      </FeaturePageShell>
    )
  }

  const rows = listQ.data?.list ?? []

  return (
    <FeaturePageShell title={t('myExpenseTitle')}>
      {rosterQ.isError ? (
        <ErrorState
          dense
          className="mb-3"
          message={t('rosterLoadFailed')}
          hint={toUserFriendlyMessage(rosterQ.error)}
          onRetry={() => void rosterQ.refetch()}
          retryLabel={tc('retry')}
        />
      ) : null}

      <ClaimForm
        roster={rosterQ.data}
        onSubmitted={() => qc.invalidateQueries({ queryKey: ['hrx', 'my', 'list'] })}
      />

      <div className="mt-4 flex items-center justify-between gap-2">
        <h2 className="section-title-sm">{t('expMyList')}</h2>
        <Button size="sm" variant="outline" onClick={() => listQ.refetch()}>
          <RefreshCw className="mr-1 h-3 w-3" />
          {t('refresh')}
        </Button>
      </div>
      {listQ.error ? (
        <ErrorState
          dense
          message={t('expenseLoadFailed')}
          hint={toUserFriendlyMessage(listQ.error)}
          onRetry={() => void listQ.refetch()}
          retryLabel={tc('retry')}
        />
      ) : listQ.isLoading ? (
        <div className="font-[weight:inherit] mt-2 flex items-center gap-2 text-label text-muted-foreground">
          <Loading iconOnly size="md" className="h-3 w-3" />
          {t('loading')}
        </div>
      ) : (
        <ClaimList rows={rows} />
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
