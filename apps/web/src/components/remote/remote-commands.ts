// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { fetchApi } from '@/lib/api'

/**
 * 远程终端常用命令(2026-12-09 立)。
 *
 * 解决什么:快捷命令条原来是写死的五条 —— 而"我每天真正要跑的那几条"(拉代码、
 * 重启某个服务、看某个日志)每个人都不一样。这里把命令变成账号级的收藏:
 * 一键执行、跨设备带着走,比"每次手敲"和"去翻聊天记录找命令"都省事。
 *
 * 存储:服务端 `user_preferences.group='remote_commands'`。
 * 内置命令不入库(前端常量兜底),所以新账号第一次进来就有得点,不用先配置。
 */
export interface RemoteCommand {
  id: string
  label: string
  command: string
  /** 危险动作(重启/关机):按钮标红,执行前再问一句 */
  danger?: boolean
}

export interface QuickCommand extends RemoteCommand {
  /** true = 内置兜底命令,不可删除 */
  builtin?: boolean
}

/**
 * 内置命令。选取标准:每一条都是"连上就会想知道"的机器状态,
 * 全部只读,不会因为误点改变服务器状态(唯一的写动作是重启,单独标 danger)。
 */
export type BuiltinCommandLabelKey =
  | 'cmdHostname'
  | 'cmdDisk'
  | 'cmdMemory'
  | 'cmdServices'
  | 'cmdReboot'

export interface BuiltinCommand {
  id: string
  labelKey: BuiltinCommandLabelKey
  command: string
  danger?: boolean
}

export const BUILTIN_COMMANDS: BuiltinCommand[] = [
  { id: 'builtin-hostname', labelKey: 'cmdHostname', command: 'hostname' },
  {
    id: 'builtin-disk',
    labelKey: 'cmdDisk',
    // 直接写 PowerShell 脚本：由被控端 host.py 统一选 pwsh 7 解释器，不再硬编码旧版 powershell。
    command: "Get-PSDrive -PSProvider FileSystem | Select-Object Name,Used,Free",
  },
  {
    id: 'builtin-memory',
    labelKey: 'cmdMemory',
    command:
      "$os=Get-CimInstance Win32_OperatingSystem; '{0:N1} GB 可用 / {1:N1} GB 总共' -f ($os.FreePhysicalMemory/1MB),($os.TotalVisibleMemorySize/1MB)",
  },
  {
    id: 'builtin-services',
    labelKey: 'cmdServices',
    command:
      "Get-Service | Where-Object Status -eq 'Running' | Select-Object -First 15 Name,DisplayName",
  },
  {
    id: 'builtin-reboot',
    labelKey: 'cmdReboot',
    command: 'shutdown /r /t 0',
    danger: true,
  },
]

function newCommandId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function sanitize(input: unknown): RemoteCommand[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const out: RemoteCommand[] = []
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const label = typeof r.label === 'string' ? r.label.trim() : ''
    const command = typeof r.command === 'string' ? r.command.trim() : ''
    const id = typeof r.id === 'string' && r.id ? r.id : newCommandId()
    if (!label || !command || seen.has(id)) continue
    if (command.includes('\n')) continue
    seen.add(id)
    out.push({ id, label, command, danger: r.danger === true })
  }
  return out
}

export interface UseRemoteCommandsResult {
  /** 自定义在前、内置在后:用户自己收的几条永远排最前 */
  commands: QuickCommand[]
  custom: RemoteCommand[]
  loading: boolean
  error: string | null
  upsertCommand: (input: {
    id?: string
    label: string
    command: string
    danger?: boolean
  }) => Promise<RemoteCommand | null>
  removeCommand: (id: string) => Promise<void>
  refresh: () => Promise<void>
}

export function useRemoteCommands(userId: string | null): UseRemoteCommandsResult {
  const t = useTranslations('remote')
  const tRef = React.useRef(t)
  tRef.current = t
  const [custom, setCustom] = React.useState<RemoteCommand[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async (): Promise<void> => {
    if (!userId) {
      setCustom([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await fetchApi<{ commands: RemoteCommand[] }>('/remote/commands')
      if (!result.success) {
        setError(result.error)
        return
      }
      setCustom(sanitize(result.data.commands))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [userId])

  React.useEffect(() => {
    void load()
  }, [load])

  const upsertCommand = React.useCallback(
    async (input: { id?: string; label: string; command: string; danger?: boolean }) => {
      const label = input.label.trim()
      const command = input.command.trim()
      if (!label || !command) {
        setError(tRef.current('cmdLabelMissing'))
        return null
      }
      const record: RemoteCommand = {
        id: input.id ?? newCommandId(),
        label,
        command,
        danger: input.danger === true,
      }
      // 先落本地内存,再上云:网络慢也不影响这一次点
      setCustom((prev) => {
        const idx = prev.findIndex((c) => c.id === record.id)
        return idx >= 0 ? prev.map((c, i) => (i === idx ? record : c)) : [...prev, record]
      })
      const result = await fetchApi(`/remote/commands/${encodeURIComponent(record.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          label: record.label,
          command: record.command,
          danger: record.danger,
        }),
      })
      if (!result.success) {
        setError(tRef.current('cloudSaveFailed', { error: result.error }) as string)
      }
      return record
    },
    [],
  )

  const removeCommand = React.useCallback(async (id: string): Promise<void> => {
    setCustom((prev) => prev.filter((c) => c.id !== id))
    const result = await fetchApi(`/remote/commands/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    if (!result.success) setError(tRef.current('cloudDeleteFailed', { error: result.error }))
  }, [])

  const commands = React.useMemo<QuickCommand[]>(
    () => [
      ...custom.map((c) => ({ ...c, builtin: false })),
      ...BUILTIN_COMMANDS.map((c) => ({
        id: c.id,
        label: t(c.labelKey),
        command: c.command,
        ...(c.danger ? { danger: true } : {}),
        builtin: true,
      })),
    ],
    [custom, t],
  )

  return { commands, custom, loading, error, upsertCommand, removeCommand, refresh: load }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
