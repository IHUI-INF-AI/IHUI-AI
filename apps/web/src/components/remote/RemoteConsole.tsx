// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 列表行/内联动作按钮统一经 @ihui/ui-react 的 Button（bare + auto 档保留原紧凑几何）。

'use client'

import { Button } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import {
  Activity,
  Command,
  HardDrive,
  Plus,
  Power,
  RefreshCw,
  Server,
  Shield,
  Unplug,
  Zap,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useTerminalSession } from '@/hooks/use-terminal-session'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useRemoteHosts, type RemoteHost } from './remote-hosts'
import { useRemoteCommands, type QuickCommand } from './remote-commands'
import { RemoteEmptyState } from './RemoteEmptyState'
import type { ChannelState, ProbeState, SuggestState } from './remote-types'
import { RemoteChannelBar, StatusDot, describeAgo } from './RemoteChannelBar'
import { useRemoteAccess } from './use-remote-access'
import { Tooltip } from '@/components/feedback'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { toast } from '@/components/common/Toaster'
import type { TuneupState } from './RemoteTuneupPanel'

/** 终端画布、主机表单、命令管理与体检浮层均按需加载，首屏不再携带这些重模块代码。 */
const TerminalViewport = dynamic(
  () => import('@/components/ide/terminal-panel/TerminalViewport').then((m) => m.TerminalViewport),
  { ssr: false },
)
const RemoteHostForm = dynamic(() => import('./RemoteHostForm').then((m) => m.RemoteHostForm), {
  ssr: false,
})
const RemoteCommandsPanel = dynamic(
  () => import('./RemoteCommandsPanel').then((m) => m.RemoteCommandsPanel),
  { ssr: false },
)
const RemoteTuneupPanel = dynamic(
  () => import('./RemoteTuneupPanel').then((m) => m.RemoteTuneupPanel),
  { ssr: false },
)

/**
 * 远程终端控制台(2026-12-08 立,2026-12-09 升级为「配一次、任何设备一键连」)。
 *
 * 与前版的差别:
 *   - 主机库从浏览器 localStorage 搬到服务端(user_preferences group=remote_hosts),
 *     换设备/清缓存仍在;页面顶部标明当前是"云端主机库"还是"降级状态"。
 *   - 顶部常显通道状态灯:直连本机 SSH 隧道端口(/remote/channel 轮询),离线时可一键修复。
 *   - 主机卡片可"测"一次真连(/remote/probe):返回握手耗时与主机名,离线原因当场给。
 *   - 连上后一排快捷命令(主机名/磁盘/内存/运行中服务/重启),不用每次手打。
 *   - 断线不再只有"转圈":顶部给明确原因,并提供重连按钮(底层 WS 仍自动续连)。
 *
 * 数据流:createSession({ ssh }) → POST /api/terminal/sessions(服务端 ssh2)→ TerminalViewport。
 * 快捷命令另开一条只写 WS(后端 PTY 广播给所有连接,不会干扰 TerminalViewport 的读流)。
 */

/** 被控端体检项与结果形状定义在 RemoteTuneupPanel 里,这里只消费 */

/**
 * 把 ssh2/网络层的英文报错翻成人话 + 下一步怎么做。
 * 用户不认英文缩写,这些错误必须给出"点哪里/改哪里",而不是甩一段 stack。
 */
type HumanizeKey =
  'errRefused' | 'errAuth' | 'errTimeout' | 'errKeyFile' | 'errDns' | 'errSsh2Missing'

function humanizeError(
  raw: string | null | undefined,
  translate: (key: HumanizeKey) => string,
): string | null {
  if (!raw) return null
  if (/ECONNREFUSED|connect ECONNREFUSED/i.test(raw)) return translate('errRefused')
  if (
    /All configured authentication methods failed|Authentication failed|authentication methods/i.test(
      raw,
    )
  )
    return translate('errAuth')
  if (/Timed out|handshake|ETIMEDOUT/i.test(raw)) return translate('errTimeout')
  if (/\u79c1\u94a5\u6587\u4ef6\u8bfb\u53d6\u5931\u8d25|ENOENT/i.test(raw))
    return translate('errKeyFile')
  if (/getaddrinfo|ENOTFOUND|EAI_AGAIN/i.test(raw)) return translate('errDns')
  if (/ssh2_not_installed/i.test(raw)) return translate('errSsh2Missing')
  return raw
}

/**
 * 内置命令的图标。自定义命令统一用同一个图标 —— 让用户为一条命令挑图标
 * 是把配置负担转嫁给使用者,不值得。
 */
const COMMAND_ICON_BY_ID: Record<string, React.ReactNode> = {
  'builtin-hostname': <Server className="h-3.5 w-3.5" />,
  'builtin-disk': <HardDrive className="h-3.5 w-3.5" />,
  'builtin-memory': <Activity className="h-3.5 w-3.5" />,
  'builtin-services': <Zap className="h-3.5 w-3.5" />,
  'builtin-reboot': <Power className="h-3.5 w-3.5" />,
}

export function RemoteConsole() {
  const t = useTranslations('remote')
  const tRef = React.useRef(t)
  tRef.current = t
  const translateError = React.useCallback((key: HumanizeKey) => tRef.current(key), [])
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const {
    hosts,
    loading: hostsLoading,
    error: hostsError,
    serverBacked,
    upsertHost,
    removeHost,
    refresh,
    createDraft,
  } = useRemoteHosts(userId)
  const { createSession, closeSession, error, loading } = useTerminalSession()
  const { connectWS } = useTerminalSession()

  const [draft, setDraft] = React.useState<RemoteHost | null>(null)
  const [sessionId, setSessionId] = React.useState<string | null>(null)
  const [activeHost, setActiveHost] = React.useState<RemoteHost | null>(null)
  const [fontSize, setFontSize] = React.useState(13)
  const [busy, setBusy] = React.useState(false)
  const [localError, setLocalError] = React.useState<string | null>(null)
  const [channel, setChannel] = React.useState<ChannelState | null>(null)
  const [channelBusy, setChannelBusy] = React.useState(false)
  const [probes, setProbes] = React.useState<Record<string, ProbeState>>({})
  const [suggest, setSuggest] = React.useState<SuggestState | null>(null)
  /** 被控端体检:连上后随时可查,浮层展示,不占终端地方 */
  const [tuneupOpen, setTuneupOpen] = React.useState(false)
  const [tuneup, setTuneup] = React.useState<TuneupState | null>(null)
  const [tuneupLoading, setTuneupLoading] = React.useState(false)
  const [tuneupApplying, setTuneupApplying] = React.useState(false)
  const [tuneupError, setTuneupError] = React.useState<string | null>(null)
  /** 体检对应的那台主机:卡片上的「体检」按钮不必先连上,所以单独记一份 */
  const [tuneupHost, setTuneupHost] = React.useState<RemoteHost | null>(null)
  const {
    commands: quickCommands,
    custom: customCommands,
    upsertCommand,
    removeCommand,
  } = useRemoteCommands(userId)
  /** 常用命令管理面板:只有打开时才显示新增表单,平时不占地方 */
  const [cmdPanelOpen, setCmdPanelOpen] = React.useState(false)
  /** 删除主机的两段确认:点一次记住 id,再点一次才真的删(不用原生弹窗) */
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null)
  /** 危险命令的两段确认 */
  const [pendingCommandId, setPendingCommandId] = React.useState<string | null>(null)

  /** 快捷命令的写入通道(只 send,不读) */
  const sendRef = React.useRef<ReturnType<typeof connectWS> | null>(null)

  const patch = (p: Partial<RemoteHost>) => setDraft((d) => (d ? { ...d, ...p } : d))

  const checkChannel = React.useCallback(async () => {
    setChannelBusy(true)
    try {
      const result = await fetchApi<ChannelState>('/remote/channel')
      if (result.success) setChannel(result.data)
      else
        setChannel({
          online: false,
          latencyMs: null,
          port: 0,
          error: result.error,
          checkedAt: new Date().toISOString(),
        })
    } catch (e) {
      setChannel({
        online: false,
        latencyMs: null,
        port: 0,
        error: toUserFriendlyMessage(e),
        checkedAt: new Date().toISOString(),
      })
    } finally {
      setChannelBusy(false)
    }
  }, [])

  // 账号级开通状态:见 use-remote-access.ts(fail-closed:未确认开通前不渲染主机区、不探通道、不发连接)
  const {
    access,
    checked: accessChecked,
    error: accessError,
    retry: retryAccess,
  } = useRemoteAccess(userId)

  // 未确认开通前不探测通道:既不向未开通账号暴露运维面,也避免 502 窗口里的无效请求
  React.useEffect(() => {
    if (!accessChecked || !access?.enabled) return
    void checkChannel()
    const timer = setInterval(() => void checkChannel(), 15000)
    return () => clearInterval(timer)
  }, [checkChannel, accessChecked, access?.enabled])

  // 主机库为空时问一次本机能用的配置:目的是让第一次进来的人不用填表也能连
  React.useEffect(() => {
    if (!accessChecked || !access?.enabled) return
    if (hostsLoading || hosts.length > 0 || !userId) return
    let cancelled = false
    void (async () => {
      try {
        const result = await fetchApi<SuggestState>('/remote/suggest')
        if (!cancelled && result.success) setSuggest(result.data)
      } catch {
        /* 建议拿不到不影响手动新建 */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [hosts.length, hostsLoading, userId, accessChecked, access?.enabled])

  const repairChannel = async () => {
    setChannelBusy(true)
    try {
      const result = await fetchApi<{
        online: boolean
        error?: string | null
        triggerDetail?: string
      }>('/remote/channel/repair', { method: 'POST' })
      if (result.success && result.data.online) {
        toast(tRef.current('tunnelRestored'))
      } else {
        toast(tRef.current('tunnelRepairFailed'))
      }
      await checkChannel()
    } finally {
      setChannelBusy(false)
    }
  }

  /** 真连探测一台主机(取握手耗时 + 主机名) */
  const probeHost = React.useCallback(async (h: RemoteHost): Promise<ProbeState> => {
    setProbes((p) => ({
      ...p,
      [h.id]: { ok: false, at: Date.now(), error: tRef.current('probing') },
    }))
    const result = await fetchApi<ProbeState>('/remote/probe', {
      method: 'POST',
      body: JSON.stringify({
        host: h.host,
        port: h.port,
        username: h.username,
        ...(h.privateKeyPath ? { privateKeyPath: h.privateKeyPath } : {}),
        ...(h.authMethod === 'password' && h.password ? { password: h.password } : {}),
        ...(h.authMethod === 'privateKey' && h.privateKey
          ? { privateKey: h.privateKey, ...(h.passphrase ? { passphrase: h.passphrase } : {}) }
          : {}),
      }),
    })
    const state: ProbeState = result.success
      ? { ...result.data, at: Date.now() }
      : { ok: false, error: result.error, at: Date.now() }
    setProbes((p) => ({ ...p, [h.id]: state }))
    return state
  }, [])

  /** 体检/优化与真连探测共用同一套连接参数 */
  const sshParamsOf = (h: RemoteHost) => ({
    host: h.host,
    port: h.port,
    username: h.username,
    ...(h.privateKeyPath ? { privateKeyPath: h.privateKeyPath } : {}),
    ...(h.authMethod === 'password' && h.password ? { password: h.password } : {}),
    ...(h.authMethod === 'privateKey' && h.privateKey
      ? { privateKey: h.privateKey, ...(h.passphrase ? { passphrase: h.passphrase } : {}) }
      : {}),
  })

  /** 被控端体检:只读,不改远端任何设置。silent = 连上后顺手记一次,不弹面板 */
  const runTuneup = async (
    h: RemoteHost,
    opts: { silent?: boolean } = {},
  ): Promise<TuneupState | null> => {
    if (!opts.silent) {
      setTuneupHost(h)
      setTuneupOpen(true)
      setTuneupLoading(true)
    }
    setTuneupError(null)
    const result = await fetchApi<TuneupState>('/remote/tuneup', {
      method: 'POST',
      body: JSON.stringify(sshParamsOf(h)),
    })
    if (!opts.silent) setTuneupLoading(false)
    if (!result.success) {
      if (!opts.silent) {
        setTuneup(null)
        setTuneupError(humanizeError(result.error, translateError) ?? tRef.current('tuneupFailed'))
      }
      return null
    }
    if (!opts.silent) setTuneup(result.data)
    return result.data
  }

  /** 一键优化:只改编码/提示符/快速编辑三项,改完立刻复检 */
  const applyTuneup = async () => {
    const target = tuneupHost ?? activeHost
    if (!target) return
    setTuneupApplying(true)
    setTuneupError(null)
    const result = await fetchApi<{ applied: string[] }>('/remote/tuneup/apply', {
      method: 'POST',
      body: JSON.stringify(sshParamsOf(target)),
    })
    setTuneupApplying(false)
    if (!result.success) {
      setTuneupError(humanizeError(result.error, translateError) ?? tRef.current('optimizeFailed'))
      return
    }
    toast(tRef.current('appliedCount', { count: result.data.applied.length }))
    await runTuneup(target)
  }

  const connect = async (h: RemoteHost) => {
    // fail-closed:权限没确认(含接口 502/超时)一律不发起连接
    if (!accessChecked || !access?.enabled) {
      setLocalError(tRef.current('accessNotEnabledConnect'))
      return
    }
    if (!h.host || !h.username) {
      setLocalError(tRef.current('hostUserRequired'))
      return
    }
    setBusy(true)
    setLocalError(null)
    const session = await createSession({
      cols: 120,
      rows: 30,
      ssh: {
        host: h.host,
        port: h.port,
        username: h.username,
        // 服务端据此决定是否在 shell 建立后自动 chcp 65001(Windows 中文乱码治理)
        remoteOs: h.os ?? 'windows',
        ...(h.authMethod === 'password'
          ? { password: h.password }
          : h.authMethod === 'keyPath'
            ? { privateKeyPath: h.privateKeyPath }
            : { privateKey: h.privateKey, ...(h.passphrase ? { passphrase: h.passphrase } : {}) }),
      },
    })
    setBusy(false)
    if (session) {
      setSessionId(session.id)
      setActiveHost(h)
      // 记一次"最近连上":下次打开页面这台排最前面(服务端存,换设备顺序也对)
      void upsertHost({ ...h, lastConnectedAt: Date.now() })
      sendRef.current?.close()
      sendRef.current = connectWS(session.id, {})
      void probeHost(h)
      // 连上顺手记一次体检结论(静默,不弹面板):卡片直接显示"全绿 / N 项待修"
      void (async () => {
        const t = await runTuneup(h, { silent: true })
        if (!t) return
        const warn = t.items.filter((i) => i.level !== 'ok').length
        const at = Date.now()
        await upsertHost({ ...h, lastConnectedAt: at, lastTuneup: { at, warn } })
      })()
    }
  }

  /** 一键采用本机检测到的配置:入库 + 立刻连(傻瓜式的核心一步) */
  const addSuggestionAndConnect = async () => {
    const s = suggest?.suggestion
    if (!s) return
    setLocalError(null)
    await upsertHost(s)
    await connect(s)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft) return
    if (!draft.host.trim() || !draft.username.trim()) {
      setLocalError(tRef.current('hostUserRequired'))
      return
    }
    if (draft.authMethod === 'keyPath' && !draft.privateKeyPath?.trim()) {
      setLocalError(tRef.current('keyPathRequired'))
      return
    }
    const normalized: RemoteHost = {
      ...draft,
      host: draft.host.trim(),
      username: draft.username.trim(),
      name: draft.name.trim() || `${draft.username.trim()}@${draft.host.trim()}`,
      ...(draft.privateKeyPath ? { privateKeyPath: draft.privateKeyPath.trim() } : {}),
    }
    setDraft(null)
    await upsertHost(normalized)
    await connect(normalized)
  }

  const disconnect = () => {
    if (sessionId) void closeSession(sessionId)
    sendRef.current?.close()
    sendRef.current = null
    setSessionId(null)
    setActiveHost(null)
  }

  const reconnect = async () => {
    const h = activeHost
    disconnect()
    if (h) await connect(h)
  }

  const runQuick = (cmd: QuickCommand) => {
    // 危险命令(重启/关机)先要一次"再点一下":误点一次的代价是整台服务器重启
    if (cmd.danger && pendingCommandId !== cmd.id) {
      setPendingCommandId(cmd.id)
      toast(tRef.current('dangerousCommandConfirm', { label: cmd.label }))
      window.setTimeout(() => setPendingCommandId((cur) => (cur === cmd.id ? null : cur)), 4000)
      return
    }
    setPendingCommandId(null)

    const handle = sendRef.current
    if (!handle) {
      toast(tRef.current('terminalNotConnected'))
      return
    }
    const payload = { type: 'input', data: `${cmd.command}\r` }
    const label = tRef.current('commandSent', { label: cmd.label })
    if (handle.readyState === WebSocket.OPEN) {
      handle.send(payload)
      toast(label)
      return
    }
    // 刚点完连接那几秒,第二条写通道可能还在握手中。这时直接 send 会被静默丢掉
    // (实测连上后立刻点「主机名」命令没反应,等几秒再点就正常)。改成等通道打开再发。
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      if (handle.readyState === WebSocket.OPEN) {
        handle.send(payload)
        toast(label)
        clearInterval(timer)
      } else if (tries >= 32) {
        clearInterval(timer)
        toast(tRef.current('channelNotReady'))
      }
    }, 250)
  }

  /** 保存一条自定义命令:成功后只提示,面板由组件自己清空(方便连续加几条) */
  const saveCommand = async (input: { label: string; command: string; danger: boolean }) => {
    const saved = await upsertCommand(input)
    if (saved) toast(tRef.current('commandSaved', { label: saved.label }))
    return saved
  }

  const activeProbe = activeHost ? probes[activeHost.id] : undefined
  /** 常用的排前面:最近连过的那台永远在第一位,不用每次在一堆主机里找 */
  const sortedHosts = React.useMemo(
    () => [...hosts].sort((a, b) => (b.lastConnectedAt ?? 0) - (a.lastConnectedAt ?? 0)),
    [hosts],
  )

  return (
    <div className="flex h-full flex-col gap-2">
      {!accessChecked && (
        <div className="font-[weight:inherit] rounded-lg bg-amber-500/10 px-3 py-2 text-label leading-5 text-amber-700">
          {accessError ? (
            <>
              {t('accessReadFailedWarning', { error: accessError })}
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={retryAccess}
                className="ml-1 text-inherit underline underline-offset-2 hover:text-amber-900"
              >
                {t('retry')}
              </Button>
            </>
          ) : (
            t('accessChecking')
          )}
        </div>
      )}

      {accessChecked && access?.enabled && (
        <RemoteChannelBar
          channel={channel}
          busy={channelBusy}
          serverBacked={serverBacked}
          hostsError={hostsError}
          onRefresh={() => void checkChannel()}
          onRepair={() => void repairChannel()}
        />
      )}

      {accessChecked && access && !access.enabled && (
        <div className="font-[weight:inherit] rounded-lg bg-amber-500/10 px-3 py-2 text-label leading-5 text-amber-700">
          {t('accessDisabledNotice')}
        </div>
      )}

      {accessChecked && access?.enabled ? (
        <div className="flex min-h-0 flex-1 gap-3">
          <aside className="flex w-[min(18.75rem,51%)] min-w-0 shrink-0 flex-col rounded-lg bg-card">
            <div className="flex items-center justify-between px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-muted-foreground" />
                <span className="text-body font-medium text-foreground">{t('hosts')}</span>
                <span className="font-[weight:inherit] text-label text-muted-foreground">
                  {hosts.length}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <Button
                  variant="bare"
                  size="icon-2xs"
                  type="button"
                  onClick={() => void refresh()}
                  className="flex text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label={t('refreshHostsAria')}
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', hostsLoading && 'animate-spin')} />
                </Button>
                <Button
                  variant="bare"
                  size="icon-2xs"
                  type="button"
                  onClick={() => {
                    setLocalError(null)
                    setDraft(createDraft())
                  }}
                  className="flex text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label={t('newRemoteAria')}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-2 pb-2">
              {hosts.length === 0 && !hostsLoading && (
                <div className="font-[weight:inherit] rounded-lg bg-muted/40 px-3 py-6 text-center text-label leading-5 text-muted-foreground">
                  {t('noHosts')}
                  <br />
                  {t('noHostsHint')}
                </div>
              )}
              {sortedHosts.map((h) => {
                const probe = probes[h.id]
                const isActive = typeof sessionId === 'string' && activeHost?.id === h.id
                return (
                  <div
                    key={h.id}
                    className={cn(
                      'group rounded-lg border border-transparent px-2.5 py-2 transition-colors',
                      isActive ? 'border-line-divider bg-accent' : 'hover:bg-accent/60',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5">
                        <StatusDot
                          tone={
                            isActive
                              ? 'online'
                              : probe
                                ? probe.ok
                                  ? 'online'
                                  : probe.error === t('probing')
                                    ? 'busy'
                                    : 'offline'
                                : 'idle'
                          }
                        />
                      </div>
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        className="flex min-w-0 flex-1 flex-col items-stretch justify-start gap-0 p-0 text-left"
                        onClick={() => void connect(h)}
                        disabled={busy}
                      >
                        <span className="font-[weight:inherit] block w-full truncate text-body text-foreground">
                          {h.name || `${h.username}@${h.host}`}
                        </span>
                        <span className="font-[weight:inherit] block w-full truncate text-label text-muted-foreground">
                          {h.username}@{h.host}:{h.port}
                          {probe?.ok && typeof probe.latencyMs === 'number'
                            ? ` · ${probe.latencyMs}ms`
                            : ''}
                          {probe && !probe.ok && probe.error && probe.error !== t('probing')
                            ? ` · ${probe.error}`
                            : ''}
                        </span>
                        {h.note && (
                          <span className="mt-0.5 block w-full truncate text-size-caption text-muted-foreground">
                            {h.note}
                          </span>
                        )}
                        {h.lastConnectedAt ? (
                          <span className="mt-0.5 block w-full truncate text-size-caption text-muted-foreground/70">
                            {describeAgo(h.lastConnectedAt, (key, values) => t(key, values))}
                          </span>
                        ) : null}
                        {h.lastTuneup ? (
                          <span
                            className={cn(
                              'mt-0.5 block w-full truncate text-size-caption',
                              h.lastTuneup.warn > 0 ? 'text-amber-600' : 'text-muted-foreground/70',
                            )}
                          >
                            {t('lastTuneup')}
                            {h.lastTuneup.warn > 0
                              ? t('tuneupWarn', { count: h.lastTuneup.warn })
                              : t('tuneupAllOk')}{' '}
                            ·{describeAgo(h.lastTuneup.at, (key, values) => t(key, values))}
                          </span>
                        ) : null}
                      </Button>
                    </div>
                    <div className="mt-1 flex items-center gap-1 pl-4">
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        onClick={() => void probeHost(h)}
                        className="px-1.5 py-0.5 text-size-caption text-muted-foreground hover:bg-background hover:text-foreground"
                      >
                        {t('probe')}
                      </Button>
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        onClick={() => void runTuneup(h)}
                        className="px-1.5 py-0.5 text-size-caption text-muted-foreground hover:bg-background hover:text-foreground"
                      >
                        {t('tuneup')}
                      </Button>
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        onClick={() => {
                          setLocalError(null)
                          setDraft({ ...h })
                        }}
                        className="px-1.5 py-0.5 text-size-caption text-muted-foreground hover:bg-background hover:text-foreground"
                      >
                        {t('edit')}
                      </Button>
                      <RowDeleteButton
                        variant="bare"
                        size="icon-3xs"
                        tone="default"
                        type="button"
                        onClick={() => {
                          // 不用原生 confirm(项目禁用原生弹窗):改成"再点一次才算删"
                          if (pendingDeleteId === h.id) {
                            setPendingDeleteId(null)
                            void removeHost(h.id)
                          } else {
                            setPendingDeleteId(h.id)
                            window.setTimeout(
                              () => setPendingDeleteId((cur) => (cur === h.id ? null : cur)),
                              3000,
                            )
                          }
                        }}
                        className={cn(
                          'ml-auto text-muted-foreground transition-opacity hover:bg-background hover:text-foreground group-hover:opacity-100',
                          pendingDeleteId === h.id &&
                            'bg-destructive/10 text-destructive opacity-100',
                        )}
                        aria-label={
                          pendingDeleteId === h.id ? t('confirmDeleteAgain') : t('delete')
                        }
                        iconClassName={null}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="px-3 py-2 text-size-caption leading-4 text-muted-foreground">
              <Shield className="mr-1 inline h-3 w-3" />
              {t('browserSecretsNote')}
            </div>
          </aside>

          <section className="flex min-w-0 flex-1 flex-col rounded-lg bg-card">
            {sessionId ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <StatusDot tone="online" />
                    <span className="truncate text-body font-medium text-foreground">
                      {activeHost?.name || activeHost?.host}
                    </span>
                    {activeProbe?.ok && activeProbe.hostname && (
                      <span className="font-[weight:inherit] truncate text-label text-muted-foreground">
                        {activeProbe.hostname}
                      </span>
                    )}
                    {activeProbe?.ok && typeof activeProbe.latencyMs === 'number' && (
                      <span className="font-[weight:inherit] text-label text-muted-foreground">
                        {activeProbe.latencyMs}ms
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() => (activeHost ? void runTuneup(activeHost) : undefined)}
                      className="flex items-center gap-1 px-2 py-1 text-label text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3.5"
                      aria-label={t('remoteHostCheckAria')}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      {t('remoteHost')}
                    </Button>
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() => void reconnect()}
                      className="flex items-center gap-1 px-2 py-1 text-label text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {t('reconnect')}
                    </Button>
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={disconnect}
                      className="flex items-center gap-1 px-2 py-1 text-label text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3.5"
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      {t('disconnect')}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 bg-muted/20 px-2 py-1">
                  <div className="contents">
                    {quickCommands.map((q) => (
                      <Tooltip key={q.id} content={q.command}>
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={() => runQuick(q)}
                          className={cn(
                            'flex items-center gap-1 px-2 py-1 text-size-caption transition-colors [&_svg]:size-3.5',
                            q.danger
                              ? 'text-destructive hover:bg-destructive/10'
                              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                            pendingCommandId === q.id && 'bg-destructive/15 text-destructive',
                          )}
                        >
                          {COMMAND_ICON_BY_ID[q.id] ?? <Command className="h-3.5 w-3.5" />}
                          {pendingCommandId === q.id ? t('confirmAgain') : q.label}
                        </Button>
                      </Tooltip>
                    ))}
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      onClick={() => setCmdPanelOpen((v) => !v)}
                      className="flex items-center gap-1 px-2 py-1 text-size-caption text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-3.5"
                      aria-label={t('manageCommandsAria')}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('commonCommands')}
                    </Button>
                  </div>

                  {cmdPanelOpen ? (
                    <RemoteCommandsPanel
                      open={cmdPanelOpen}
                      commands={customCommands}
                      onClose={() => setCmdPanelOpen(false)}
                      onRemove={(id) => void removeCommand(id)}
                      onSave={saveCommand}
                    />
                  ) : null}
                </div>

                {(localError ?? error) && (
                  <div className="font-[weight:inherit] bg-destructive/10 px-3 py-1.5 text-label text-destructive">
                    {humanizeError(localError ?? error, translateError)}
                  </div>
                )}

                <div className="min-h-0 flex-1">
                  <TerminalViewport
                    sessionId={sessionId}
                    paneId={`${sessionId}-remote`}
                    fontSize={fontSize}
                    onFontSizeChange={setFontSize}
                    onSplitRequest={() => {}}
                    onClosePane={() => {}}
                    canClosePane={false}
                    isActive
                    onFocusPane={() => {}}
                  />
                </div>
              </>
            ) : draft ? (
              <RemoteHostForm
                draft={draft}
                busy={busy}
                loading={loading}
                errorText={humanizeError(localError ?? error, translateError)}
                onPatch={patch}
                onSubmit={(e) => void submit(e)}
                onClose={() => setDraft(null)}
              />
            ) : (
              <RemoteEmptyState
                suggest={suggest}
                busy={busy}
                loading={loading}
                onAddSuggestion={() => void addSuggestionAndConnect()}
                onManual={() => {
                  setLocalError(null)
                  setDraft(createDraft())
                }}
              />
            )}
          </section>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg bg-card">
          <p className="max-w-md px-6 text-center font-[weight:inherit] text-label leading-6 text-muted-foreground">
            {accessChecked ? t('accessNotEnabledHidden') : t('accessUnconfirmedHidden')}
          </p>
        </div>
      )}

      {tuneupOpen ? (
        <RemoteTuneupPanel
          open={tuneupOpen}
          hostname={tuneup?.hostname}
          state={tuneup}
          loading={tuneupLoading}
          applying={tuneupApplying}
          error={tuneupError}
          onClose={() => setTuneupOpen(false)}
          onRefresh={() => {
            const target = tuneupHost ?? activeHost
            if (target) void runTuneup(target)
          }}
          onApply={() => void applyTuneup()}
        />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
