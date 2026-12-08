// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import { LockKeyhole } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { CenteredText } from '@/components/common/CenteredText'

/**
 * (auth) 路由组布局 — 登录 / 注册 / 忘记密码 / OAuth 回调等
 *
 * 2026-11-27 重做(机主反馈「回调页一大片灰色、跟其他页面不统一」):
 * - 旧版整页铺 `bg-gradient-to-b from-background to-muted`,在 GlobalShell 的工作区
 *   槽里刷出一整面 #f5f5f5→#ebebeb 的灰场;而全站其他页面都是 MainShell 的
 *   `bg-shell-panel rounded-xl` 白色工作区卡片 —— 同一块位置两套底色,视觉直接断层。
 * - 改为同一套面板语言:白底圆角面板 + 8px 外边距(与 MainShell 的 pb-2/pr-2 同参),
 *   品牌行(logo + 字标 + 安全连接)与页脚收在面板内,内容区居中滚动(m-auto 而非
 *   items-center,内容超高时顶部不会被裁掉)。
 * - 品牌位改用真实 logo.png(AuthShell 同一资产),不再用 lucide Sparkles 拼一个
 *   "假 logo" —— 旧版那个黑底白火花跟侧栏/登录弹窗的标识不是同一图形。
 * - 大像素字 WELCOME 横幅只属于登录弹窗(AuthShell),状态页不重复堆三个品牌件。
 * - 客户端组件 + useTranslations:静态导出时服务端只有 zh-CN,写成 server 组件会把
 *   页头「安全连接」和页脚标语烤成中文;客户端取词才能跟随当前 locale。
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('oAuthCallbackPage')

  return (
    <div className="flex min-h-0 flex-1 flex-col pb-2 pr-2">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-shell-panel">
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 min-[768px]:px-6 min-[768px]:pt-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image
              src="/images/logo.png"
              alt="IHUI AI"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-md object-contain"
              priority
              unoptimized
            />
            <div className="flex min-w-0 flex-col leading-none">
              <span className="text-body font-semibold tracking-tight">IHUI AI</span>
              <span className="mt-1 text-caption text-muted-foreground">AI Super App</span>
            </div>
          </div>
          <span className="flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-muted px-2 text-label text-muted-foreground">
            <LockKeyhole className="h-3.5 w-3.5" />
            <CenteredText>{t('secureChip')}</CenteredText>
          </span>
        </header>

        <div className="flex min-h-0 flex-1 overflow-y-auto">
          <div className="m-auto w-full max-w-[760px] px-4 py-8 min-[768px]:px-6">{children}</div>
        </div>

        <footer className="flex shrink-0 items-center justify-center px-4 pb-4 text-caption text-muted-foreground">
          {t('footerCopyright')}
        </footer>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
