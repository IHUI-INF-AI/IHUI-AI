// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 项目页(2026-11-28 立):对话里生成的可交互页面有自己的固定地址。
 *
 * - 一个 artifact_id 就是一个页面身份;AI 修改时复用同一 id(version+1),
 *   地址不变,刷新即看到最新版,不会生成一堆“第 2 版/第 3 版”散页。
 * - 页面正文走 apps/api `GET /api/artifacts/:id/download?fmt=html&inline=1`,
 *   同源 Cookie 鉴权 + 归属校验 + sha256 复验;iframe 不给 allow-same-origin,
 *   帧内是 opaque origin,读不到本站 Cookie/存储,只能玩自己的 DOM/Canvas。
 * - 整页 fixed 覆盖工作台,给游戏/工具页留足画布;顶部只保留返回、标题、复制地址、
 *   刷新四个动作,不塞管理台字段。
 */

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Copy, Loader2, RefreshCw } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { AuthGatePrompt, PageContainer } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useClipboard } from '@/hooks/use-clipboard'

// output:'export' 要求动态路由提供 generateStaticParams;
// 占位参数只为让导出成立,真实 artifactId 在运行时从 URL 读取。
export function generateStaticParams() {
  return [{ artifactId: '1' }]
}

const PAGE_SANDBOX =
  'allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads'

export default function ArtifactProjectPage() {
  const params = useParams<{ artifactId?: string }>()
  const router = useRouter()
  const clipboard = useClipboard()
  const { ready, allow } = useAuthGate()

  const artifactId = typeof params?.artifactId === 'string' ? params.artifactId : ''
  const [title, setTitle] = React.useState('AI 页面')
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    // 标题只做人读装饰,不进页面身份;从聊天入口带过来,直接打开地址时回退默认。
    try {
      const fromQuery = new URLSearchParams(window.location.search).get('title')
      if (fromQuery) setTitle(fromQuery.slice(0, 80))
    } catch {
      /* 地址栏异常不影响页面 */
    }
  }, [])

  const pageUrl = React.useMemo(() => {
    if (!artifactId) return ''
    const path = `/api/artifacts/${encodeURIComponent(artifactId)}/download?fmt=html&inline=1`
    return path
  }, [artifactId])

  const copyLink = React.useCallback(() => {
    if (!artifactId) return
    // 用当前 pathname 而不是手拼 /p/<id>:GitHub Pages 的 basePath 也能原样带上。
    void clipboard.copy(`${window.location.origin}${window.location.pathname}`)
  }, [artifactId, clipboard])

  const backToChat = React.useCallback(() => {
    // 有来源就回来源;没有历史(直接打开地址)回对话首页。
    if (window.history.length > 1) router.back()
    else router.push('/chat')
  }, [router])

  if (!artifactId) {
    return (
      <PageContainer
        padded={false}
        className="fixed inset-0 z-[80] flex items-center justify-center bg-background p-6"
      >
        <p className="text-body text-muted-foreground">页面地址不完整</p>
      </PageContainer>
    )
  }

  if (!ready) {
    return (
      <PageContainer
        padded={false}
        className="fixed inset-0 z-[80] flex items-center justify-center gap-2 bg-background"
      >
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
        <span className="text-body text-muted-foreground">页面加载中…</span>
      </PageContainer>
    )
  }

  if (!allow) {
    return (
      <PageContainer
        padded={false}
        className="fixed inset-0 z-[80] overflow-auto bg-background p-6"
      >
        <AuthGatePrompt message="登录后才能打开这个页面" />
      </PageContainer>
    )
  }

  return (
    <PageContainer padded={false} className="fixed inset-0 z-[80] flex flex-col bg-background">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-stroke-subtle bg-card/60 px-2 sm:px-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1 px-2"
          onClick={backToChat}
          aria-label="返回对话"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">返回对话</span>
        </Button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-body font-medium">{title}</p>
          <p className="hidden truncate text-size-badge text-muted-foreground sm:block">
            AI 生成的独立页面 · 沙箱运行
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1 px-2"
          onClick={copyLink}
          aria-label="复制页面地址"
        >
          <Copy className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">{clipboard.copied ? '已复制' : '复制地址'}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="px-2"
          onClick={() => setReloadKey((n) => n + 1)}
          aria-label="刷新页面"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </header>

      <iframe
        key={reloadKey}
        title={title}
        src={pageUrl}
        sandbox={PAGE_SANDBOX}
        allow="fullscreen; autoplay; gamepad; clipboard-write"
        referrerPolicy="no-referrer"
        className="h-full w-full flex-1 border-0 bg-white"
      />
    </PageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
