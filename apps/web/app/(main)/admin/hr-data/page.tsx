// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Upload, Calculator, Wallet, FileSpreadsheet, ClipboardCheck } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Tabs, TabsList, TabsTrigger } from '@ihui/ui-react'
import { FeaturePageShell } from '@/components/layout'

import { IMPORT_RESOURCE, IMPORT_PERM, currentMonth } from './helpers'
import type { ImportBatch, UploadResult } from './types'
import { api } from './types'
import { BatchDetail, SettleTab, PayrollTab } from './parts'
import { TodosTab } from './todos-tab'
import { inputCls } from './parts'
import { AdminTable } from '@/components/common'

/**
 * 人事数据中心(HR-5 第 6 期)。
 *
 * 三块一体:导入外部考勤 → 结算(日结/月结) → 算薪。
 * 拆成独立页面会让 HR 在三个 tab 之间来回跳,数据流本来就是一条链,
 * 所以放在同一页按顺序推进,每块做完才解锁下一块。
 */

type TabKey = 'import' | 'settle' | 'payroll' | 'todo'

const KIND_LABEL_KEY: Record<string, string> = {
  attendance: 'kindAttendance',
  leave: 'kindLeave',
  overtime: 'kindOvertime',
  outgoing: 'kindOutgoing',
}

/** 批次状态 → i18n 字面量键(禁模板拼接 `t(\`batch_${status}\`)`,静态门抓不到可达性) */
const BATCH_STATUS_KEY: Record<string, string> = {
  parsing: 'batchParsing',
  pending_review: 'batchPendingReview',
  verified: 'batchVerified',
  rejected: 'batchRejected',
}

/** 批次状态徽章 */
function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  const cls =
    tone === 'ok'
      ? 'bg-success/10 text-success'
      : tone === 'danger'
        ? 'bg-destructive/10 text-destructive'
        : tone === 'warn'
          ? 'bg-warning/10 text-warning'
          : 'bg-muted text-muted-foreground'
  return (
    <span className={`inline-flex rounded-md px-1.5 py-0.5 text-label font-medium ${cls}`}>
      {children}
    </span>
  )
}

export default function HrDataPage() {
  const t = useTranslations('hrData')
  const [tab, setTab] = React.useState<TabKey>('import')
  const [periodMonth, setPeriodMonth] = React.useState(currentMonth())

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'import', label: t('tabImport'), icon: <Upload className="h-4 w-4" /> },
    { key: 'settle', label: t('tabSettle'), icon: <Calculator className="h-4 w-4" /> },
    { key: 'payroll', label: t('tabPayroll'), icon: <Wallet className="h-4 w-4" /> },
    { key: 'todo', label: t('tabTodo'), icon: <ClipboardCheck className="h-4 w-4" /> },
  ]

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 h1 收编为页头卡,
    // 自动带上「人事部」返回 chip(取 hrHub.title,与域入口页大标题恒等)。
    // 4 个 tabs 内容区原样保留。
    <FeaturePageShell title={t('title')} icon={FileSpreadsheet} domain="hr">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-body">
          {t('periodMonth')}
          <input
            className={inputCls}
            type="month"
            value={periodMonth}
            onChange={(e) => setPeriodMonth(e.target.value)}
          />
        </label>
      </div>

      {/* 2026-12-13 收编:原 useState + 手写 <button> 的下划线 Tab → Tabs underline 档。
          受控 value 与 setTab 一一对应,内容区仍是 {tab === 'x' && <XTab/>},不动。
          border-b-0 压掉 underline 档自带的容器底边线(本页原本没有)。 */}
      {/* 2026-12-13 修类型:Tabs 的 onValueChange 是 (value: string) => void(Radix 固定),
          不能直接透传 Dispatch<SetStateAction<TabKey>>。回传值只来自本组 TabsTrigger
          (value 全取自 tabs 数组),断言回 TabKey 安全。 */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <TabsList variant="underline" className="flex-wrap border-b-0">
          {tabs.map((tb) => (
            <TabsTrigger
              key={tb.key}
              value={tb.key}
              className="gap-1 data-[state=active]:text-primary"
            >
              {tb.icon}
              {tb.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {tab === 'import' && <ImportTab t={t} periodMonth={periodMonth} />}
      {tab === 'settle' && <SettleTab t={t} periodMonth={periodMonth} />}
      {tab === 'payroll' && <PayrollTab t={t} periodMonth={periodMonth} />}
      {tab === 'todo' && <TodosTab t={t} />}
    </FeaturePageShell>
  )
}

// =============================================================================
// 导入
// =============================================================================

function ImportTab({
  t,
  periodMonth,
}: {
  t: ReturnType<typeof useTranslations>
  periodMonth: string
}) {
  const qc = useQueryClient()
  const [kind, setKind] = React.useState('attendance')
  const [activeBatchId, setActiveBatchId] = React.useState<string | null>(null)
  const fileRef = React.useRef<HTMLInputElement>(null)

  const batchesQuery = useQuery({
    queryKey: ['hr-data', 'batches', periodMonth],
    queryFn: () =>
      api<{ list?: ImportBatch[] } | ImportBatch[]>(
        `${IMPORT_RESOURCE}/batches?periodMonth=${periodMonth}`,
      ),
  })
  const batches: ImportBatch[] = Array.isArray(batchesQuery.data)
    ? batchesQuery.data
    : ((batchesQuery.data as { list?: ImportBatch[] })?.list ?? [])

  const uploadMut = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('periodMonth', periodMonth)
      fd.append('importKind', kind)
      fd.append('file', file)
      return api<UploadResult>(`${IMPORT_RESOURCE}/batches`, { method: 'POST', body: fd })
    },
    onSuccess: (data) => {
      toast.success(
        t('uploadDone', {
          total: data.totalRows,
          matched: data.matchedRows,
          conflict: data.conflictRows,
          notFound: data.notFoundRows,
        }),
      )
      setActiveBatchId(data.batchId)
      qc.invalidateQueries({ queryKey: ['hr-data', 'batches'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const confirmMut = useMutation({
    mutationFn: (batchId: string) =>
      api(`${IMPORT_RESOURCE}/batches/${batchId}/confirm`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('confirmDone'))
      qc.invalidateQueries({ queryKey: ['hr-data', 'batches'] })
      qc.invalidateQueries({ queryKey: ['hr-data', 'batch', activeBatchId] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-body">
          {t('importKind')}
          <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.keys(KIND_LABEL_KEY).map((k) => (
              <option key={k} value={k}>
                {t(KIND_LABEL_KEY[k] as 'kindAttendance')}
              </option>
            ))}
          </select>
        </label>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" />
        <HasPermi code={IMPORT_PERM}>
          <Button size="sm" disabled={uploadMut.isPending} onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" />
            {t('upload')}
          </Button>
        </HasPermi>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) uploadMut.mutate(f)
            e.target.value = ''
          }}
        />
      </div>

      <p className="text-label text-muted-foreground">{t('importHint')}</p>

      {batchesQuery.isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : batches.length === 0 ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : (
        <AdminTable className="w-full text-body">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-2 py-1">{t('colKind')}</th>
              <th className="px-2 py-1">{t('colFile')}</th>
              <th className="px-2 py-1">{t('colStatus')}</th>
              <th className="px-2 py-1">{t('colTotal')}</th>
              <th className="px-2 py-1">{t('colConflict')}</th>
              <th className="px-2 py-1">{t('colNotFound')}</th>
              <th className="px-2 py-1">{t('colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.id} className="even:bg-muted/30">
                <td className="px-2 py-1">
                  {t((KIND_LABEL_KEY[b.importKind] ?? 'kindAttendance') as 'kindAttendance')}
                </td>
                <td className="px-2 py-1">{b.fileName}</td>
                <td className="px-2 py-1">
                  <Badge tone={b.status === 'verified' ? 'ok' : 'warn'}>
                    {t((BATCH_STATUS_KEY[b.status] ?? 'batchUnknown') as 'batchParsing')}
                  </Badge>
                </td>
                <td className="px-2 py-1">{b.totalRows}</td>
                <td className="px-2 py-1">
                  {b.conflictRows > 0 ? (
                    <span className="font-medium text-destructive">{b.conflictRows}</span>
                  ) : (
                    b.conflictRows
                  )}
                </td>
                <td className="px-2 py-1">{b.notFoundRows}</td>
                <td className="px-2 py-1">
                  <button className="text-primary underline" onClick={() => setActiveBatchId(b.id)}>
                    {t('viewDetail')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}

      {activeBatchId && (
        <BatchDetail
          t={t}
          batchId={activeBatchId}
          onConfirm={() => confirmMut.mutate(activeBatchId)}
          confirming={confirmMut.isPending}
          onClose={() => setActiveBatchId(null)}
        />
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
