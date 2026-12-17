// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  FlaskConical,
  Database,
  Play,
  BarChart3,
  Plus,
  Trash2,
  Eye,
  Loader2,
} from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { timeFmt, durationFmt, scoreCls, type Dataset, type DatasetItem, type EvalRun } from './eval-shared'
import { CreateDatasetDialog } from './CreateDatasetDialog'
import { CreateRunDialog } from './CreateRunDialog'
import { RunDetailDialog } from './RunDetailDialog'

/* ---------- api helpers ---------- */

async function fetchDatasets(): Promise<Dataset[]> {
  const res = await fetchApi<Dataset[]>('/api/v1/ai/eval/datasets')
  if (!res.success) throw new Error(res.error)
  return res.data
}

async function fetchRuns(): Promise<EvalRun[]> {
  const res = await fetchApi<EvalRun[]>('/api/v1/ai/eval/runs')
  if (!res.success) throw new Error(res.error)
  return res.data
}

/* ---------- page ---------- */

export default function EvalPage() {
  const t = useTranslations('models')
  const qc = useQueryClient()

  const [tab, setTab] = React.useState('datasets')

  /* datasets */
  const [createOpen, setCreateOpen] = React.useState(false)
  const [viewDataset, setViewDataset] = React.useState<Dataset | null>(null)
  const [deleteName, setDeleteName] = React.useState<string | null>(null)

  /* runs */
  const [createRunOpen, setCreateRunOpen] = React.useState(false)
  const [viewRun, setViewRun] = React.useState<EvalRun | null>(null)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  /* ---------- queries ---------- */

  const datasetsQ = useQuery({
    queryKey: ['eval', 'datasets'],
    queryFn: fetchDatasets,
    enabled: allow,
  })

  const runsQ = useQuery({
    queryKey: ['eval', 'runs'],
    queryFn: fetchRuns,
    enabled: allow,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['eval', 'datasets'] })
    qc.invalidateQueries({ queryKey: ['eval', 'runs'] })
  }

  /* ---------- mutations ---------- */

  const deleteMut = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetchApi<{ deleted: boolean }>(
        `/api/v1/ai/eval/datasets/${encodeURIComponent(name)}`,
        { method: 'DELETE' },
      )
      if (!res.success) throw new Error(res.error || t('eval.datasets.messages.deleteFailed'))
      return res.data
    },
    onSuccess: () => {
      toast.success(t('eval.datasets.messages.deleteSuccess'))
      setDeleteName(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const datasets = datasetsQ.data ?? []
  const runs = runsQ.data ?? []

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="page-title">{t('eval.title')}</h1>
        <p className="text-label text-muted-foreground">{t('eval.subtitle')}</p>
      </header>

      {/* 2026-09-30 登录态门:未登录时用登录引导替换个性化数据区 */}
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看评测数据" />
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="datasets" className="gap-1.5">
              <Database className="h-4 w-4" />
              {t('eval.tabs.datasets')}
            </TabsTrigger>
            <TabsTrigger value="runs" className="gap-1.5">
              <FlaskConical className="h-4 w-4" />
              {t('eval.tabs.runs')}
            </TabsTrigger>
          </TabsList>

          {/* ========== DATASETS TAB ========== */}
          <TabsContent value="datasets" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{t('eval.datasets.title')}</h2>
              <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                {t('eval.datasets.create')}
              </Button>
            </div>

            <Card>
              <CardContent className="px-0">
                {datasetsQ.isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('eval.datasets.loading')}
                  </div>
                ) : datasetsQ.isError ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <p className="text-body text-destructive">
                      {datasetsQ.error instanceof Error
                        ? datasetsQ.error.message
                        : t('eval.datasets.messages.createFailed')}
                    </p>
                    <Button variant="outline" size="sm" onClick={() => datasetsQ.refetch()}>
                      {t('retry')}
                    </Button>
                  </div>
                ) : datasets.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <Database className="h-8 w-8 text-muted-foreground/40" />
                    <p className="text-body text-muted-foreground">{t('eval.datasets.empty')}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => setCreateOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('eval.datasets.create')}
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-body">
                      <thead>
                        <tr className="text-left text-label text-muted-foreground">
                          <th className="px-4 py-2 font-medium">{t('eval.datasets.table.name')}</th>
                          <th className="px-4 py-2 font-medium">
                            {t('eval.datasets.table.description')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('eval.datasets.table.items')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('eval.datasets.table.createdAt')}
                          </th>
                          <th className="px-4 py-2 text-right font-medium">
                            {t('eval.datasets.table.actions')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {datasets.map((ds: Dataset) => (
                          <tr key={ds.name} className="text-label hover:bg-muted/30">
                            <td className="px-4 py-2.5 font-medium">{ds.name}</td>
                            <td className="px-4 py-2.5 text-muted-foreground">
                              {ds.description || '—'}
                            </td>
                            <td className="px-4 py-2.5 tabular-nums">
                              {ds.item_count ?? ds.items.length}
                            </td>
                            <td className="px-4 py-2.5 text-muted-foreground">
                              {ds.created_at ? timeFmt(ds.created_at) : '—'}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => setViewDataset(ds)}
                                  aria-label={t('eval.datasets.view')}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => setDeleteName(ds.name)}
                                  aria-label={t('eval.datasets.delete')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ========== RUNS TAB ========== */}
          <TabsContent value="runs" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{t('eval.runs.title')}</h2>
              <Button size="sm" className="gap-1.5" onClick={() => setCreateRunOpen(true)}>
                <Play className="h-3.5 w-3.5" />
                {t('eval.runs.create')}
              </Button>
            </div>

            <Card>
              <CardContent className="px-0">
                {runsQ.isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('eval.runs.loading')}
                  </div>
                ) : runsQ.isError ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <p className="text-body text-destructive">
                      {runsQ.error instanceof Error
                        ? runsQ.error.message
                        : t('eval.runs.messages.loadFailed')}
                    </p>
                    <Button variant="outline" size="sm" onClick={() => runsQ.refetch()}>
                      {t('retry')}
                    </Button>
                  </div>
                ) : runs.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <FlaskConical className="h-8 w-8 text-muted-foreground/40" />
                    <p className="text-body text-muted-foreground">{t('eval.runs.empty')}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => setCreateRunOpen(true)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {t('eval.runs.create')}
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-body">
                      <thead>
                        <tr className="text-left text-label text-muted-foreground">
                          <th className="px-4 py-2 font-medium">{t('eval.runs.table.id')}</th>
                          <th className="px-4 py-2 font-medium">{t('eval.runs.table.dataset')}</th>
                          <th className="px-4 py-2 font-medium">{t('eval.runs.table.model')}</th>
                          <th className="px-4 py-2 font-medium">{t('eval.runs.table.prompt')}</th>
                          <th className="px-4 py-2 font-medium">{t('eval.runs.table.avgScore')}</th>
                          <th className="px-4 py-2 font-medium">{t('eval.runs.table.duration')}</th>
                          <th className="px-4 py-2 font-medium">
                            {t('eval.runs.table.createdAt')}
                          </th>
                          <th className="px-4 py-2 text-right font-medium">
                            {t('eval.runs.table.actions')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {runs.map((run: EvalRun) => (
                          <tr key={run.id} className="text-label hover:bg-muted/30">
                            <td className="px-4 py-2.5 font-mono text-muted-foreground">
                              {run.id.slice(0, 8)}
                            </td>
                            <td className="px-4 py-2.5 font-medium">{run.dataset_name}</td>
                            <td className="px-4 py-2.5">{run.model}</td>
                            <td className="px-4 py-2.5 text-muted-foreground">{run.prompt_name}</td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 text-size-badge font-medium ${scoreCls(run.avg_score)}`}
                              >
                                {(run.avg_score * 100).toFixed(0)}%
                              </span>
                            </td>
                            <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                              {durationFmt(run.total_duration_ms)}
                            </td>
                            <td className="px-4 py-2.5 text-muted-foreground">
                              {timeFmt(run.created_at)}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => setViewRun(run)}
                                  aria-label={t('eval.runs.view')}
                                >
                                  <BarChart3 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* ========== CREATE DATASET DIALOG ========== */}
      <CreateDatasetDialog open={createOpen} onOpenChange={setCreateOpen} onSuccess={invalidate} />

      {/* ========== VIEW DATASET DIALOG ========== */}
      <Dialog open={viewDataset !== null} onOpenChange={(v) => !v && setViewDataset(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              {t('eval.datasets.detail.title')}
            </DialogTitle>
          </DialogHeader>
          {viewDataset && (
            <div className="space-y-3">
              <div>
                <p className="text-body font-medium">{viewDataset.name}</p>
                {viewDataset.description && (
                  <p className="mt-0.5 text-label text-muted-foreground">
                    {viewDataset.description}
                  </p>
                )}
              </div>
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {viewDataset.items.map((item: DatasetItem, i: number) => (
                  <div key={i} className="rounded-lg border border-stroke-subtle p-3 text-label">
                    <p className="mb-1 font-medium text-muted-foreground">
                      {t('eval.datasets.detail.item', { index: i + 1 })}
                    </p>
                    <p className="mb-1">
                      <span className="text-muted-foreground">
                        {t('eval.datasets.detail.input')}:
                      </span>{' '}
                      {item.input}
                    </p>
                    {item.expected_output && (
                      <p>
                        <span className="text-muted-foreground">
                          {t('eval.datasets.detail.expectedOutput')}:
                        </span>{' '}
                        {item.expected_output}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setViewDataset(null)}>
              {t('eval.datasets.detail.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== DELETE CONFIRM DIALOG ========== */}
      <Dialog open={deleteName !== null} onOpenChange={(v) => !v && setDeleteName(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('eval.datasets.delete')}</DialogTitle>
            <DialogDescription>
              {deleteName ? t('eval.datasets.messages.deleteConfirm', { name: deleteName }) : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteName(null)}
              disabled={deleteMut.isPending}
            >
              {t('eval.datasets.form.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleteMut.isPending}
              onClick={() => deleteName && deleteMut.mutate(deleteName)}
            >
              {deleteMut.isPending ? t('eval.datasets.loading') : t('eval.datasets.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== CREATE RUN DIALOG ========== */}
      <CreateRunDialog
        open={createRunOpen}
        onOpenChange={setCreateRunOpen}
        onSuccess={invalidate}
        datasets={datasets.map((d: Dataset) => d.name)}
      />

      {/* ========== VIEW RUN DETAIL DIALOG ========== */}
      <RunDetailDialog run={viewRun} onClose={() => setViewRun(null)} />
    </PageShell>
  )
}
