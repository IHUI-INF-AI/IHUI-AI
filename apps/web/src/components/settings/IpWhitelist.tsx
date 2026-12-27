// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Shield, Plus } from 'lucide-react'
import { z } from 'zod'
import { toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Card, CardHeader, CardTitle, CardContent, Button, Input } from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'

const ipSchema = z.union([z.ipv4(), z.ipv6()])

/**
 * IP 白名单：列表 + 添加 + 删除。
 * 判定链在 apps/api/src/routes/user/ip-whitelist-guard.ts —— 只作用于**新登录会话**，不碰令牌续期；
 * 空表 = 未启用；最后一次修改本列表的来源 IP 恒被放行(自救出口)。
 */
export function IpWhitelist() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  const [ips, setIps] = React.useState<string[]>([])
  const [newIp, setNewIp] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [adding, setAdding] = React.useState(false)
  const [removing, setRemoving] = React.useState<string | null>(null)
  const { allow } = useAuthGate()

  const load = React.useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetchApi<string[]>('/api/user/ip-whitelist')
      if (!res.success || !res.data) {
        setLoadError(res.error || t('ip.loadFailed'))
        return
      }
      setIps(res.data)
    } catch (e) {
      setLoadError(toFriendlyOr(e, t('ip.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    if (!allow) {
      setLoading(false)
      return
    }
    void load()
  }, [load, allow])

  const handleAdd = async () => {
    setError(null)
    const parsed = ipSchema.safeParse(newIp.trim())
    if (!parsed.success) {
      setError(t('ip.invalid'))
      return
    }
    if (ips.includes(parsed.data)) {
      setError(t('ip.exists'))
      return
    }
    setAdding(true)
    try {
      const res = await fetchApi('/api/user/ip-whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: parsed.data }),
      })
      if (res.success) {
        setIps((prev) => [...prev, parsed.data])
        setNewIp('')
      } else {
        // 原先只有 success 分支:POST 失败(403/校验/限流/断网)时界面一点动静都没有,
        // 输入框留着那串 IP、列表不变 ⇒ 用户以为已经加进去了,换网络后被挡在门外。
        setError(res.error || tc('unknownError'))
      }
    } catch {
      setError(tc('unknownError'))
    } finally {
      setAdding(false)
    }
  }

  const handleRemove = async (ip: string) => {
    setRemoving(ip)
    try {
      const res = await fetchApi(`/api/user/ip-whitelist?ip=${encodeURIComponent(ip)}`, {
        method: 'DELETE',
      })
      if (res.success) {
        setIps((prev) => prev.filter((x) => x !== ip))
      } else {
        toast.error(res.error || tc('deleteFailed'))
      }
    } catch {
      toast.error(tc('deleteFailed'))
    } finally {
      setRemoving(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Shield className="h-4 w-4" />
          {t('ip.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* 生效语义必须写在界面上:只拦新登录、已在线会话不掉线,且最后改这张表的那台 IP 恒可进
            (否则在错误网络上清空列表的用户会把自己永久锁死,而改列表本身要先登录) */}
        <p className="font-[weight:inherit] text-label leading-relaxed text-muted-foreground">
          {t('ip.hint')}
        </p>
        <div className="flex gap-2">
          <Input
            placeholder={t('ip.placeholder')}
            value={newIp}
            onChange={(e) => setNewIp(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
          <Button
            size="icon-lg"
            aria-label={t('ip.addAria')}
            type="button"
            disabled={adding}
            onClick={handleAdd}
            className="shrink-0"
          >
            {adding ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </Button>
        </div>
        {error && <p className="font-[weight:inherit] text-label text-destructive">{error}</p>}

        {loading ? (
          <div className="flex justify-center py-4">
            <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
          </div>
        ) : loadError ? (
          <ErrorState
            dense
            message={t('ip.loadFailed')}
            hint={loadError}
            onRetry={() => void load()}
          />
        ) : ips.length === 0 ? (
          <p className="font-[weight:inherit] py-4 text-center text-body text-muted-foreground">
            {t('ip.empty')}
          </p>
        ) : (
          <div className="space-y-1.5">
            {ips.map((ip) => (
              <div
                key={ip}
                className="font-[weight:inherit] flex items-center justify-between rounded-lg px-3 py-2 text-body"
              >
                <code className="font-mono">{ip}</code>
                <RowDeleteButton
                  aria-label={t('ip.removeAria')}
                  variant="ghost"
                  size="sm"
                  tone="default"
                  disabled={removing === ip}
                  loading={removing === ip}
                  onClick={() => handleRemove(ip)}
                  iconClassName="h-4 w-4 text-destructive"
                />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
