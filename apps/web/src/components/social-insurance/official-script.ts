// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import { apiOrThrow as api } from '@/lib/api'

interface StepLike {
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

const CAPTURE_LABELS: Record<string, string> = {
  officialRef: '官方编号',
  summary: '页面摘要',
  certificateUrl: '凭据下载地址',
}

/** 把每一步翻成一句人话，界面里不出现英文字段名 */
export function describeStep(step: StepLike, index: number): string {
  const nth = `第 ${index + 1} 步`
  switch (step.type) {
    case 'goto':
      return `${nth}：打开 ${step.url ?? '官方页面'}`
    case 'waitFor':
      return `${nth}：等待页面加载出要办的内容`
    case 'click':
      return `${nth}：点击页面上的指定按钮`
    case 'clickText':
      return `${nth}：点击「${step.text ?? ''}」`
    case 'clickAnyText':
      return `${nth}：点击「${(step.texts ?? []).join(' / ')}」中的可用按钮`
    case 'type':
      return `${nth}：填写指定输入框`
    case 'typeByLabel':
      return `${nth}：在「${step.label ?? ''}」处填写`
    case 'typeOptionalByLabel':
      return `${nth}：在「${step.label ?? ''}」处补充填写（有则填）`
    case 'selectByLabel':
      return `${nth}：在「${step.label ?? ''}」处选择官方选项`
    case 'selectOptionalByLabel':
      return `${nth}：在「${step.label ?? ''}」处选择官方选项（有则选）`
    case 'checkRowByText':
      return `${nth}：勾选参保记录「${step.text ?? ''}」`
    case 'uploadFile':
      return `${nth}：上传参保材料（第 ${(step.index ?? 0) + 1} 份，有则传）`
    case 'waitForAnyText':
      return `${nth}：等待页面出现「${(step.texts ?? []).join(' / ')}」之一`
    case 'assertAnyText':
      return `${nth}：核对页面出现「${(step.texts ?? []).join(' / ')}」之一`
    case 'extract':
      return `${nth}：读取${CAPTURE_LABELS[step.name ?? ''] ?? '页面上的官方结果'}`
    case 'assertText':
      return `${nth}：核对页面出现「${step.expect ?? ''}」`
    case 'sleep':
      return `${nth}：等待页面响应（${Math.round((step.ms ?? 0) / 100) / 10} 秒）`
    case 'fetchFile':
      return `${nth}：取回官方凭据文件`
    default:
      return `${nth}：${step.type}`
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
      toast.error(errorMessageOr(err, '读取步骤脚本失败'))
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
      toast.error(errorMessageOr(err, '官方页面预检未通过'))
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
      toast.error(errorMessageOr(err, '保存校准失败'))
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
