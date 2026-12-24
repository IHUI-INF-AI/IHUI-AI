// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Check,
  ClipboardCopy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import {
  createPersonalWechatBinding,
  fetchPersonalWechatSecretary,
  getBaseUrl,
  revokePersonalWechatBinding,
} from '@ihui/api-client'
import type { PersonalWechatSecretaryStatus } from '@ihui/types'
import { Badge } from '@/components/data'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { Button, Input, Label } from '@ihui/ui-react'
import { PlatformIcon } from './platform-icon'

function formatHelperTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * 个人微信秘书自助开通卡片（连接器页，2026-12-21 立）。
 *
 * 流程：生成一次性绑定码 → 在已登录个人微信的 Windows 电脑运行只读小助手 →
 * 小助手每 10 分钟上传当天摘要（转账统计 + 群聊候选）→ 平台按汇报设置时间用微信总管推送。
 * 这里只负责开通/撤销/展示状态，推送开关与时间由下方共享的「总管汇报设置」卡片维护。
 */
export function PersonalWechatSecretaryCard() {
  const [status, setStatus] = useState<PersonalWechatSecretaryStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState<'generate' | 'revoke' | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const next = await fetchPersonalWechatSecretary()
      setStatus(next)
      setOwnerName((prev) => prev || next.ownerName || '')
    } catch (e) {
      setError(e instanceof Error ? toUserFriendlyMessage(e) : '获取个人微信秘书状态失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // 小助手每 90 秒上报一次心跳；卡片每 30 秒静默刷新，让在线/离线与版本状态及时更新。
  useEffect(() => {
    const timer = window.setInterval(() => {
      void fetchPersonalWechatSecretary()
        .then((next) => setStatus(next))
        .catch(() => {})
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const apiBase = useMemo(() => {
    const configured = getBaseUrl().replace(/\/$/, '')
    if (configured) return configured
    if (typeof window !== 'undefined') return window.location.origin
    return 'https://www.aizhs.top'
  }, [])

  const installUrl = `${apiBase}/api/wechat-hub/personal-secretary/helper/install.ps1?api=${encodeURIComponent(apiBase)}`
  const installCommand = useMemo(() => {
    if (!token) return ''
    const safeUrl = installUrl.replace(/'/g, "''")
    const safeToken = token.replace(/'/g, "''")
    const safeOwner = ownerName.trim().replace(/'/g, "''")
    const ownerArg = safeOwner ? ` -OwnerName '${safeOwner}'` : ''
    return `$s = Join-Path $env:TEMP 'ihui-pw-install.ps1'; Invoke-WebRequest -UseBasicParsing -Uri '${safeUrl}' -OutFile $s; & $s -Token '${safeToken}'${ownerArg}`
  }, [installUrl, token, ownerName])

  const handleGenerate = async () => {
    setBusy('generate')
    try {
      const next = await createPersonalWechatBinding(ownerName.trim() || undefined)
      const { token: issued, ...rest } = next
      setStatus(rest)
      setToken(issued)
      setCopied(false)
      toast.success('已生成绑定码，完整绑定码只显示这一次')
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '生成绑定码失败')
    } finally {
      setBusy(null)
    }
  }

  const handleCopy = async () => {
    if (!installCommand) return
    try {
      await navigator.clipboard.writeText(installCommand)
      setCopied(true)
      toast.success('安装命令已复制，请到已登录个人微信的 Windows 电脑上运行')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error('复制失败，请手动选中命令复制')
    }
  }

  const handleRevoke = async () => {
    setBusy('revoke')
    try {
      const next = await revokePersonalWechatBinding()
      setStatus(next)
      setToken('')
      setConfirmRevoke(false)
      toast.success('已撤销绑定并删除平台已上传摘要')
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '撤销绑定失败')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="space-y-3 rounded-lg bg-card p-4" data-testid="personal-wechat-secretary-card">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
          <PlatformIcon type="wechat" size={18} />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="section-title-sm">个人微信秘书 · 转账日报与群聊精选</p>
            {status ? (
              <>
                <Badge variant={status.bound ? 'success' : 'default'}>
                  {status.bound ? '已生成绑定' : '未开通'}
                </Badge>
                {status.bound && status.helperOnline !== undefined ? (
                  <Badge variant={status.helperOnline ? 'success' : 'warning'}>
                    {status.helperOnline ? '小助手在线' : '小助手离线'}
                  </Badge>
                ) : null}
              </>
            ) : null}
          </div>
          <p className="text-label text-muted-foreground">
            普通个人微信没有开放「全部群聊 + 转账」接口：在已登录个人微信的 Windows 电脑上运行只读小助手，
            只上传当天摘要（不上传原始聊天），平台按汇报设置时间通过微信总管私发给你。
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => void refresh()} aria-label="刷新个人微信秘书状态">
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          正在读取绑定状态…
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 py-2 text-label text-destructive">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            重试
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {status?.bound ? (
            <div className="space-y-2 rounded-md bg-muted/30 px-3 py-2 text-label">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">绑定码 {status.tokenPreview}</span>
                <span className="text-muted-foreground">每天 {status.pushTime} 推送</span>
                <span className="text-muted-foreground">
                  最近上传：{status.lastUploadDate ?? '还没有上传过'}
                </span>
                {status.reportDates.length > 0 ? (
                  <span className="text-muted-foreground">已收到 {status.reportCount} 天摘要</span>
                ) : null}
              </div>
              {status.helperOnline !== undefined ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-size-caption text-muted-foreground">
                  <span className={status.helperOnline ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                    {status.helperOnline ? '小助手在线' : '小助手离线（超过 3 分钟没有心跳）'}
                    {status.helperSeenAt ? ` · 最近心跳 ${formatHelperTime(status.helperSeenAt)}` : ''}
                  </span>
                  {status.helperVersion ? (
                    <span>
                      版本 {status.helperVersion}
                      {status.helperOutdated
                        ? `（最新 ${status.helperLatestVersion}，小助手会自动更新）`
                        : '（已是最新）'}
                    </span>
                  ) : (
                    <span>小助手还没上报过版本，请确认本机小助手正在运行</span>
                  )}
                  {status.helperHost ? <span>电脑：{status.helperHost}</span> : null}
                  {status.helperLastKeepaliveAt ? (
                    <span>
                      自动续约：{status.helperLastKeepaliveOk ? '成功' : '失败'}
                      {status.helperLastKeepaliveError ? `（${status.helperLastKeepaliveError}）` : ''}
                      {' · '}
                      {formatHelperTime(status.helperLastKeepaliveAt)}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {status.helperLastError ? (
                <p className="text-size-caption text-destructive">
                  最近报错{status.helperLastErrorAt ? `（${formatHelperTime(status.helperLastErrorAt)}）` : ''}：
                  {status.helperLastError}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="rounded-md bg-muted/30 px-3 py-2 text-label text-muted-foreground">
              还没有绑定码。先填一个希望总管在报告里对你的称呼（可选），再生成绑定码。
            </p>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[200px] flex-1 space-y-1">
              <Label htmlFor="personal-wechat-owner-name" className="text-label text-muted-foreground">
                报告里的称呼（可选）
              </Label>
              <Input
                id="personal-wechat-owner-name"
                value={ownerName}
                maxLength={24}
                placeholder="例如：李总"
                onChange={(event) => setOwnerName(event.target.value)}
              />
            </div>
            <Button type="button" onClick={() => void handleGenerate()} disabled={busy !== null}>
              {busy === 'generate' ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bot className="mr-1.5 h-3.5 w-3.5" />
              )}
              {status?.bound ? '重新生成绑定码' : '生成绑定码与安装命令'}
            </Button>
            {status?.bound ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmRevoke(true)}
                disabled={busy !== null}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                撤销绑定
              </Button>
            ) : null}
          </div>

          {token ? (
            <div className="space-y-3 rounded-lg bg-muted/30 p-3">
              <div className="flex flex-wrap items-center gap-2 text-label">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span className="font-medium">绑定码只显示这一次，请立刻复制下方命令运行：</span>
              </div>
              <div className="space-y-1">
                <p className="text-label text-muted-foreground">
                  一次性绑定码（已包含在命令里，不要发给别人）
                </p>
                <code className="block break-all rounded-md bg-background/70 px-3 py-2 text-label">
                  {token}
                </code>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-label text-muted-foreground">
                    在已登录个人微信的 Windows 电脑上打开 PowerShell，粘贴运行：
                  </p>
                  <Button type="button" size="sm" onClick={() => void handleCopy()}>
                    {copied ? (
                      <Check className="mr-1.5 h-3.5 w-3.5" />
                    ) : (
                      <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    {copied ? '已复制' : '复制命令'}
                  </Button>
                </div>
                <pre className="whitespace-pre-wrap break-all rounded-md bg-background/70 px-3 py-2 text-label leading-relaxed">
                  {installCommand}
                </pre>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
                <li>小助手需要电脑上已安装 Python 3.10+（免费），脚本会自动建立独立运行环境。</li>
                <li>安装后会在后台静默运行并带看门狗：进程掉线自动拉起、平台发新版本自动更新；每 10 分钟只读导出当天转账统计和群聊候选并上传，不发言、不碰支付。</li>
                <li>电脑离线或未登录微信时不会上传；平台不会伪造空报告，等你电脑恢复后会自动补传并推送。</li>
                <li>要改推送时间或开关，用下方「总管秘书 · 汇报设置」；撤销绑定会同时删除平台已上传的摘要。</li>
              </ol>
            </div>
          ) : null}

          {status?.bound && status.reportDates.length > 0 ? (
            <p className="text-size-caption text-muted-foreground">
              最近上传日期：{status.reportDates.slice(0, 7).join('、')}
            </p>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={confirmRevoke}
        title="撤销个人微信秘书绑定？"
        description="撤销后小助手立即失效，平台已上传的转账统计与群聊摘要也会删除；需要时重新生成绑定码并重新在小助手运行 bind 即可恢复。"
        confirmText="撤销并删除摘要"
        cancelText="取消"
        variant="destructive"
        loading={busy === 'revoke'}
        onConfirm={() => void handleRevoke()}
        onCancel={() => setConfirmRevoke(false)}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
