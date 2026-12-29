// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { UserPlus, Link2, CheckCircle2, XCircle } from 'lucide-react'
import {
  eduParentBindingDelete,
  eduParentBindingList,
  eduParentBindingUpdate,
} from '@ihui/api-client'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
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
import { Input } from '@/components/form'
import { Badge } from '@/components/data'
import { AiAlert } from '@/components/ai/ai-assist'
import { ErrorState } from '@/components/common/ErrorState'
import { IconDeleteButton } from '@/components/common/row-delete-button'
import { unwrapApiResult } from '@/lib/api-result'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ParentErrorState } from './parent-view-state'
import {
  type BindingRecord,
  RELATIONSHIP_OPTIONS,
  RELATIONSHIP_LABEL_KEYS,
  BINDING_STATUS_KEYS,
  BINDING_STATUS_STYLES,
  codeLabel,
} from './parent-shared'
import { useParentBindingForm } from './use-parent-binding-form'

export function BindingsManagement() {
  const t = useTranslations('eduParent')
  const queryClient = useQueryClient()
  const { allow } = useAuthGate()

  const [showDeleteId, setShowDeleteId] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parent', 'bindings'],
    queryFn: async () => {
      const r = await eduParentBindingList<{ list: BindingRecord[] }>()
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  const bindings = data?.list ?? []

  const { studentId, setStudentId, relationship, setRelationship, createMutation, handleCreate } =
    useParentBindingForm()

  const confirmMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingUpdate(id, { status: 'confirmed' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'bindings'] })
      queryClient.invalidateQueries({ queryKey: ['parent', 'children'] })
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduParentBindingUpdate(id, { status: 'rejected' })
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

  return (
    <>
      {/* 创建绑定 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <UserPlus className="h-4 w-4 text-primary" />
            {t('addBinding')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <p className="text-body font-medium">{t('studentIdLabel')}</p>
              <Input
                value={studentId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setStudentId(e.target.value)}
                placeholder={t('studentIdPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <p className="text-body font-medium">{t('relationshipField')}</p>
              <NativeSelect
                value={relationship}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setRelationship(e.target.value)
                }
                className="flex h-10 w-full rounded-md border border-line-container bg-background px-3 py-2 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              >
                {RELATIONSHIP_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {codeLabel(t, RELATIONSHIP_LABEL_KEYS, value)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={createMutation.isPending || !studentId.trim()}>
              {createMutation.isPending ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : (
                <Link2 className="mr-2 h-4 w-4" />
              )}
              {t('submitBinding')}
            </Button>
            {createMutation.isError && (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
                variant="danger"
                description={toFriendlyOr(createMutation.error, t('submitFailed'))}
              />
            )}
            {createMutation.isSuccess && (
              <Alert variant="success" description={t('bindingSubmitted')} />
            )}
          </form>
        </CardContent>
      </Card>

      {/* 绑定列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <Link2 className="h-4 w-4 text-primary" />
            {t('bindingRecords')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {actionError && (
            <ErrorState
              dense
              message={t('actionFailed')}
              hint={toUserFriendlyMessage(actionError)}
            />
          )}
          {error ? (
            <ParentErrorState message={t('bindingRecordsLoadFailed')} onRetry={() => refetch()} />
          ) : isLoading ? (
            <div className="flex items-center justify-center py-4 text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
            </div>
          ) : bindings.length === 0 ? (
            <p className="py-4 text-center text-body text-muted-foreground">
              {t('emptyNoBindings')}
            </p>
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
                      <Badge className={BINDING_STATUS_STYLES[b.status] ?? ''}>
                        {codeLabel(t, BINDING_STATUS_KEYS, b.status)}
                      </Badge>
                    </div>
                    <p className="text-label text-muted-foreground">
                      {t('relationshipPrefix')}{' '}
                      {codeLabel(t, RELATIONSHIP_LABEL_KEYS, b.relationship)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.status === 'pending' && (
                      <>
                        <Tooltip content={t('actionConfirm')}>
                          <span className="inline-flex">
                            <Button
                              variant="bare"
                              size="icon-sm"
                              type="button"
                              aria-label={t('actionConfirm')}
                              disabled={actionPending}
                              onClick={() => confirmMutation.mutate(b.id)}
                              className="text-emerald-600 transition-colors hover:bg-emerald-50 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          </span>
                        </Tooltip>
                        <Tooltip content={t('actionReject')}>
                          <span className="inline-flex">
                            <Button
                              variant="bare"
                              size="icon-sm"
                              type="button"
                              aria-label={t('actionReject')}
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
                    <Tooltip content={t('actionDelete')}>
                      <span className="inline-flex">
                        <IconDeleteButton
                          size="sm"
                          as="tap"
                          aria-label={t('actionDelete')}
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
        title={t('confirmDelete')}
        content={t('confirmDeleteContent')}
        variant="danger"
        confirmText={t('confirmDelete')}
        cancelText={t('cancel')}
        loading={deleteMutation.isPending}
        onConfirm={() => showDeleteId && deleteMutation.mutate(showDeleteId)}
        onCancel={() => setShowDeleteId(null)}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
