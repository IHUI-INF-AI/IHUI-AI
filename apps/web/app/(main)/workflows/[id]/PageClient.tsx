// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Save, X } from 'lucide-react'

import {
  cancelWorkflowInstance,
  deleteWorkflow,
  getWorkflow,
  listWorkflowInstances,
  retryWorkflowInstance,
  triggerWorkflow,
  updateWorkflow,
} from '@ihui/api-client'
import { Button } from '@ihui/ui-react'
import { WorkflowDetailScreen } from '@ihui/rn-app'
import type { WorkflowInfoInput, WfTriggerType } from '@ihui/rn-app'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { WorkflowEditor } from '../editor/WorkflowEditor'
import type { WorkflowStep } from '../editor/types'

const INST_PAGE_SIZE = 10

interface Workflow {
  id: string
  name: string
  description?: string
  triggerType: WfTriggerType
  steps?: unknown[]
  isActive: boolean
  createdAt: string
}
interface Instance {
  id: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  startedAt?: string
  completedAt?: string
  error?: string
}

export default function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()
  const tw = useTranslations('workflows')
  const { allow } = useAuthGate()

  const [instPage, setInstPage] = React.useState(1)
  const [editStepsMode, setEditStepsMode] = React.useState(false)
  const [editorSteps, setEditorSteps] = React.useState<WorkflowStep[]>([])
  const [stepsError, setStepsError] = React.useState<string | null>(null)
  const [savingSteps, setSavingSteps] = React.useState(false)

  const wfQ = useQuery({
    queryKey: ['workflows', id],
    queryFn: async (): Promise<Workflow> => {
      const r = await getWorkflow(id)
      if (!r.success) throw new Error(r.error)
      return (r.data as { workflow: Workflow }).workflow
    },
    enabled: allow,
  })

  const instQ = useQuery({
    queryKey: ['workflows', id, 'instances', instPage],
    queryFn: async (): Promise<{ list: Instance[]; total: number }> => {
      const r = await listWorkflowInstances({
        workflowId: id,
        page: instPage,
        pageSize: INST_PAGE_SIZE,
      })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as { list: Instance[]; total: number }
    },
    enabled: allow,
  })

  const wf = wfQ.data
  const insts = instQ.data?.list ?? []
  const instTotal = instQ.data?.total ?? 0

  const refreshInst = () => {
    void instQ.refetch()
  }

  const handleTrigger = async (): Promise<string | null> => {
    const r = await triggerWorkflow(id)
    if (!r.success) return r.error
    refreshInst()
    return null
  }
  const handleToggle = async (next: boolean): Promise<string | null> => {
    const r = await updateWorkflow(id, { isActive: next })
    if (!r.success) return r.error
    await wfQ.refetch()
    return null
  }
  const handleDelete = async (): Promise<string | null> => {
    const r = await deleteWorkflow(id)
    if (!r.success) return r.error
    router.push('/workflows')
    return null
  }
  const handleSaveInfo = async (input: WorkflowInfoInput): Promise<string | null> => {
    const r = await updateWorkflow(id, {
      name: input.name,
      description: input.description,
      triggerType: input.triggerType,
    })
    if (!r.success) return r.error
    await wfQ.refetch()
    return null
  }
  const handleSaveSteps = async (steps: unknown[]): Promise<string | null> => {
    const r = await updateWorkflow(id, { steps })
    if (!r.success) return r.error
    await wfQ.refetch()
    return null
  }
  const handleCancelInstance = async (iId: string): Promise<string | null> => {
    const r = await cancelWorkflowInstance(iId)
    if (!r.success) return r.error
    refreshInst()
    return null
  }
  const handleRetryInstance = async (iId: string): Promise<string | null> => {
    const r = await retryWorkflowInstance(iId)
    if (!r.success) return r.error
    refreshInst()
    return null
  }

  const saveStepsNow = async () => {
    setSavingSteps(true)
    setStepsError(null)
    const err = await handleSaveSteps(editorSteps)
    setSavingSteps(false)
    if (err) setStepsError(err)
    else setEditStepsMode(false)
  }

  if (!allow) {
    return (
      <div className="space-y-4 px-4 py-4">
        <AuthGatePrompt message="请先登录后查看工作流" />
      </div>
    )
  }

  return (
    <WorkflowDetailScreen
      t={t}
      onBack={() => router.push('/workflows')}
      loading={wfQ.isLoading}
      error={wfQ.error ? String((wfQ.error as Error).message) : null}
      workflow={
        wf
          ? {
              id: wf.id,
              name: wf.name,
              description: wf.description,
              triggerType: wf.triggerType,
              steps: wf.steps,
              isActive: wf.isActive,
              createdAt: wf.createdAt,
            }
          : undefined
      }
      instances={insts}
      instTotal={instTotal}
      instPage={instPage}
      instPageSize={INST_PAGE_SIZE}
      onRefresh={() => {
        void wfQ.refetch()
        refreshInst()
      }}
      onPage={setInstPage}
      onOpenInstance={(iId) => router.push(`/workflows/instances/${iId}`)}
      onTrigger={handleTrigger}
      onToggleActive={handleToggle}
      onDelete={handleDelete}
      onSaveInfo={handleSaveInfo}
      onSaveSteps={handleSaveSteps}
      onCancelInstance={handleCancelInstance}
      onRetryInstance={handleRetryInstance}
      renderDefinition={() => (
        <div className="min-w-0 space-y-3 overflow-hidden">
          {editStepsMode ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-label font-semibold uppercase text-muted-foreground">
                  {tw('detail.editSteps')}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditStepsMode(false)}
                    disabled={savingSteps}
                  >
                    <X className="h-3.5 w-3.5" />
                    {tw('editor.cancel')}
                  </Button>
                  <Button size="sm" onClick={() => void saveStepsNow()} disabled={savingSteps}>
                    <Save className="h-3.5 w-3.5" />
                    {tw('editor.save')}
                  </Button>
                </div>
              </div>
              {stepsError ? (
                <div className="rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
                  {stepsError}
                </div>
              ) : null}
              <WorkflowEditor steps={editorSteps} onChange={setEditorSteps} />
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-label font-semibold uppercase text-muted-foreground">
                  {tw('detail.definition')}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditorSteps(Array.isArray(wf?.steps) ? (wf.steps as WorkflowStep[]) : [])
                    setStepsError(null)
                    setEditStepsMode(true)
                  }}
                >
                  {tw('editor.edit')}
                </Button>
              </div>
              <WorkflowEditor
                steps={Array.isArray(wf?.steps) ? (wf.steps as WorkflowStep[]) : []}
                onChange={() => {}}
              />
            </>
          )}
        </div>
      )}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
