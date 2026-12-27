// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 号池调度精细控制页(2026-09-17 立,PROJECT_PLAN 4-2 条目 51 缺失的管理端补齐)。
 *
 * 背景:51 交付时后端 2 端点 + channel-router 选路消费已落地(ai_relay_key_pool 三列
 * temp_unschedulable / rate_multiplier / rpm_override),但前端零消费,运营无法自助摘除
 * 抖动账号或临时压下某账号的速率,只能改库。
 *
 * 数据源 /api/admin/relay/key-scheduling(列表)+ PATCH /:id(单 Key 更新)。
 * 语义:PATCH 传 undefined = 不改;传 null = **清除覆盖恢复全局**;页面用「恢复全局」按钮显式传 null。
 * 排队中的 key 不上架任何明文,列表只给 keyPrefix 前缀。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common'
import { Gauge, Loader2, RotateCcw } from 'lucide-react'

import { Badge, Button, Input, Label, Switch } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { RelayPoolPolicyCard } from '@/components/admin/relay-pool-policy-card'

interface KeyRow {
  id: string
  providerCode: string
  keyPrefix: string | null
  priority: number
  weight: number | null
  isEnabled: boolean
  tempUnschedulable: boolean
  rateMultiplier: number | null
  rpmOverride: number | null
  healthStatus: string | null
  healthCheckedAt: string | null
}

/** 编辑中的本地草稿(空串代表「未设置/恢复全局」) */
interface Draft {
  rateMultiplier: string
  rpmOverride: string
}

const HEALTH_KEY: Record<string, string> = {
  up: 'healthUp',
  down: 'healthDown',
  unknown: 'healthUnknown',
  degraded: 'healthDegraded',
}

export default function KeySchedulingPage() {
  const t = useTranslations('admin.relayKeyScheduling')
  const qc = useQueryClient()
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>({})

  const listQ = useQuery({
    queryKey: ['admin', 'relay', 'key-scheduling'],
    queryFn: async () => {
      const r = await fetchApi<{ list: KeyRow[]; total: number }>('/api/admin/relay/key-scheduling')
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })

  /** 引用稳定:避免 `?? []` 每次渲染new 数组导致 useEffect 依赖失稳反复执行 */
  const rows = React.useMemo(() => listQ.data ?? [], [listQ.data])

  const columns: Column<KeyRow>[] = [
    {
      key: 'providerCode',
      title: t('colProvider'),
      render: (row) => <span className="font-medium">{row.providerCode}</span>,
    },
    {
      key: 'keyPrefix',
      title: t('colKeyPrefix'),
      render: (row) => (
        <span className="font-mono text-muted-foreground">{row.keyPrefix ?? '—'}</span>
      ),
    },
    {
      key: 'health',
      title: t('colHealth'),
      render: (row) => {
        const down = row.healthStatus === 'down'
        const healthKey = HEALTH_KEY[row.healthStatus ?? 'unknown']
        return (
          <>
            <Badge variant={down ? 'destructive' : 'outline'}>
              {healthKey ? t(healthKey) : row.healthStatus ?? t('healthUnknownStatus')}
            </Badge>
            {!row.isEnabled && <span className="ml-1 text-muted-foreground">{t('disabledSuffix')}</span>}
          </>
        )
      },
    },
    {
      key: 'priority',
      title: t('colPriority'),
      render: (row) => (
        <span className="tabular-nums">
          {row.priority} / {row.weight ?? '—'}
        </span>
      ),
    },
    {
      key: 'tempUnschedulable',
      title: t('colTemp'),
      render: (row) => (
        <Switch
          checked={row.tempUnschedulable}
          disabled={patchBusy}
          onCheckedChange={(v) =>
            patchMut.mutate({
              id: row.id,
              body: { tempUnschedulable: v },
              successText: v ? t('tempRemoved') : t('tempRestored'),
            })
          }
          aria-label={t('tempAria', { provider: row.providerCode, prefix: row.keyPrefix ?? '' })}
        />
      ),
    },
    {
      key: 'rateMultiplier',
      title: t('colRate'),
      render: (row) => {
        const draft = drafts[row.id] ?? { rateMultiplier: '', rpmOverride: '' }
        return (
          <Input
            className="h-7 w-20"
            inputMode="decimal"
            value={draft.rateMultiplier}
            placeholder={t('globalPlaceholder')}
            aria-label={t('rateAria', { provider: row.providerCode, prefix: row.keyPrefix ?? '' })}
            onChange={(e) => setDraft(row.id, { rateMultiplier: e.target.value })}
          />
        )
      },
    },
    {
      key: 'rpmOverride',
      title: t('colRpm'),
      render: (row) => {
        const draft = drafts[row.id] ?? { rateMultiplier: '', rpmOverride: '' }
        return (
          <Input
            className="h-7 w-20"
            inputMode="numeric"
            value={draft.rpmOverride}
            placeholder={t('globalPlaceholder')}
            aria-label={t('rpmAria', { provider: row.providerCode, prefix: row.keyPrefix ?? '' })}
            onChange={(e) => setDraft(row.id, { rpmOverride: e.target.value })}
          />
        )
      },
    },
    {
      key: 'action',
      title: t('colActions'),
      render: (row) => (
        <div className="flex gap-1">
          <Button
            size="xs"
            variant="outline"
            disabled={patchBusy}
            onClick={() => saveOverrides(row)}
          >
            <span>{t('saveOverrides')}</span>
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={patchBusy}
            onClick={() => {
              setDraft(row.id, { rateMultiplier: '', rpmOverride: '' })
              patchMut.mutate({
                id: row.id,
                body: { rateMultiplier: null, rpmOverride: null },
                successText: t('restoredGlobalParams'),
              })
            }}
          >
            <RotateCcw className="h-3 w-3" aria-hidden />
            <span>{t('restoreGlobal')}</span>
          </Button>
        </div>
      ),
    },
  ]

  /** 首次渲染时用服务端值填充草稿;用户编辑不动服务端值,保存后由 invalidate 重取 */
  React.useEffect(() => {
    if (rows.length === 0) return
    setDrafts((prev) => {
      const next = { ...prev }
      let changed = false
      for (const row of rows) {
        if (!next[row.id]) {
          next[row.id] = {
            rateMultiplier: row.rateMultiplier === null ? '' : String(row.rateMultiplier),
            rpmOverride: row.rpmOverride === null ? '' : String(row.rpmOverride),
          }
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [rows])

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'key-scheduling'] })
  }

  /** 统一更新入口:显式区分「不改(undefined)」与「清除(null)」两种语义 */
  const patchMut = useMutation({
    mutationFn: async (p: {
      id: string
      body: {
        tempUnschedulable?: boolean
        rateMultiplier?: number | null
        rpmOverride?: number | null
      }
      successText: string
    }) => {
      const r = await fetchApi(`/api/admin/relay/key-scheduling/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify(p.body),
      })
      if (!r.success) throw new Error(r.error)
      return p.successText
    },
    onSuccess: (text) => {
      invalidate()
      toast.success(text)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const patchBusy = patchMut.isPending

  // 2026-12-21 提示体系统一:写入中的右下角手写小卡片收口为全站 Sonner 加载提示,
  // 与成功/失败提示同一位置、同一组件,不再单独维护第二套悬浮胶囊。
  React.useEffect(() => {
    if (!patchBusy) return
    toast.loading(t('writing'), { id: 'key-scheduling-patch' })
    return () => {
      toast.dismiss('key-scheduling-patch')
    }
  }, [patchBusy, t])

  const setDraft = (id: string, patch: Partial<Draft>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { rateMultiplier: '', rpmOverride: '' }), ...patch },
    }))
  }

  /** 保存倍率/RPM 覆盖:空串 → null(恢复全局);非法数字直接拒绝 */
  const saveOverrides = (row: KeyRow) => {
    const draft = drafts[row.id]
    if (!draft) return
    const rateText = draft.rateMultiplier.trim()
    const rpmText = draft.rpmOverride.trim()
    let rate: number | null = null
    let rpm: number | null = null
    if (rateText !== '') {
      const parsed = Number(rateText)
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        toast.error(t('rateInvalid'))
        return
      }
      rate = parsed
    }
    if (rpmText !== '') {
      const parsed = Number(rpmText)
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100000) {
        toast.error(t('rpmInvalid'))
        return
      }
      rpm = parsed
    }
    patchMut.mutate({
      id: row.id,
      body: { rateMultiplier: rate, rpmOverride: rpm },
      successText: rate === null && rpm === null ? t('restoredGlobalParams') : t('paramsUpdated'),
    })
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Gauge}
        iconClassName="h-5 w-5"
        iconAriaHidden
        titleClassName="flex items-center gap-2"
        title={t('pageTitle')}
        subtitle={t('pageSubtitle')}
      />

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        loading={listQ.isLoading}
        loadingRows={6}
        emptyState={<span className="text-muted-foreground">{t('empty')}</span>}
      />
      {/* 全局策略默认档(只读):本页的 per-key 覆盖就叠在这张档之上 */}
      <RelayPoolPolicyCard />

      <p className="flex items-center gap-1 text-label text-muted-foreground">
        <Label className="text-label font-normal">{t('noteLabel')}</Label>
        {t('noteText')}
      </p>

      {listQ.isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
          </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠