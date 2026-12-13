// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 页面感知条 —— AI 面板顶部的一行"AI 正在看:某页 + 分析本页"。
 *
 * 它回答的是 0b 铁律里的"每个页面都要有 AI 入口":入口本身是全局侧栏,
 * 但只打开面板不够 —— AI 不知道你在哪。本组件把当前路由名摆在输入框上方,
 * 一键把"页面 + 标题 + 可见错误 + 非敏感筛选"写进输入框,用户可直接发送。
 *
 * 刻意不做:
 *  - 不自动发送(预填后由用户确认,避免替用户做主);
 *  - 不采集表单值和存储(tab 内已经展示给用户的 h1/alert 足够,少采少泄漏)。
 */

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'

import {
  buildPageAssistPrompt,
  collectPageContext,
  entityIdFromPath,
  pageNameFromPath,
} from '@/lib/page-context'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

export interface PageAssistChipProps {
  /** 收到拼好的提示词(宿主把它写进输入框即可;是否发送由用户决定) */
  onAnalyze: (prompt: string) => void
  className?: string
}

export function PageAssistChip({ onAnalyze, className }: PageAssistChipProps) {
  const pathname = usePathname() ?? '/'
  const t = useTranslations('aiChat')
  const pageName = pageNameFromPath(pathname)
  // 详情页把记录号摆出来,用户能确认 AI 看的是"这一条",不是同类里的任意一条。
  const entityId = entityIdFromPath(pathname)
  const displayPage = entityId ? `${pageName} #${entityId}` : pageName

  const handleAnalyze = React.useCallback(() => {
    if (typeof document === 'undefined') return
    const ctx = collectPageContext(pathname, document, window.location.search)
    onAnalyze(buildPageAssistPrompt(ctx))
  }, [onAnalyze, pathname])

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 rounded-md border border-stroke-subtle bg-muted/30 px-2 py-1.5',
        className,
      )}
      data-testid="page-assist-chip"
      data-page={pathname}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-label text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{t('pageAssist.looking', { page: displayPage })}</span>
      </span>
      <TapTarget
        type="button"
        onClick={handleAnalyze}
        data-testid="page-assist-analyze"
        className="shrink-0 rounded-md px-1.5 py-0.5 text-label font-medium text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-stroke-focus"
      >
        {t('pageAssist.analyze')}
      </TapTarget>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
