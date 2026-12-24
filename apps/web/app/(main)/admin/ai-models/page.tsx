// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { useTranslations } from 'next-intl'
import { NativeSelect } from '@ihui/ui-react'

import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import { AiModelDialog } from './AiModelDialog'
import { AiModelsFilter } from './AiModelsFilter'
import type { PublicFilter, StatusFilter } from './AiModelsFilter'
import { AiModelsTable } from './AiModelsTable'
import { AiModelsTelemetry } from './AiModelsTelemetry'
import { AiModelHealth } from './AiModelHealth'
import { AiPaidPolicyCard } from './AiPaidPolicyCard'
import { AiModelDrawer } from './AiModelDrawer'
import { PAGE_SIZE, EMPTY_FORM, api, rowToForm, formToBody } from './helpers'
import type {
  ModelRow,
  ListData,
  FormState,
  TestResult,
  AiModelTelemetry,
  AiModelGovernance,
  TelemetryWindow,
} from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'

export default function AiModelsPage() {
  const t = useTranslations('adminAiModels')
  const qc = useQueryClient()
  const [search, setSearch] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [status, setStatus] = React.useState<StatusFilter>('all')
  const [publicFilter, setPublicFilter] = React.useState<PublicFilter>('all')
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(PAGE_SIZE)
  const [telemetryWindow, setTelemetryWindow] = React.useState<TelemetryWindow>('1h')
  const [inspectId, setInspectId] = React.useState<number | null>(null)
  const [open, setOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<number | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)
  // 连通测试失败后保留被测行:AI 修复计划要拿它重试,不能让用户重新去找那一行
  const [lastTested, setLastTested] = React.useState<{ id: number; name: string } | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const {
    data,
    isLoading,
    isError: listError,
    error: listErr,
    refetch: refetchList,
  } = useQuery({
    queryKey: [
      'admin',
      'ai-model-config',
      debounced,
      page,
      pageSize,
      provider,
      status,
      publicFilter,
    ],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      if (debounced) qs.set('search', debounced)
      if (provider) qs.set('provider', provider)
      if (status !== 'all') qs.set('enabled', String(status === 'enabled'))
      if (publicFilter !== 'all') qs.set('public', publicFilter)
      return api<ListData>(`/api/admin/ai-model-config?${qs.toString()}`)
    },
  })

  // 运行遥测独立取数:表格翻页/搜索不打断监测条,监测条 30s 自刷新也不重拉表格。
  const {
    data: telemetry,
    isLoading: telemetryLoading,
    isFetching: telemetryFetching,
    isError: telemetryError,
    refetch: refetchTelemetry,
  } = useQuery({
    queryKey: ['admin', 'ai-model-config', 'telemetry', telemetryWindow],
    queryFn: () =>
      api<AiModelTelemetry>(`/api/admin/ai-model-config/telemetry?window=${telemetryWindow}`),
    refetchInterval: 30_000,
    staleTime: 15_000,
  })

  // 配置治理体检:重复配置/别名冲突/公开停用/零价/缺运营号,60s 刷新。
  const { data: governance, refetch: refetchGovernance } = useQuery({
    queryKey: ['admin', 'ai-model-config', 'health'],
    queryFn: () => api<AiModelGovernance>('/api/admin/ai-model-config/health'),
    refetchInterval: 60_000,
    staleTime: 30_000,
  })

  const saveMut = useMutation({
    mutationFn: () =>
      editingId
        ? api(`/api/admin/ai-model-config/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(formToBody(form)),
          })
        : api('/api/admin/ai-model-config', {
            method: 'POST',
            body: JSON.stringify(formToBody(form)),
          }),
    onSuccess: () => {
      toast.success(editingId ? t('page.updateSuccess') : t('page.createSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'ai-model-config'] })
      closeDialog()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: (item: ModelRow) =>
      api(`/api/admin/ai-model-config/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled: !item.enabled }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ai-model-config'] }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const testMut = useMutation({
    mutationFn: (id: number) =>
      api<TestResult>(`/api/admin/ai-model-config/${id}/test`, { method: 'POST' }),
    onSuccess: (res) => {
      toast.success(t('page.connectSuccess', { ms: res.responseMs ?? 0 }))
      qc.invalidateQueries({ queryKey: ['admin', 'ai-model-config'] })
    },
    onError: (e: Error) => toast.error(t('page.testFailed', { message: toUserFriendlyMessage(e) })),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => api(`/api/admin/ai-model-config/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('page.deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'ai-model-config'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function handleTest(id: number) {
    const row = list.find((item) => item.id === id)
    setLastTested({ id, name: row?.name ?? `#${id}` })
    testMut.mutate(id)
  }

  function openCreate() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }
  function openEdit(item: ModelRow) {
    setEditingId(item.id)
    setForm(rowToForm(item))
    setOpen(true)
  }
  function closeDialog() {
    if (saveMut.isPending) return
    setOpen(false)
    setEditingId(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.providerCode.trim() || !form.baseUrl.trim()) {
      toast.error(t('page.requiredFields'))
      return
    }
    saveMut.mutate()
  }
  function handleDelete(item: ModelRow) {
    void confirmDialog({
      title: t('page.confirmDelete', { name: item.name }),
    }).then((ok) => {
      if (ok) deleteMut.mutate(item.id)
    })
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <AdminPageContainer>
      <AiPaidPolicyCard />

      <AiModelsFilter
        search={search}
        onSearchChange={setSearch}
        provider={provider}
        providers={[
          ...new Set(Object.values(governance?.byConfig ?? {}).map((item) => item.providerCode)),
        ].sort()}
        onProviderChange={(value) => {
          setProvider(value)
          setPage(1)
        }}
        status={status}
        onStatusChange={(value) => {
          setStatus(value)
          setPage(1)
        }}
        publicFilter={publicFilter}
        onPublicChange={(value) => {
          setPublicFilter(value)
          setPage(1)
        }}
        onCreate={openCreate}
      />

      <AiModelsTelemetry
        data={telemetry}
        isLoading={telemetryLoading}
        isFetching={telemetryFetching}
        isError={telemetryError}
        window={telemetryWindow}
        onWindowChange={setTelemetryWindow}
        onRefresh={() => void refetchTelemetry()}
      />

      {governance && <AiModelHealth governance={governance} />}

      {listError && (
        <AiDiagnosisCard
          ctx={{
            channel: 'list',
            errorCode: 'admin.ai_models.load_failed',
            errorText: toUserFriendlyMessage(listErr),
          }}
          plan={{
            id: 'ai-models-reload',
            title: t('page.loadFailedTitle'),
            steps: [
              {
                id: 'reload-models',
                label: t('page.reloadModels'),
                kind: 'read',
                run: () => refetchList().then(() => undefined),
              },
              {
                id: 'reload-governance',
                label: t('page.reloadGovernance'),
                kind: 'read',
                run: () => refetchGovernance().then(() => undefined),
              },
            ],
          }}
        />
      )}

      {testMut.isError && lastTested && (
        <AiDiagnosisCard
          ctx={{
            channel: 'generic',
            errorCode: 'admin.ai_models.test_failed',
            errorText: toUserFriendlyMessage(testMut.error),
          }}
          plan={{
            id: 'ai-model-retest',
            title: t('page.retestTitle', { name: lastTested.name }),
            steps: [
              {
                id: 'reload-before-retest',
                label: t('page.reloadModels'),
                kind: 'read',
                run: () => refetchList().then(() => undefined),
              },
              {
                id: 'retest',
                label: t('page.retest', { name: lastTested.name }),
                kind: 'write',
                run: () => testMut.mutateAsync(lastTested.id).then(() => undefined),
              },
              {
                id: 'reload-after-retest',
                label: t('page.refreshTestResult'),
                kind: 'read',
                run: () => refetchList().then(() => undefined),
              },
            ],
          }}
        />
      )}

      <AiModelsTable
        list={list}
        isLoading={isLoading}
        telemetry={telemetry?.byConfig}
        telemetryReady={Boolean(telemetry) && !telemetryError}
        realtimeMinutes={telemetry?.realtimeMinutes}
        window={telemetryWindow}
        governance={governance}
        togglePending={toggleMut.isPending}
        testPending={testMut.isPending}
        onToggle={toggleMut.mutate}
        onTest={handleTest}
        onEdit={openEdit}
        onDelete={handleDelete}
        onInspect={setInspectId}
      />

      <ListPager
        summary={t('page.totalCount', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={`${page} / ${totalPages}`}
        extraLeft={
          <NativeSelect
            className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value))
              setPage(1)
            }}
            aria-label={t('page.perPageLabel')}
          >
            <option value={10}>{t('page.perPage', { count: 10 })}</option>
            <option value={20}>{t('page.perPage', { count: 20 })}</option>
            <option value={50}>{t('page.perPage', { count: 50 })}</option>
            <option value={100}>{t('page.perPage', { count: 100 })}</option>
          </NativeSelect>
        }
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      {inspectId !== null && (
        <AiModelDrawer
          configId={inspectId}
          row={list.find((item) => item.id === inspectId)}
          governance={governance}
          onClose={() => setInspectId(null)}
        />
      )}

      <AiModelDialog
        open={open}
        editingId={editingId}
        form={form}
        setForm={setForm}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠