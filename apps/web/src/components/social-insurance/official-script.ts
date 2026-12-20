// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { apiOrThrow as api } from '@/lib/api'

export interface StepLike {
  type: string
  url?: string
  selector?: string
  text?: string
  texts?: string[]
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
      toast.error(err instanceof Error ? err.message : '读取步骤脚本失败')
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
          ? `预检通过：已核对到第 ${res.stoppedBeforeCommit.index + 1} 步提交前，未发送业务申请；已标记校准`
          : '预检通过：页面步骤已核对；已标记校准',
      )
      await reload()
      const latest = await api<{ jobType: string; script: ScriptState }>(
        `${apiBase}/scripts/${scriptFor}`,
      )
      setScript(latest.script)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '官方页面预检未通过')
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

  const markCalibrated = async () => {
    if (!scriptFor || !script) return
    if (!confirmed) {
      toast.error('请先勾选“已在官方页面完整走通并核对”，再标记校准')
      return
    }
    try {
      await api(`${apiBase}/scripts/${scriptFor}`, {
        method: 'PUT',
        body: JSON.stringify({ steps: script.steps, note: script.note }),
      })
      toast.success('步骤已标记为校准，之后可直接执行')
      closeScript()
      await reload()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存校准失败')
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
    closeScript,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
