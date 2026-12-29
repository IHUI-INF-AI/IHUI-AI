// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Link as LinkIcon } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CheckCircle2, XCircle, UserPlus } from 'lucide-react'

import {
  eduParentBindingConfirm,
  eduParentBindingDelete,
  eduParentBindingRecords,
  eduParentBindingReject,
} from '@ihui/api-client'
import {
  Loading,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  NativeSelect,
} from '@ihui/ui-react'
import { Alert, ConfirmDialog, Tooltip } from '@/components/feedback'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Input } from '@/components/form'
import { Badge } from '@/components/data'
import { AiAlert } from '@/components/ai/ai-assist'
import { IconDeleteButton } from '@/components/common/row-delete-button'
import { useParentBindingForm } from '../use-parent-binding-form'

interface BindingRecord {
  id: string
  parentId: string
  studentId: string
  relationship: string
  status: string
  confirmedAt: string | null
  createdAt: string
}

interface BindingListResponse {
  list: BindingRecord[]
}

const RELATIONSHIP_OPTIONS: { value: string; labelKey: string }[] = [
  { value: 'father', labelKey: 'relationshipFather' },
  { value: 'mother', labelKey: 'relationshipMother' },
  { value: 'guardian', labelKey: 'relationshipGuardian' },
  { value: 'other', labelKey: 'relationshipOther' },
]

const STATUS_KEYS: Record<string, string> = {
  pending: 'bindingStatusPending',
  confirmed: 'bindingStatusConfirmed',
  rejected: 'bindingStatusRejected',
}

const STATUS_VARIANTS: Record<string, string> = {
  // 2026-11-28:补 dark: 变体(parent/page.tsx 同款映射同批对齐)
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  confirmed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

export default function ParentBindPage() {
  const t = useTranslations('parentPortal')
  const tParent = useTranslations('eduParent')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()

  const [showDeleteId, setShowDeleteId] = React.useState<string | null>(null)

  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parent', 'bindings'],
    queryFn: async () => {
      const r = await eduParentBindingRecords<BindingListResponse>()
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  const bindings = data?.list ?? []

  const { studentId, setStudentId, relationship, setRelationship, createMutation, handleCreate } =
    useParentBindingForm()

  const confirmMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingConfirm(id)
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
      queryClient.invalidateQueries({ queryKey: ['parent', 'children'] })
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingReject(id)
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingDelete(id)
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
      queryClient.invalidateQueries({ queryKey: ['parent', 'children'] })
      setShowDeleteId(null)
    },
  })

  const actionError = (confirmMutation.error ??
    rejectMutation.error ??
    deleteMutation.error) as Error | null
  const actionPending =
    confirmMutation.isPending || rejectMutation.isPending || deleteMutation.isPending

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <header className="space-y-1">
          <h1 className="page-title">{t('bind.title')}</h1>
          <p className="text-label text-muted-foreground">{t('bind.subtitle')}</p>
        </header>
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tParent('checkingAuth')}
        </div>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <header className="space-y-1">
          <h1 className="page-title">{t('bind.title')}</h1>
          <p className="text-label text-muted-foreground">{t('bind.subtitle')}</p>
        </header>
        <AuthGatePrompt message={tParent('needLogin')} />
      </PageShell>
    )
  }

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="page-title">{t('bind.title')}</h1>
        <p className="text-label text-muted-foreground">{t('bind.subtitle')}</p>
      </header>

      {/* 创建绑定 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <UserPlus className="h-4 w-4 text-primary" />
            {t('bind.createTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <p className="text-body font-medium">{t('bind.studentIdLabel')}</p>
              <Input
                value={studentId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setStudentId(e.target.value)}
                placeholder={t('bind.studentIdPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <p className="text-body font-medium">{t('bind.relationshipLabel')}</p>
              <NativeSelect
                value={relationship}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setRelationship(e.target.value)
                }
                className="flex h-10 w-full rounded-md border border-line-container bg-background px-3 py-2 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              >
                {RELATIONSHIP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {tParent(opt.labelKey)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={createMutation.isPending || !studentId.trim()}>
              {createMutation.isPending ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : (
                <LinkIcon className="mr-2 h-4 w-4" />
              )}
              {t('bind.submit')}
            </Button>
            {createMutation.isError && (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.parent.bind.error' }}
                variant="danger"
                description={toFriendlyOr(createMutation.error, t('bindApplySubmitFailed'))}
              />
            )}
            {createMutation.isSuccess && (
              <Alert variant="success" description={t('bind.success')} />
            )}
          </form>
        </CardContent>
      </Card>

      {/* 绑定列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <LinkIcon className="h-4 w-4 text-primary" />
            {t('bind.listTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {actionError && (
            <ErrorState
              dense
              message={tParent('actionFailed')}
              hint={toUserFriendlyMessage(actionError)}
            />
          )}
          {error ? (
            <ErrorState
              message={tParent('bindingRecordsLoadFailed')}
              onRetry={() => refetch()}
              retryLabel={tc('retry')}
            />
          ) : isLoading ? (
            <div className="flex items-center justify-center py-4 text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
            </div>
          ) : bindings.length === 0 ? (
            <p className="py-4 text-center text-body text-muted-foreground">{t('bind.empty')}</p>
          ) : (
            <div className="space-y-3">
              {bindings.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg bg-card px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body font-medium">{b.studentId}</span>
                      <Badge className={STATUS_VARIANTS[b.status] ?? ''}>
                        {tParent(STATUS_KEYS[b.status] ?? b.status)}
                      </Badge>
                    </div>
                    <p className="text-label text-muted-foreground">
                      {t('bind.relationship')}:{' '}
                      {tParent(
                        RELATIONSHIP_OPTIONS.find((o) => o.value === b.relationship)?.labelKey ??
                          b.relationship,
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.status === 'pending' && (
                      <>
                        <Tooltip content={t('bind.confirm')}>
                          <span className="inline-flex">
                            <Button
                              variant="bare"
                              size="icon-sm"
                              type="button"
                              aria-label={t('bind.confirm')}
                              disabled={actionPending}
                              onClick={() => confirmMutation.mutate(b.id)}
                              className="text-emerald-600 transition-colors hover:bg-emerald-50 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          </span>
                        </Tooltip>
                        <Tooltip content={t('bind.reject')}>
                          <span className="inline-flex">
                            <Button
                              variant="bare"
                              size="icon-sm"
                              type="button"
                              aria-label={t('bind.reject')}
                              disabled={actionPending}
                              onClick={() => rejectMutation.mutate(b.id)}
                              className="text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </span>
                        </Tooltip>
                      </>
                    )}
                    <Tooltip content={tc('delete')}>
                      <span className="inline-flex">
                        <IconDeleteButton
                          size="sm"
                          as="tap"
                          aria-label={tc('delete')}
                          disabled={actionPending}
                          loading={deleteMutation.isPending && showDeleteId === b.id}
                          onClick={() => setShowDeleteId(b.id)}
                          className="text-muted-foreground transition-colors hover:bg-accent disabled:opacity-50"
                          iconClassName={'h-4 w-4'}
                        />
                      </span>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 删除确认对话框 */}
      <ConfirmDialog
        open={showDeleteId !== null}
        title={t('bind.deleteTitle')}
        content={t('bind.deleteConfirm')}
        variant="danger"
        confirmText={tc('confirm')}
        cancelText={tc('cancel')}
        loading={deleteMutation.isPending}
        onConfirm={() => showDeleteId && deleteMutation.mutate(showDeleteId)}
        onCancel={() => setShowDeleteId(null)}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
