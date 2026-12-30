// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 右侧空态(2026-12-09 从 RemoteConsole 拆出)。
 *
 * 两种形态:本机检测到可用生产服务器时给一张「一键添加并连接」的卡;否则给新建引导。
 * 这是「傻瓜式」的落点 —— 用户第一次进来只看见一个按钮,不用先理解 SSH 参数。
 */

import { Plus, Server, Zap } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Loading } from '@ihui/ui-react'
import type { RemoteHost } from './remote-hosts'
import type { SuggestState } from './remote-types'

interface Props {
  suggest: SuggestState | null
  busy: boolean
  loading: boolean
  onAddSuggestion: () => void
  onManual: () => void
}

export function RemoteEmptyState({ suggest, busy, loading, onAddSuggestion, onManual }: Props) {
  const t = useTranslations('remote')
  const suggestion: RemoteHost | null = suggest?.suggestion ?? null

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      {suggestion ? (
        <>
          <div className="flex items-center gap-2 text-body font-medium text-foreground">
            <Zap className="h-4 w-4 text-emerald-500" />
            {t('suggestedServer')}
          </div>
          <div className="w-full max-w-[520px] rounded-xl bg-muted/20 px-4 py-3 text-left">
            <div className="font-[weight:inherit] text-body text-foreground">{suggestion.name}</div>
            <div className="font-[weight:inherit] mt-1 space-y-0.5 text-label leading-5 text-muted-foreground">
              <div>
                {suggestion.username}@{suggestion.host}:{suggestion.port} ({t('viaTunnel')})
              </div>
              <div className="truncate">
                {t('privateKeyShort')}
                {suggestion.privateKeyPath}
              </div>
              <div>
                {suggest?.tunnelOnline ? t('tunnelOnlineHint') : t('tunnelOfflineHint')}
              </div>
            </div>
          </div>
          <Button
            type="button"
            onClick={onAddSuggestion}
            disabled={busy || loading}
            className="flex items-center gap-1.5 rounded-md bg-cta px-4 py-2.5 text-body font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy || loading ? (
              <Loading iconOnly size="sm" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            {t('addAndConnect')}
          </Button>
          {busy || loading ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('tunnelHandshaking')}
            </p>
          ) : null}
          <Button size="auto"
            type="button"
            variant="link"
            onClick={onManual}
            className="px-0 py-0 font-[weight:inherit] text-label text-muted-foreground underline-offset-2"
          >
            {t('fillManually')}
          </Button>
        </>
      ) : (
        <>
          <Server className="h-10 w-10 text-muted-foreground/50" />
          <p className="font-[weight:inherit] text-body text-foreground">
            {t('clickLeftHost')}
          </p>
          <p className="font-[weight:inherit] max-w-sm text-label leading-5 text-muted-foreground">
            {t('hostsCloudDesc')}
          </p>
          {suggest?.hint && (
            <p className="font-[weight:inherit] max-w-sm text-label leading-5 text-muted-foreground">
              {suggest.hint}
            </p>
          )}
          {busy || loading ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('tunnelHandshaking')}
            </p>
          ) : null}
          <Button
            type="button"
            onClick={onManual}
            className="flex items-center gap-1.5 rounded-md bg-cta px-3.5 py-2 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('newSsh')}
          </Button>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
