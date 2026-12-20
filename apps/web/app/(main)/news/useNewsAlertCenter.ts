// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  createNewsAlertRule,
  deleteNewsAlertRule,
  getNewsAlerts,
  runNewsAlerts,
  testNewsAlertRule,
  updateNewsAlertRule,
} from '@ihui/api-client'
import {
  NEWS_ALERT_CHANNEL_LABELS,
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

export interface NewsAlertStatus {
  tone: 'success' | 'error'
  text: string
}

export function useNewsAlertCenter() {
  const [open, setOpen] = React.useState(false)
  const [overview, setOverview] = React.useState<NewsAlertOverview>(emptyNewsAlertOverview)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [status, setStatus] = React.useState<NewsAlertStatus | null>(null)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [formInitial, setFormInitial] = React.useState<NewsAlertRuleInput>(emptyNewsAlertInput)

  const loadOverview = React.useCallback(async () => {
    setLoading(true)
    try {
      const result = await getNewsAlerts()
      if (!result.success || !result.data) {
        throw new Error(result.message || '加载情报提醒失败，请稍后重试')
      }
      setOverview(extractNewsAlertOverview(result.data) ?? emptyNewsAlertOverview())
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, '加载情报提醒失败，请稍后重试') })
    } finally {
      setLoading(false)
    }
  }, [])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      setStatus(null)
      setFormOpen(false)
      setEditingId(null)
      void loadOverview()
    }
  }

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
        throw new Error(result.message || '保存规则失败，请稍后重试')
      }
      setOverview(extractNewsAlertOverview(result.data) ?? overview)
      setFormOpen(false)
      setEditingId(null)
      setStatus({
        tone: 'success',
        text: editingId ? '规则已更新' : '规则已创建，可点击「立即扫描」查看命中结果',
      })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, '保存规则失败，请稍后重试') })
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
      if (!result.success || !result.data) throw new Error(result.message || '更新规则失败')
      setOverview(extractNewsAlertOverview(result.data) ?? overview)
      setStatus({
        tone: 'success',
        text: rule.enabled ? `已停用「${rule.name}」` : `已启用「${rule.name}」`,
      })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, '更新规则失败，请稍后重试') })
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (rule: NewsAlertRule) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await deleteNewsAlertRule(rule.id)
      if (!result.success || !result.data) throw new Error(result.message || '删除规则失败')
      setOverview(extractNewsAlertOverview(result.data) ?? overview)
      if (editingId === rule.id) {
        setFormOpen(false)
        setEditingId(null)
      }
      setStatus({ tone: 'success', text: `已删除「${rule.name}」` })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, '删除规则失败，请稍后重试') })
    } finally {
      setBusy(false)
    }
  }

  const handleScan = async (ruleId?: string) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await runNewsAlerts(ruleId)
      if (!result.success || !result.data) throw new Error(result.message || '扫描失败，请稍后重试')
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
          text: `扫描完成：扫描 ${Number(summary.scannedRules ?? 0)} 条规则，命中 ${matched} 条，新投递 ${delivered} 条${pending > 0 ? `，处理中 ${pending} 条` : ''}${failed > 0 ? `，失败 ${failed} 条` : ''}`,
        })
      } else {
        setStatus({ tone: 'success', text: '扫描完成' })
      }
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, '扫描失败，请稍后重试') })
    } finally {
      setBusy(false)
    }
  }

  const handleTest = async (rule: NewsAlertRule) => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await testNewsAlertRule(rule.id)
      if (!result.success || !result.data) throw new Error(result.message || '测试发送失败')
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
            channel === 'in_app' || channel === 'feishu' || channel === 'dingtalk'
              ? NEWS_ALERT_CHANNEL_LABELS[channel]
              : String(channel ?? '渠道')
          return `${label}：${typeof record.detail === 'string' ? record.detail : String(record.status ?? '')}`
        })
        .filter(Boolean)
      setStatus({
        tone: ok ? 'success' : 'error',
        text: `测试完成：${details.join('；') || (ok ? '提醒渠道可用' : '部分渠道发送失败')}`,
      })
    } catch (error) {
      setStatus({ tone: 'error', text: newsAlertErrorText(error, '测试发送失败，请稍后重试') })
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
