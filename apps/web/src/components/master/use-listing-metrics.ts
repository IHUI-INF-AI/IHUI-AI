// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 上架后真实数据（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 *
 * 老板手工记的曝光/咨询/成交/收入，跟着账号跨端走，不伪装成平台后台自动同步；
 * 读不到就明确写读不到，不拿空 store 冒充「没记过」。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import {
  applyListingMetric,
  EMPTY_LISTING_METRICS,
  normalizeListingMetrics,
  removeListingMetric,
  type ListingMetricsStore,
  type LoadState,
} from '@ihui/shared/master'
import { masterApi } from './master-api'

export function useListingMetrics({
  reloadKey,
  suggestedName,
  enabled = true,
}: {
  reloadKey: number
  suggestedName: string
  enabled?: boolean
}) {
  const t = useTranslations('listingMetrics')
  const [metrics, setMetrics] = React.useState<LoadState<ListingMetricsStore>>({
    status: 'loading',
  })
  const [metricName, setMetricNameRaw] = React.useState('')
  const [metricNameTouched, setMetricNameTouched] = React.useState(false)
  const [metricExposure, setMetricExposure] = React.useState('')
  const [metricInquiries, setMetricInquiries] = React.useState('')
  const [metricOrders, setMetricOrders] = React.useState('')
  const [metricRevenue, setMetricRevenue] = React.useState('')
  const [metricSaving, setMetricSaving] = React.useState(false)
  const [metricMsg, setMetricMsg] = React.useState<{
    tone: 'ok' | 'error'
    text: string
  } | null>(null)

  React.useEffect(() => {
    if (!enabled) return
    let alive = true
    setMetrics({ status: 'loading' })
    setMetricMsg(null)
    masterApi<{ store?: unknown }>('/api/master/monetize-metrics')
      .then((res) => {
        if (!alive) return
        setMetrics({ status: 'ok', data: normalizeListingMetrics(res?.store) })
      })
      .catch(() => {
        if (alive) setMetrics({ status: 'error' })
      })
    return () => {
      alive = false
    }
  }, [reloadKey, enabled])

  // 在售名称默认实时跟着当前主推/草案走；老板自己改过一次（含清空）以后就不再覆盖。
  // 直接派生而不是用 effect 回写：主推名和列表同帧出现，不会先闪一下空输入框再补上。
  const effectiveMetricName = metricNameTouched ? metricName : suggestedName

  const setMetricName = React.useCallback((value: string) => {
    setMetricNameRaw(value)
    setMetricNameTouched(true)
  }, [])

  const saveMetric = React.useCallback(async () => {
    if (metricSaving) return
    if (metrics.status !== 'ok') {
      setMetricMsg({
        tone: 'error',
        text: metrics.status === 'loading' ? t('loadingData') : t('loadFailed'),
      })
      return
    }
    const base = metrics.data
    const applied = applyListingMetric(base, {
      name: effectiveMetricName,
      exposure: metricExposure,
      inquiries: metricInquiries,
      orders: metricOrders,
      revenueYuan: metricRevenue,
    })
    if (!applied.ok) {
      setMetricMsg({ tone: 'error', text: applied.error })
      return
    }
    setMetricSaving(true)
    setMetricMsg(null)
    try {
      const res = await masterApi<{ store?: unknown }>('/api/master/monetize-metrics', {
        method: 'PUT',
        body: JSON.stringify({ store: applied.store }),
      })
      setMetrics({ status: 'ok', data: normalizeListingMetrics(res?.store ?? applied.store) })
      setMetricMsg({ tone: 'ok', text: t('savedLine', { name: applied.entry.name }) })
      toast.success(t('savedToast'), { description: t('savedToastDesc') })
      setMetricExposure('')
      setMetricInquiries('')
      setMetricOrders('')
      setMetricRevenue('')
    } catch {
      setMetricMsg({ tone: 'error', text: t('saveFailed') })
    } finally {
      setMetricSaving(false)
    }
  }, [
    metricSaving,
    metrics,
    effectiveMetricName,
    metricExposure,
    metricInquiries,
    metricOrders,
    metricRevenue,
    t,
  ])

  const deleteMetric = React.useCallback(
    async (name: string) => {
      if (metrics.status !== 'ok') return
      const previous = metrics.data
      const next = removeListingMetric(previous, name)
      setMetrics({ status: 'ok', data: next })
      try {
        await masterApi('/api/master/monetize-metrics', {
          method: 'PUT',
          body: JSON.stringify({ store: next }),
        })
        toast.success(t('deletedToast'), { description: t('deletedDesc', { name }) })
      } catch {
        setMetrics({ status: 'ok', data: previous })
        setMetricMsg({ tone: 'error', text: t('deleteFailed') })
      }
    },
    [metrics, t],
  )

  const metricsReady = metrics.status === 'ok'
  const metricsStore = metricsReady ? metrics.data : EMPTY_LISTING_METRICS
  const metricItems = metricsReady ? metricsStore.items : []

  return {
    metrics,
    metricsReady,
    metricItems,
    metricName: effectiveMetricName,
    setMetricName,
    metricExposure,
    setMetricExposure,
    metricInquiries,
    setMetricInquiries,
    metricOrders,
    setMetricOrders,
    metricRevenue,
    setMetricRevenue,
    metricSaving,
    metricMsg,
    saveMetric,
    deleteMetric,
  }
}
