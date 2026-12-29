// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 税局申报历史(2026-12-17 补):展示电子税务局「已申报信息」自动取数落库的结果。
 * 数据来自 GET /api/fin-accounting/tax/filing-history,普通用户只看本人名下客户。
 */
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { NativeSelect, Button } from '@ihui/ui-react'
import { RefreshCw } from 'lucide-react'

import { api, rowsOf, FIN_RESOURCE, type FinClient } from './types'
import { Card, Empty, field } from './tabs'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface FilingHistoryRow {
  id: string
  clientId: string
  externalId: string
  taxType: string
  period: string
  periodStart: string | null
  periodEnd: string | null
  declaredAt: string | null
  formCode: string | null
  formName: string | null
  declaredTax: string | null
}

const TAX_LABEL_KEYS: Record<string, string> = {
  VAT: 'taxVAT',
  CIT: 'taxCIT',
  IIT: 'taxIIT',
  SURTAX: 'taxSURTAX',
  STAMP: 'taxSTAMP',
  CONSUMPTION: 'taxCONSUMPTION',
  PROPERTY: 'taxPROPERTY',
  LAND_USE: 'taxLANDUSE',
  VEHICLE_VESSEL: 'taxVEHICLEVESSEL',
  CULTURE: 'taxCULTURE',
  OTHER: 'taxOTHER',
}

/** 申报历史:按客户/税种筛选的只读清单 */
export function FilingHistory({
  clients,
  initialClientId,
}: {
  clients: FinClient[]
  initialClientId?: string
}) {
  const t = useTranslations('finAccounting')
  const [clientId, setClientId] = React.useState(initialClientId ?? '')
  const [taxType, setTaxType] = React.useState('')
  const taxLabel = (code: string) => {
    const key = TAX_LABEL_KEYS[code]
    return key ? t(key) : code
  }

  const qs = new URLSearchParams()
  if (clientId) qs.set('clientId', clientId)
  if (taxType) qs.set('taxType', taxType)
  qs.set('limit', '200')

  const q = useQuery({
    queryKey: ['fin', 'etax-filing-history', clientId, taxType],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/tax/filing-history?${qs.toString()}`),
  })

  const rows = rowsOf<FilingHistoryRow>(q.data)
  const total = (q.data as { total?: number } | undefined)?.total ?? rows.length

  const nameOf = React.useMemo(() => {
    const m = new Map<string, string>()
    for (const c of clients) m.set(c.id, c.name)
    return m
  }, [clients])

  return (
    <Card
      title={t('fhTitle')}
      actions={
        <div className="flex items-center gap-2">
          <span className="text-size-caption text-muted-foreground tabular-nums">
            {t('fhTotal', { total })}
          </span>
          <Button size="sm" variant="outline" onClick={() => q.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('fhRefresh')}
          </Button>
        </div>
      }
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            className={field}
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
          >
            <option value="">{t('fhAllClients')}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className={field}
            value={taxType}
            onChange={(e) => setTaxType(e.target.value)}
          >
            <option value="">{t('fhAllTaxTypes')}</option>
            {Object.keys(TAX_LABEL_KEYS).map((code) => (
              <option key={code} value={code}>
                {t(TAX_LABEL_KEYS[code])}
              </option>
            ))}
          </NativeSelect>
        </div>

        {q.isLoading ? (
          <Empty text={t('fhLoading')} />
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            <Empty text={t('fhEmpty')} />
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'fin.filing_history_empty' }} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-size-caption">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1 pr-3 font-medium">{t('fhColClient')}</th>
                  <th className="py-1 pr-3 font-medium">{t('fhColTaxType')}</th>
                  <th className="py-1 pr-3 font-medium">{t('fhColPeriod')}</th>
                  <th className="py-1 pr-3 font-medium">{t('fhColDeclaredAt')}</th>
                  <th className="py-1 pr-3 font-medium">{t('fhColForm')}</th>
                  <th className="py-1 pr-3 text-right font-medium">{t('fhColDeclaredTax')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="py-1 pr-3">
                      {nameOf.get(r.clientId) ?? r.clientId.slice(0, 8)}
                    </td>
                    <td className="py-1 pr-3 whitespace-nowrap">{taxLabel(r.taxType)}</td>
                    <td className="py-1 pr-3 tabular-nums whitespace-nowrap">{r.period}</td>
                    <td className="py-1 pr-3 tabular-nums whitespace-nowrap">
                      {r.declaredAt ?? '—'}
                    </td>
                    <td className="py-1 pr-3">{r.formName ?? r.formCode ?? '—'}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{r.declaredTax ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
