// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  createNewsAlertRule,
  deleteNewsAlertRule,
  getNewsAlerts,
  runNewsAlerts,
  testNewsAlertRule,
  updateNewsAlertRule,
} from '@ihui/api-client'
import {
  emptyNewsAlertInput,
  emptyNewsAlertOverview,
  type NewsAlertOverview,
  type NewsAlertRule,
  type NewsAlertRuleInput,
} from '@ihui/shared/news'
import {
  alertRuleToDraft,
  extractNewsAlertOverview,
  newsAlertErrorText,
} from './NewsAlertCenterModel'

interface NewsAlertStatus {
  tone: 'success' | 'error'
  text: string
}

export function useNewsAlertCenter(initialOpen = false) {
  const t = useTranslations('newsAlert')
  const channelLabels: Record<string, string> = {
    in_app: t('channelInApp'),
    feishu: t('channelFeishu'),
    dingtalk: t('channelDingtalk'),
  }
  const [open, setOpen] = React.useState(initialOpen)
  const [overview, setOverview] = React.useState<NewsAlertOverview>(emptyNewsAlertOverview)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [status, setStatus] = React.useState<NewsAlertStatus | null>(null)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [formInitial, setFormInitial] = React.useState<NewsAlertRuleInput>(emptyNewsAlertInput)
  const localizeApiError = React.useCallback(
    (raw: string | undefined, fallback: string) => {
      if (!raw) return fallback
      return /登录/.test(raw) ? t('authExpired') : raw
    },
    [t],
  )

  const loadOverview = React.useCallback(async () => {
    setLoading(true)
    try {
      const result = await getNewsAlerts()
      if (!result.success || !result.data) {
        throw new Error(localizeApiError(result.error, t('loadError')))
      }
      setOverview(extractNewsAlertOverview(result.data) ?? emptyNewsAlertOverview())
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, t('loadError')) })
    } finally {
      setLoading(false)
    }
  }, [t])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      setStatus(null)
      setFormOpen(false)
      setEditingId(null)
      void loadOverview()
    }
  }

  React.useEffect(() => {
    if (!initialOpen) return
    void loadOverview()
  }, [initialOpen, loadOverview])

  const openCreateForm = () => {
    setEditingId(null)
    setFormInitial(emptyNewsAlertInput())
    setFormOpen(true)
    setStatus(null)
  }

  const openEditForm = (rule: NewsAlertRule) => {
    setEditingId(rule.id)
    setFormInitial(alertRuleToDraft(rule))
    setFormOpen(true)
    setStatus(null)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
  }

  const handleSubmit = async (input: NewsAlertRuleInput) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = editingId
        ? await updateNewsAlertRule(editingId, input)
        : await createNewsAlertRule(input)
      if (!result.success || !result.data) {
        throw new Error(localizeApiError(result.error, t('saveError')))
      }
      setOverview(extractNewsAlertOverview(result.data) ?? overview)
      setFormOpen(false)
      setEditingId(null)
      setStatus({
        tone: 'success',
        text: editingId ? t('ruleUpdated') : t('ruleCreated'),
      })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, t('saveError')) })
    } finally {
      setBusy(false)
    }
  }

  const handleToggle = async (rule: NewsAlertRule) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await updateNewsAlertRule(rule.id, {
        ...alertRuleToDraft(rule),
        enabled: !rule.enabled,
      })
      if (!result.success || !result.data)
        throw new Error(localizeApiError(result.error, t('updateError')))
      setOverview(extractNewsAlertOverview(result.data) ?? overview)
      setStatus({
        tone: 'success',
        text: rule.enabled
          ? t('ruleDisabledToast', { name: rule.name })
          : t('ruleEnabledToast', { name: rule.name }),
      })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, t('updateError')) })
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (rule: NewsAlertRule) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await deleteNewsAlertRule(rule.id)
      if (!result.success || !result.data)
        throw new Error(localizeApiError(result.error, t('deleteError')))
      setOverview(extractNewsAlertOverview(result.data) ?? overview)
      if (editingId === rule.id) {
        setFormOpen(false)
        setEditingId(null)
      }
      setStatus({ tone: 'success', text: t('ruleDeletedToast', { name: rule.name }) })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, t('deleteError')) })
    } finally {
      setBusy(false)
    }
  }

  const handleScan = async (ruleId?: string) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await runNewsAlerts(ruleId)
      if (!result.success || !result.data)
        throw new Error(localizeApiError(result.error, t('scanError')))
      const data = result.data as Record<string, unknown>
      const summary =
        data.summary && typeof data.summary === 'object'
          ? (data.summary as Record<string, unknown>)
          : null
      const next = extractNewsAlertOverview(data)
      if (next) setOverview(next)
      else await loadOverview()
      if (summary) {
        const matched = Number(summary.matched ?? 0)
        const delivered = Number(summary.delivered ?? 0)
        const failed = Number(summary.failed ?? 0)
        const pending = Number(summary.pending ?? 0)
        setStatus({
          tone: failed > 0 ? 'error' : 'success',
          text:
            t('scanDone', {
              rules: Number(summary.scannedRules ?? 0),
              matched,
              delivered,
            }) +
            (pending > 0 ? t('scanPending', { count: pending }) : '') +
            (failed > 0 ? t('scanFailed', { count: failed }) : ''),
        })
      } else {
        setStatus({ tone: 'success', text: t('scanComplete') })
      }
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, t('scanError')) })
    } finally {
      setBusy(false)
    }
  }

  const handleTest = async (rule: NewsAlertRule) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await testNewsAlertRule(rule.id)
      if (!result.success || !result.data)
        throw new Error(localizeApiError(result.error, t('testError')))
      const data = result.data as Record<string, unknown>
      const next = extractNewsAlertOverview(data)
      if (next) setOverview(next)
      const ok = data.ok === true
      const results = Array.isArray(data.results) ? data.results : []
      const details = results
        .map((item) => {
          if (!item || typeof item !== 'object') return ''
          const record = item as Record<string, unknown>
          const channel = record.channel
          const label =
            typeof channel === 'string' && channelLabels[channel]
              ? channelLabels[channel]
              : String(channel ?? t('testChannelFallback'))
          return t('testResultItem', {
            label,
            detail: typeof record.detail === 'string' ? record.detail : String(record.status ?? ''),
          })
        })
        .filter(Boolean)
      setStatus({
        tone: ok ? 'success' : 'error',
        text: t('testDone', {
          details:
            details.join(t('listSeparator')) || (ok ? t('testChannelsOk') : t('testPartialFailed')),
        }),
      })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, t('testError')) })
    } finally {
      setBusy(false)
    }
  }

  const enabledCount = overview.rules.filter((rule) => rule.enabled).length
  const externalCount = overview.rules.filter((rule) =>
    rule.channels.some((channel) => channel !== 'in_app'),
  ).length

  return {
    open,
    overview,
    loading,
    busy,
    status,
    editingId,
    formOpen,
    formInitial,
    enabledCount,
    externalCount,
    loadOverview,
    handleOpenChange,
    openCreateForm,
    openEditForm,
    closeForm,
    handleSubmit,
    handleToggle,
    handleDelete,
    handleScan,
    handleTest,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
