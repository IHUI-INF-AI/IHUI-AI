// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Plus, Save, Calculator, RefreshCw, X } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import {
  Loading,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge,
  NativeSelect,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { createSecureClientId } from '@/lib/client-id'
import { parseNonNegativeNumberInput as parseNum } from '@/lib/parse-number-input'

/**
 * 前端 UI 层 tier(带 id 用于 React key),保存时剥离 id 字段以对齐后端 TopupTier schema。
 * 后端契约(topup-discount-service.ts):{ minAmount, multiplier, bonus }
 *   - minAmount:命中该档的最低充值额(含)
 *   - multiplier:倍率(1.2 = 充 100 到账 120)
 *   - bonus:额外赠送额度
 */
interface TierRule {
  id: string
  minAmount: number
  multiplier: number
  bonus: number
}

/** 后端 TopupConfig 契约:{ tiers, customAmounts, minTopupByMethod } */
interface TopupConfig {
  tiers: { minAmount: number; multiplier: number; bonus: number }[]
  customAmounts: number[]
  minTopupByMethod: Record<string, number>
}

/** 后端 TopupBonusResult 契约:{ multiplier, bonus, actualCredit } */
interface PreviewResult {
  multiplier: number
  bonus: number
  actualCredit: number
}

const uid = (): string => createSecureClientId()

export default function AdminTopupConfigPage() {
  const translate = useTranslations('admin.topupConfig')
  const qc = useQueryClient()
  const [tiers, setTiers] = React.useState<TierRule[]>([])
  const [options, setOptions] = React.useState<number[]>([])
  const [minTopupByMethod, setMinTopupByMethod] = React.useState<Record<string, number>>({})
  const [newOption, setNewOption] = React.useState('')
  const [newMethodKey, setNewMethodKey] = React.useState('')
  const [newMethodValue, setNewMethodValue] = React.useState('')
  const [previewAmount, setPreviewAmount] = React.useState('')
  const [previewMethod, setPreviewMethod] = React.useState('alipay')
  const [previewResult, setPreviewResult] = React.useState<PreviewResult | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'topup', 'config'],
    queryFn: async () => {
      const r = await fetchApi<TopupConfig>('/api/admin/topup/config')
      return unwrapApiResult(r)
    },
  })

  React.useEffect(() => {
    if (data) {
      // 后端 tier 无 id 字段,前端补充 id 用于 React key
      setTiers((data.tiers ?? []).map((t) => ({ ...t, id: uid() })))
      setOptions(data.customAmounts ?? [])
      setMinTopupByMethod(data.minTopupByMethod ?? {})
    }
  }, [data])

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'topup', 'config'] })

  const saveMut = useMutation({
    mutationFn: async () => {
      // 保存时剥离前端 id 字段,只发送后端契约字段
      const payload = {
        tiers: tiers.map(({ minAmount, multiplier, bonus }) => ({ minAmount, multiplier, bonus })),
        customAmounts: options,
        minTopupByMethod,
      }
      const r = await fetchApi<TopupConfig>('/api/admin/topup/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(translate('saved'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const previewMut = useMutation({
    mutationFn: async (params: { amount: number; method: string }) => {
      const r = await fetchApi<PreviewResult>('/api/admin/topup/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })
      return unwrapApiResult(r)
    },
    onSuccess: setPreviewResult,
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const addTier = () =>
    setTiers((t) => [...t, { id: uid(), minAmount: 0, multiplier: 1, bonus: 0 }])
  const updateTier = (id: string, patch: Partial<TierRule>) =>
    setTiers((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const removeTier = (id: string) => setTiers((t) => t.filter((x) => x.id !== id))

  const addOption = () => {
    const n = parseNum(newOption)
    if (n === null || n <= 0 || options.includes(n)) return
    setOptions((o) => [...o, n].sort((a, b) => a - b))
    setNewOption('')
  }
  const removeOption = (n: number) => setOptions((o) => o.filter((x) => x !== n))

  const addMethod = () => {
    const key = newMethodKey.trim()
    const val = parseNum(newMethodValue)
    if (!key || val === null || val < 0 || key in minTopupByMethod) return
    setMinTopupByMethod((m) => ({ ...m, [key]: val }))
    setNewMethodKey('')
    setNewMethodValue('')
  }
  const updateMethodValue = (key: string, value: string) => {
    const val = parseNum(value)
    if (val === null) return
    setMinTopupByMethod((m) => ({ ...m, [key]: val }))
  }
  const removeMethod = (key: string) =>
    setMinTopupByMethod((m) => {
      const next = { ...m }
      delete next[key]
      return next
    })

  const runPreview = () => {
    const n = parseNum(previewAmount)
    if (n === null || n <= 0) return
    previewMut.mutate({ amount: n, method: previewMethod })
  }

  if (isLoading) {
    return (
      <AdminPageContainer>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </AdminPageContainer>
    )
  }

  if (error) {
    return (
      <AdminPageContainer>
        <div className="flex items-center justify-between">
          <AdminPageHeading
            title={<>{translate('title')}</>}
            subtitle={translate('subtitle')}
            subtitleClassName="text-body text-muted-foreground"
          />
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-3 w-3" /> {translate('retry')}
          </Button>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <div className="text-body text-muted-foreground">
              {toFriendlyOr(error, translate('loadFailed'))}
            </div>
          </CardContent>
        </Card>
      </AdminPageContainer>
    )
  }

  const columns: Column<TierRule>[] = [
    {
      key: 'c1',
      title: translate('colMinAmount'),
      render: (t) => (
        <>
          <Input
            type="number"
            min={0}
            value={t.minAmount}
            onChange={(e) => updateTier(t.id, { minAmount: parseNum(e.target.value) ?? 0 })}
            className="h-8 w-32"
          />
        </>
      ),
    },
    {
      key: 'c2',
      title: translate('colMultiplier'),
      render: (t) => (
        <>
          <Input
            type="number"
            min={0}
            step={0.1}
            value={t.multiplier}
            onChange={(e) => updateTier(t.id, { multiplier: parseNum(e.target.value) ?? 1 })}
            className="h-8 w-32"
          />
        </>
      ),
    },
    {
      key: 'c3',
      title: translate('colBonus'),
      render: (t) => (
        <>
          <Input
            type="number"
            min={0}
            value={t.bonus}
            onChange={(e) => updateTier(t.id, { bonus: parseNum(e.target.value) ?? 0 })}
            className="h-8 w-32"
          />
        </>
      ),
    },
    {
      key: 'c4',
      title: translate('colAction'),
      align: 'right',
      render: (t) => (
        <>
          <RowDeleteButton
            size="icon-xs"
            onClick={() => removeTier(t.id)}
            aria-label={translate('deleteRule')}
            iconClassName="h-3 w-3"
          />
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageHeading
          title={<>{translate('title')}</>}
          subtitle={translate('subtitle')}
          subtitleClassName="text-body text-muted-foreground"
        />
        <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {translate('saveConfig')}
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base">{translate('tiersTitle')}</CardTitle>
              <CardDescription className="line-clamp-2">{translate('tiersDesc')}</CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={addTier}
              className="shrink-0 whitespace-nowrap"
            >
              <Plus className="h-3 w-3" /> {translate('addRule')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-line-container">
            <DataTable<TierRule>
              columns={columns}
              data={tiers.slice().sort((a, b) => a.minAmount - b.minAmount)}
              rowKey={(t, index) => String(t.id ?? index)}
              emptyState={<>{translate('noRules')}</>}
              rowClassName="hover:bg-muted/30"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{translate('optionsTitle')}</CardTitle>
          <CardDescription className="line-clamp-2 break-words">
            {translate('optionsDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {options.length === 0 ? (
              <span className="text-body text-muted-foreground">{translate('noOptions')}</span>
            ) : (
              options.map((n) => (
                <Badge key={n} variant="secondary" className="gap-1">
                  <span className="tabular-nums">¥{n}</span>
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    onClick={() => removeOption(n)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={translate('removeOption', { amount: n })}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </Badge>
              ))
            )}
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={0}
              value={newOption}
              onChange={(e) => setNewOption(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addOption()}
              placeholder={translate('optionPlaceholder')}
              className="h-8 w-40"
            />
            <Button size="sm" variant="outline" onClick={addOption}>
              <Plus className="h-3 w-3" /> {translate('add')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{translate('methodsTitle')}</CardTitle>
          <CardDescription className="line-clamp-2 break-words">
            {translate('methodsDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            {Object.keys(minTopupByMethod).length === 0 ? (
              <span className="text-body text-muted-foreground">{translate('noMethods')}</span>
            ) : (
              Object.entries(minTopupByMethod).map(([key, val]) => (
                <div key={key} className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono">
                    {key}
                  </Badge>
                  <Input
                    type="number"
                    min={0}
                    value={val}
                    onChange={(e) => updateMethodValue(key, e.target.value)}
                    className="h-8 w-32"
                  />
                  <span className="text-label text-muted-foreground">{translate('yuan')}</span>
                  <RowDeleteButton
                    size="icon-xs"
                    onClick={() => removeMethod(key)}
                    aria-label={translate('removeMethod', { key })}
                    iconClassName="h-3 w-3"
                  />
                </div>
              ))
            )}
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="text"
              value={newMethodKey}
              onChange={(e) => setNewMethodKey(e.target.value)}
              placeholder={translate('methodPlaceholder')}
              className="h-8 w-40"
            />
            <Input
              type="number"
              min={0}
              value={newMethodValue}
              onChange={(e) => setNewMethodValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addMethod()}
              placeholder={translate('minAmountPlaceholder')}
              className="h-8 w-32"
            />
            <Button size="sm" variant="outline" onClick={addMethod}>
              <Plus className="h-3 w-3" /> {translate('add')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{translate('previewTitle')}</CardTitle>
          <CardDescription className="line-clamp-2 break-words">
            {translate('previewDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="number"
              min={0}
              value={previewAmount}
              onChange={(e) => setPreviewAmount(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runPreview()}
              placeholder={translate('previewPlaceholder')}
              className="h-8 w-40"
            />
            <NativeSelect
              value={previewMethod}
              onChange={(e) => setPreviewMethod(e.target.value)}
              className="h-8 rounded-md border border-line-container bg-background px-2 text-body"
            >
              {Object.keys(minTopupByMethod).length === 0 ? (
                <option value="alipay">alipay</option>
              ) : (
                Object.keys(minTopupByMethod).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))
              )}
            </NativeSelect>
            <Button size="sm" onClick={runPreview} disabled={previewMut.isPending}>
              {previewMut.isPending ? (
                <Loading iconOnly size="md" className="h-3 w-3" />
              ) : (
                <Calculator className="h-3 w-3" />
              )}
              {translate('preview')}
            </Button>
          </div>
          {previewResult && (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
              <div className="rounded-md bg-muted/30 p-3">
                <div className="text-label text-muted-foreground">{translate('hitMultiplier')}</div>
                <div className="section-title tabular-nums">×{previewResult.multiplier}</div>
              </div>
              <div className="rounded-md bg-muted/30 p-3">
                <div className="text-label text-muted-foreground">{translate('bonusLabel')}</div>
                <div className="section-title tabular-nums text-emerald-600 dark:text-emerald-400">
                  +{previewResult.bonus}
                </div>
              </div>
              <div className="rounded-md bg-primary/5 p-3">
                <div className="text-label text-muted-foreground">{translate('actualCredit')}</div>
                <div className="section-title tabular-nums text-primary">
                  {previewResult.actualCredit}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
