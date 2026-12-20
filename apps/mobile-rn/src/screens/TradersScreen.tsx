// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import {
  TraderScreen as SharedTraderScreen,
  type TraderApplyForm,
  type TraderItem,
} from '@ihui/rn-app'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface TraderApiItem {
  id: string
  commissionRate: number
  specialties: string[] | null
  intro?: string | null
  createdAt: string
}

const EMPTY_FORM: TraderApplyForm = { commissionRate: '', specialties: '', intro: '' }

export function TradersScreen() {
  const { resolvedTheme } = useTheme()
  const { t, locale } = useI18n()
  const navigation = useNavigation<NavigationProp>()

  const [traders, setTraders] = useState<TraderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [form, setForm] = useState<TraderApplyForm>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState(false)

  const [detailId, setDetailId] = useState<string | null>(null)
  const [detail, setDetail] = useState<TraderItem | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  const formatDate = useMemo(() => {
    const formatter = createDateFormatter(locale, 'yearMonthDay')
    return (iso: string): string => {
      const date = new Date(iso)
      return Number.isNaN(date.getTime()) ? iso : formatter.format(date)
    }
  }, [locale])

  const toItem = useCallback(
    (raw: TraderApiItem): TraderItem => ({
      id: raw.id,
      commissionRate: raw.commissionRate,
      specialties: Array.isArray(raw.specialties) ? raw.specialties.filter(Boolean) : [],
      intro: raw.intro ?? null,
      createdAt: formatDate(raw.createdAt),
    }),
    [formatDate],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await fetchApi<{ list: TraderApiItem[] }>('/api/trader')
      if (!res.success) throw new Error(res.error)
      setTraders((res.data?.list ?? []).map(toItem))
    } catch {
      setLoadError(t('trader.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t, toItem])

  useEffect(() => {
    void load()
  }, [load])

  const openDetail = useCallback(
    async (id: string) => {
      setDetailId(id)
      setDetail(null)
      setDetailError('')
      setDetailLoading(true)
      try {
        const res = await fetchApi<{ trader: TraderApiItem }>(`/api/trader/${id}`)
        if (!res.success || !res.data?.trader) throw new Error(res.error)
        setDetail(toItem(res.data.trader))
      } catch {
        setDetailError(t('trader.loadFailed'))
      } finally {
        setDetailLoading(false)
      }
    },
    [t, toItem],
  )

  const closeDetail = useCallback(() => {
    setDetailId(null)
    setDetail(null)
    setDetailError('')
    setDetailLoading(false)
  }, [])

  const submit = useCallback(async () => {
    setFormError('')
    setSubmitError('')
    setSubmitSuccess(false)

    const rate = form.commissionRate.trim()
    if (rate !== '') {
      const n = Number(rate)
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        setFormError(t('trader.required'))
        return
      }
    }
    if (form.intro.trim().length > 500) {
      setFormError(t('trader.required'))
      return
    }

    setSubmitting(true)
    try {
      const res = await fetchApi<{ trader: TraderApiItem }>('/api/trader/apply', {
        method: 'POST',
        body: JSON.stringify({
          ...(rate === '' ? {} : { commissionRate: Math.round(Number(rate)) }),
          specialties: form.specialties
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          ...(form.intro.trim() === '' ? {} : { intro: form.intro.trim() }),
        }),
      })
      if (!res.success) {
        setSubmitError(res.status === 409 ? t('trader.applyDuplicate') : t('trader.error'))
        return
      }
      setForm(EMPTY_FORM)
      setSubmitSuccess(true)
      void load()
    } catch {
      setSubmitError(t('trader.error'))
    } finally {
      setSubmitting(false)
    }
  }, [form, load, t])

  return (
    <SharedTraderScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      traders={traders}
      loading={loading}
      loadError={loadError}
      onRetry={() => void load()}
      form={form}
      onFormChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
      onSubmit={() => void submit()}
      submitting={submitting}
      formError={formError}
      submitError={submitError}
      submitSuccess={submitSuccess}
      detail={detailId === null ? null : detail}
      detailLoading={detailId !== null && detailLoading}
      detailError={detailError}
      onOpenDetail={(id) => void openDetail(id)}
      onCloseDetail={closeDetail}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
