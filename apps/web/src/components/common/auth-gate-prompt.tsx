// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { useAuthGate } from '@/hooks/use-auth-gate'

/**
 * 登录图标(内联矢量)。
 * 2026-12-15 故障修复:此处原为 `import { LogIn } from 'lucide-react'`,在 webpack 生产构建 +
 * Next 的桶优化(optimizePackageImports)下被解析成 undefined,导致所有使用本组件的页面
 * 服务端渲染抛 "Element type is invalid ... got: undefined",页面永久停在骨架屏。
 * 内联 SVG 不经过任何桶分析,彻底断掉这条隐患。
 */
function LoginGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-8 w-8 opacity-40"
      aria-hidden="true"
    >
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" y1="12" x2="3" y2="12" />
    </svg>
  )
}

/**
 * 登录引导占位(与 use-auth-gate.ts 配对,2026-09-30 整类修复的复用出口)。
 * 未登录/会话过期时替代页面数据区渲染:图标 + 文案 + 登录按钮(登录后回跳当前页)。
 * 替代的旧行为:发注定 401 的请求 → 「加载中」空转 → 「操作失败,请稍后重试」。
 */
export function AuthGatePrompt({
  message,
  returnTo,
  className,
  actionLabel,
}: {
  /** 提示文案(各页面按自己的 i18n/文案风格传入,如「请先登录后查看收藏」) */
  message: string
  /** 登录成功后的回跳目标;缺省取当前路径+查询串 */
  returnTo?: string
  className?: string
  /** 按钮文案;缺省「登录」。此前按钮直接复用 message,出现「提示一句、按钮再说一遍」的复读。 */
  actionLabel?: string
}) {
  const t = useTranslations('common')
  // 登录态尚未恢复时先显示加载占位，避免已登录用户首帧误闪登录引导（各页面无需再逐个区分 ready/allow）。
  const { ready } = useAuthGate()
  const handleClick = React.useCallback(() => {
    const target =
      returnTo ??
      (typeof window === 'undefined' ? '/' : window.location.pathname + window.location.search)
    openLoginDialogOnce(target)
  }, [returnTo])
  if (!ready) {
    return (
      <div
        className={
          'flex flex-col items-center justify-center gap-3 py-10 text-center text-muted-foreground' +
          (className ? ` ${className}` : '')
        }
        role="status"
        aria-live="polite"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6 animate-spin opacity-60"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
        <p className="text-body">{t('loading')}</p>
      </div>
    )
  }

  return (
    <div
      className={
        'flex flex-col items-center justify-center gap-3 py-10 text-center text-muted-foreground' +
        (className ? ` ${className}` : '')
      }
    >
      <LoginGlyph />
      <p className="text-body">{message}</p>
      <Button size="sm" onClick={handleClick}>
        {actionLabel ?? t('login')}
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
