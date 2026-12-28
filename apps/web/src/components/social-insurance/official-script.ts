// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { apiOrThrow as api } from '@/lib/api'

interface StepLike {
  type: string
  url?: string
  selector?: string
  text?: string
  texts?: string[]
  groupText?: string
  urlPattern?: string
  label?: string
  value?: string
  name?: string
  ms?: number
  timeoutMs?: number
  expect?: string
  optional?: boolean
  index?: number
  commit?: boolean
}

type TFunc = (key: string, values?: Record<string, string | number>) => string

/** 把每一步翻成一句人话，界面里不出现英文字段名 */
export function describeStep(step: StepLike, index: number, t: TFunc): string {
  const nth = t('nth', { n: index + 1 })
  const texts = (step.texts ?? []).join(' / ')
  const suffix = (key: string, values?: Record<string, string | number>) => `${nth}：${t(key, values)}`
  switch (step.type) {
    case 'goto': return suffix('openUrl', { url: step.url ?? t('officialPage') })
    case 'waitFor': return suffix('waitLoad')
    case 'click': return suffix('clickButton')
    case 'clickText': return suffix('clickText', { text: step.text ?? '' })
    case 'clickAnyText': return suffix('clickAny', { texts })
    case 'clickInGroup': return suffix('clickInGroup', { group: step.groupText ?? '', text: step.text ?? '' })
    case 'switchTab': return suffix('switchTab')
    case 'type': return suffix('typeInput')
    case 'typeByLabel': return suffix('typeLabel', { label: step.label ?? '' })
    case 'typeOptionalByLabel': return suffix('typeOptional', { label: step.label ?? '' })
    case 'selectByLabel': return suffix('selectLabel', { label: step.label ?? '' })
    case 'selectOptionalByLabel': return suffix('selectOptional', { label: step.label ?? '' })
    case 'checkRowByText': return suffix('checkRow', { text: step.text ?? '' })
    case 'uploadFile': return suffix('upload', { index: (step.index ?? 0) + 1 })
    case 'waitForAnyText': return suffix('waitAny', { texts })
    case 'assertAnyText': return suffix('assertAny', { texts })
    case 'extract': {
      const known = step.name === 'officialRef' ? t('captureRef') : step.name === 'summary' ? t('captureSummary') : step.name === 'certificateUrl' ? t('captureCert') : t('officialResult')
      return suffix('extract', { label: known })
    }
    case 'assertText': return suffix('assertText', { text: step.expect ?? '' })
    case 'sleep': return suffix('sleep', { seconds: Math.round((step.ms ?? 0) / 100) / 10 })
    case 'fetchFile': return suffix('fetchFile')
    default: return `${nth}：${step.type}`
  }
}

export interface ScriptState {
  calibrated: boolean
  steps: StepLike[]
  note: string | null
  version: number
}

/**
 * 官方代办步骤脚本状态与动作（个人/单位社保官方代办面板共用）。
 * 读取步骤、预检并标记校准、手动标记校准、收起清理全部收在这里，
 * 两个面板只保留各自的业务取数，不再各抄一份脚本状态机。
 */
export function useOfficialScript(
  apiBase: string,
  reload: () => Promise<void>,
  setBusyKey: (key: string | null) => void,
) {
  const t = useTranslations('socialInsuranceScript')
  const [scriptFor, setScriptFor] = React.useState<string | null>(null)
  const [scriptLabel, setScriptLabel] = React.useState('')
  const [scriptJobId, setScriptJobId] = React.useState<string | null>(null)
  const [script, setScript] = React.useState<ScriptState | null>(null)
  const [scriptLoading, setScriptLoading] = React.useState(false)
  const [confirmed, setConfirmed] = React.useState(false)
  const [preflightLines, setPreflightLines] = React.useState<string[]>([])

  const loadScript = async (jobType: string, label: string, jobId: string) => {
    setScriptFor(jobType)
    setScriptLabel(label)
    setScriptJobId(jobId)
    setConfirmed(false)
    setPreflightLines([])
    setScript(null)
    setScriptLoading(true)
    try {
      const res = await api<{ jobType: string; script: ScriptState }>(
        `${apiBase}/scripts/${jobType}`,
      )
      setScript(res.script)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('readFail')))
    } finally {
      setScriptLoading(false)
    }
  }

  const preflightAndCalibrate = async () => {
    if (!scriptFor || !script || !scriptJobId) return
    setBusyKey(`preflight:${scriptJobId}`)
    setPreflightLines([])
    try {
      const res = await api<{
        ok: boolean
        logLines: string[]
        stoppedBeforeCommit: { index: number; text: string } | null
      }>(`${apiBase}/jobs/${scriptJobId}/preflight`, { method: 'POST' })
      setPreflightLines(res.logLines)
      await api(`${apiBase}/scripts/${scriptFor}`, {
        method: 'PUT',
        body: JSON.stringify({ steps: script.steps, note: script.note }),
      })
      toast.success(
        res.stoppedBeforeCommit
          ? t('preflightOkBefore', { step: res.stoppedBeforeCommit.index + 1 })
          : t('preflightOk'),
      )
      await reload()
      const latest = await api<{ jobType: string; script: ScriptState }>(
        `${apiBase}/scripts/${scriptFor}`,
      )
      setScript(latest.script)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('preflightFail')))
    } finally {
      setBusyKey(null)
    }
  }

  const closeScript = () => {
    setScriptFor(null)
    setScript(null)
    setScriptJobId(null)
    setPreflightLines([])
    setConfirmed(false)
  }

  /**
   * 未校准的步骤脚本先在官方页面预检（停在提交前，不发送业务申请），通过后保存为已校准。
   * 已校准直接返回 false；本次做了预检校准返回 true（提示文案由各面板按自己的命名空间给出）。
   */
  const ensureCalibrated = async (jobType: string, jobId: string): Promise<boolean> => {
    const res = await api<{ script: ScriptState }>(`${apiBase}/scripts/${jobType}`)
    if (res.script.calibrated) return false
    await api<{ ok: boolean; logLines: string[] }>(`${apiBase}/jobs/${jobId}/preflight`, {
      method: 'POST',
    })
    await api(`${apiBase}/scripts/${jobType}`, {
      method: 'PUT',
      body: JSON.stringify({ steps: res.script.steps, note: res.script.note }),
    })
    return true
  }

  const markCalibrated = async () => {
    if (!scriptFor || !script) return
    if (!confirmed) {
      toast.error(t('confirmFirst'))
      return
    }
    try {
      await api(`${apiBase}/scripts/${scriptFor}`, {
        method: 'PUT',
        body: JSON.stringify({ steps: script.steps, note: script.note }),
      })
      toast.success(t('marked'))
      closeScript()
      await reload()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFail')))
    }
  }

  return {
    scriptFor,
    scriptLabel,
    scriptJobId,
    script,
    scriptLoading,
    confirmed,
    setConfirmed,
    preflightLines,
    loadScript,
    preflightAndCalibrate,
    markCalibrated,
    ensureCalibrated,
    closeScript,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠