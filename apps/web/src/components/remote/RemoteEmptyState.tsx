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

import { Loader2, Plus, Server, Zap } from 'lucide-react'
import { Button } from '@ihui/ui-react'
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
  const suggestion: RemoteHost | null = suggest?.suggestion ?? null

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      {suggestion ? (
        <>
          <div className="flex items-center gap-2 text-body font-medium text-foreground">
            <Zap className="h-4 w-4 text-emerald-500" />
            本机已检测到可用的生产服务器
          </div>
          <div className="w-full max-w-[520px] rounded-xl bg-muted/20 px-4 py-3 text-left">
            <div className="font-[weight:inherit] text-body text-foreground">{suggestion.name}</div>
            <div className="font-[weight:inherit] mt-1 space-y-0.5 text-label leading-5 text-muted-foreground">
              <div>
                {suggestion.username}@{suggestion.host}:{suggestion.port}(经 SSH 隧道)
              </div>
              <div className="truncate">私钥:{suggestion.privateKeyPath}</div>
              <div>
                {suggest?.tunnelOnline
                  ? '隧道当前在线,可以直接连'
                  : '隧道当前离线,连不上时点顶部「一键修复隧道」'}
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
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            一键添加并连接
          </Button>
          {busy || loading ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              正在通过隧道握手,通常 5~10 秒,请稍等…
            </p>
          ) : null}
          <button
            type="button"
            onClick={onManual}
            className="font-[weight:inherit] text-label text-muted-foreground underline-offset-2 hover:underline"
          >
            我想自己填参数
          </button>
        </>
      ) : (
        <>
          <Server className="h-10 w-10 text-muted-foreground/50" />
          <p className="font-[weight:inherit] text-body text-foreground">
            点左侧任意一台主机,一键连上
          </p>
          <p className="font-[weight:inherit] max-w-sm text-label leading-5 text-muted-foreground">
            主机配置存在云端账号下,换电脑、换浏览器都不用重填。连接由服务端发起,连上后可按上方快捷命令做常用运维。
          </p>
          {suggest?.hint && (
            <p className="font-[weight:inherit] max-w-sm text-label leading-5 text-muted-foreground">
              {suggest.hint}
            </p>
          )}
          {busy || loading ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              正在通过隧道握手,通常 5~10 秒,请稍等…
            </p>
          ) : null}
          <Button
            type="button"
            onClick={onManual}
            className="flex items-center gap-1.5 rounded-md bg-cta px-3.5 py-2 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            新建 SSH 连接
          </Button>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
