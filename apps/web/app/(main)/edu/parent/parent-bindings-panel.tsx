// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​‌​​‌‍‍‌​‌​‌​‌‌‍‍‌​‌​‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​‌​‌​​‌​​​‌​‌‍‍‌​‌‌‌​‌‌​‌‌‌‍‍‌​‌‌‌​‌​​‌‌‌​‌​‍‍‌‌​‌‌​‌​​‌​​​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​‌​​​​‌‍‍​‌‌‌​​​​‌​‌‌​‌​‍⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link2, Loader2, UserPlus, CheckCircle2, XCircle } from 'lucide-react'

import {
  eduParentBindingDelete,
  eduParentBindingList,
  eduParentBindingUpdate,
} from '@ihui/api-client'
import { Button, Card, CardContent, CardHeader, CardTitle, NativeSelect, TapTarget } from '@ihui/ui-react'
import { Alert, ConfirmDialog, Tooltip } from '@/components/feedback'
import { Input } from '@/components/form'
import { Badge } from '@/components/data'
import { AiAlert } from '@/components/ai/ai-assist'
import { IconDeleteButton } from '@/components/common/row-delete-button'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { unwrapApiResult } from '@/lib/api-result'
import { useParentBindingForm } from './use-parent-binding-form'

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

export interface ParentBindingsPanelLabels {
  createTitle: string
  studentIdLabel: string
  studentIdPlaceholder: string
  relationshipLabel: string
  submit: string
  submitFailed: string
  submitted: string
  listTitle: string
  loadFailed: string
  retryLabel: string
  empty: string
  relationshipPrefix: string
  actionFailed: string
  actionConfirm: string
  actionReject: string
  actionDelete: string
  deleteTitle: string
  deleteConfirm: string
  confirmText: string
  cancelText: string
  relationshipOptions: { value: string; label: string }[]
  statusLabels: Record<string, string>
  statusStyles: Record<string, string>
}

/**
 * 家长绑定管理面板（/edu/parent/bind 与家长门户「绑定」页签共用）。
 * 统一走 /parent/binding 列表 + 状态更新 + 解除绑定，杜绝两套表单/两套状态机继续漂移。
 */
export function ParentBindingsPanel({
  labels,
  aiErrorCode,
}: {
  labels: ParentBindingsPanelLabels
  aiErrorCode: string
}) {
  const queryClient = useQueryClient()
  const { allow } = useAuthGate()
  const [showDeleteId, setShowDeleteId] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parent', 'bindings'],
    queryFn: async () => {
      const r = await eduParentBindingList<BindingListResponse>()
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
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <UserPlus className="h-4 w-4 text-primary" />
            {labels.createTitle}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <p className="text-body font-medium">{labels.studentIdLabel}</p>
              <Input
                value={studentId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setStudentId(e.target.value)}
                placeholder={labels.studentIdPlaceholder}
              />
            </div>
            <div className="space-y-2">
              <p className="text-body font-medium">{labels.relationshipLabel}</p>
              <NativeSelect
                value={relationship}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setRelationship(e.target.value)
                }
                className="flex h-10 w-full rounded-md border border-line-container bg-background px-3 py-2 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              >
                {labels.relationshipOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={createMutation.isPending || !studentId.trim()}>
              {createMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="mr-2 h-4 w-4" />
              )}
              {labels.submit}
            </Button>
            {createMutation.isError && (
              <AiAlert
                ctx={{ channel: 'list', errorCode: aiErrorCode }}
                variant="danger"
                description={toUserFriendlyMessage(createMutation.error) || labels.submitFailed}
              />
            )}
            {createMutation.isSuccess && (
              <Alert variant="success" description={labels.submitted} />
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <Link2 className="h-4 w-4 text-primary" />
            {labels.listTitle}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {actionError && (
            <ErrorState dense message={labels.actionFailed} hint={toUserFriendlyMessage(actionError)} />
          )}
          {error ? (
            <ErrorState
              message={labels.loadFailed}
              onRetry={() => refetch()}
              retryLabel={labels.retryLabel}
            />
          ) : isLoading ? (
            <div className="flex items-center justify-center py-4 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : bindings.length === 0 ? (
            <p className="py-4 text-center text-body text-muted-foreground">{labels.empty}</p>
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
                      <Badge className={labels.statusStyles[b.status] ?? ''}>
                        {labels.statusLabels[b.status] ?? b.status}
                      </Badge>
                    </div>
                    <p className="text-label text-muted-foreground">
                      {labels.relationshipPrefix}{' '}
                      {labels.relationshipOptions.find((o) => o.value === b.relationship)?.label ??
                        b.relationship}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.status === 'pending' && (
                      <>
                        <Tooltip content={labels.actionConfirm}>
                          <TapTarget
                            type="button"
                            aria-label={labels.actionConfirm}
                            disabled={actionPending}
                            onClick={() => confirmMutation.mutate(b.id)}
                            className="rounded-md p-2 text-emerald-600 transition-colors hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </TapTarget>
                        </Tooltip>
                        <Tooltip content={labels.actionReject}>
                          <TapTarget
                            type="button"
                            aria-label={labels.actionReject}
                            disabled={actionPending}
                            onClick={() => rejectMutation.mutate(b.id)}
                            className="rounded-md p-2 text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                          >
                            <XCircle className="h-4 w-4" />
                          </TapTarget>
                        </Tooltip>
                      </>
                    )}
                    <Tooltip content={labels.actionDelete}>
                      <IconDeleteButton
                        as="tap"
                        aria-label={labels.actionDelete}
                        disabled={actionPending}
                        loading={deleteMutation.isPending && showDeleteId === b.id}
                        onClick={() => setShowDeleteId(b.id)}
                        className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent disabled:opacity-50"
                        iconClassName={'h-4 w-4'}
                      />
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={showDeleteId !== null}
        title={labels.deleteTitle}
        content={labels.deleteConfirm}
        variant="danger"
        confirmText={labels.confirmText}
        cancelText={labels.cancelText}
        loading={deleteMutation.isPending}
        onConfirm={() => showDeleteId && deleteMutation.mutate(showDeleteId)}
        onCancel={() => setShowDeleteId(null)}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌‍​‌‌​‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​‌‌‌​‌​‍‌​​​​​‌‌​​‍⁠