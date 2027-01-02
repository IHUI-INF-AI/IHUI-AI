// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「Smooth 桌面任务栏」卡片（桌面端独占）。
 *
 * 一句话：点一下开关，这台电脑的任务栏就换成 Smooth（Windows 11 开源玻璃外壳，GPL-3.0）——
 * 随包 exe、安装到用户目录、快捷方式、开机自启全由桌面端自己办好；停止即还原 Windows 原生任务栏。
 * 浏览器里不渲染（没有"本机进程"这回事），由 `isTauriRuntime()` 判定。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { PanelTop, Power, RefreshCw, Sparkles } from 'lucide-react'

import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'

import { AiAlert } from '@/components/ai/ai-assist'
import { isTauriRuntime } from '@/lib/api-base-url'
import {
  disableSmoothTool,
  enableSmoothTool,
  getSmoothToolStatus,
  isSmoothToolOn,
  type SmoothToolStatus,
} from '@/lib/smooth-tool'
import { cn } from '@/lib/utils'

export function SmoothToolCard() {
  const t = useTranslations('settings')
  const desktop = React.useMemo(() => isTauriRuntime(), [])
  const [status, setStatus] = React.useState<SmoothToolStatus | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      setStatus(await getSmoothToolStatus())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!desktop) return
    void load()
  }, [desktop, load])

  const toggle = async (on: boolean) => {
    setBusy(true)
    setError(null)
    try {
      setStatus(on ? await enableSmoothTool() : await disableSmoothTool())
    } catch (e) {
      setError(errorMessage(e))
      await load()
    } finally {
      setBusy(false)
    }
  }

  if (!desktop) return null

  const supported = status?.supported === true
  const on = isSmoothToolOn(status)
  const disabled = busy || status === null || !supported

  return (
    <Card data-testid="smooth-tool-card">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-title">
          <PanelTop className="h-4 w-4 text-muted-foreground" aria-hidden />
          {t('smoothTool.title')}
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('smoothTool.refresh')}
            data-testid="smooth-tool-refresh"
            disabled={busy}
            onClick={() => void load()}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
          </Button>
          <Button
            size="sm"
            data-testid="smooth-tool-toggle"
            disabled={disabled}
            onClick={() => void toggle(!on)}
          >
            {busy ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : on ? (
              <Power className="h-4 w-4" aria-hidden />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden />
            )}
            {busy
              ? on
                ? t('smoothTool.disabling')
                : t('smoothTool.enabling')
              : on
                ? t('smoothTool.disable')
                : t('smoothTool.enable')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-label text-muted-foreground">{t('smoothTool.hint')}</p>
        {error ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.settings.error' }}
            variant="danger"
            title={error}
            closable
          />
        ) : null}
        {status && !supported ? (
          <p className="text-label text-muted-foreground" data-testid="smooth-tool-unsupported">
            {status.reason || t('smoothTool.unsupported')}
          </p>
        ) : null}
        {status && supported ? (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label">
              <span
                data-testid="smooth-tool-state"
                className={cn(
                  'inline-flex items-center gap-1 font-medium',
                  on ? 'text-emerald-600' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-2 w-2 rounded-full',
                    on ? 'bg-emerald-500' : 'bg-muted-foreground',
                  )}
                  aria-hidden
                />
                {on ? t('smoothTool.running') : t('smoothTool.stopped')}
              </span>
              <span
                className="text-muted-foreground tabular-nums"
                data-testid="smooth-tool-version"
              >
                {t('smoothTool.versionLabel', {
                  version: status.installedVersion || status.expectedVersion,
                })}
              </span>
              {status.autostart ? (
                <span className="text-muted-foreground">{t('smoothTool.autostartOn')}</span>
              ) : null}
            </div>
            {!status.bundled ? (
              <p
                className="text-label text-muted-foreground"
                data-testid="smooth-tool-bundled-missing"
              >
                {t('smoothTool.bundledMissing')}
              </p>
            ) : null}
            {status.message ? (
              <p className="text-label text-muted-foreground" data-testid="smooth-tool-message">
                {status.message}
              </p>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
