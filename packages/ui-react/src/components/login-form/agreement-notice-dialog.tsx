// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '../icons/lucide-safe'
import * as React from 'react'
import { Shield, FileText, Lock, CornerDownLeft } from 'lucide-react'

import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../dialog'
import { Button } from '../button'
import { cn } from '../../lib/utils'

export interface AgreementNoticeDialogProps {
  /** i18n 翻译函数 */
  t: (key: string, params?: Record<string, string | number>) => string
  open: boolean
  onAgree: () => void
  onCancel: () => void
  /** 用户协议链接,默认 /agreement/user-agreement */
  termsHref?: string
  /** 隐私政策链接,默认 /agreement/privacy-policy */
  privacyHref?: string
}

/**
 * 登录协议确认弹窗(2026-07-26 抽取到共享包)
 *
 * 触发场景:
 *   1. 登录表单提交但未勾选"我已阅读并同意"复选框时弹出;
 *   2. 2026-10-27 协议票(方案①)新增:**扫码面板进入且未同意**时弹出 —— 扫码路径无
 *      提交动作,旧版等于整条不要求同意;本弹窗是两处共用的同一件器物,调用方不另写一份。
 *
 * 键盘交互流(3 步 Enter):
 *   1. 表单按 Enter → 触发 onSubmit → 检测未同意 → 打开本弹窗
 *   2. 弹窗打开后:document 级 keydown 监听器捕获 Enter → 调用 onAgree
 *      (等价于点击"同意"按钮)→ 父组件把 agreed 置 true + 关闭弹窗
 *      视觉上同时尝试把焦点设到"同意"按钮(给用户焦点环反馈)
 *   3. 焦点回到原输入框,再按 Enter → 触发表单 onSubmit → agreed=true 走真实登录
 *
 * 视觉规范(对齐 web 端 AgreementNoticeDialog.tsx):
 *   - 容器 max-w-[420px] rounded-xl p-3 配 subtle 双层阴影
 *   - 顶部圆形 shield icon(48px bg-primary/10) + 标题 + 副标题
 *   - 中段:两条协议卡片(FileText/Lock 图标 + 标题 + ArrowUpRight),hover 描边变 primary
 *   - 安全提示:Lock 小图标 + 加密说明
 *   - 底部:两按钮 + Enter 键提示徽章(教学键盘流)
 *
 * 共享包关键差异(2026-07-26):**不依赖 next/link**,改用普通 <a> target="_blank"
 * rel="noopener noreferrer",这样能在 extension popup/sidepanel 中工作
 * (next/link 在扩展端会出错)。
 */
export function AgreementNoticeDialog({
  t,
  open,
  onAgree,
  onCancel,
  termsHref = '/agreement/user-agreement',
  privacyHref = '/agreement/privacy-policy',
}: AgreementNoticeDialogProps) {
  const agreeBtnRef = React.useRef<HTMLButtonElement>(null)

  // 弹窗打开时聚焦"同意并继续"按钮(视觉反馈),并装 document 级 Enter 监听
  // (核心:即使焦点没成功设到按钮,Enter 也能直接触发同意)
  React.useEffect(() => {
    if (!open) return

    const focusAgree = () => {
      const btn = agreeBtnRef.current
      if (btn && document.activeElement !== btn) {
        try {
          btn.focus()
        } catch {
          /* noop */
        }
      }
    }
    const raf = requestAnimationFrame(focusAgree)
    const t1 = window.setTimeout(focusAgree, 50)
    const t2 = window.setTimeout(focusAgree, 200)

    // 核心:document 级 keydown 监听,Enter 直接触发同意
    // 不依赖焦点位置,鲁棒性 100%
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return
      const target = e.target as HTMLElement | null
      if (target?.tagName === 'TEXTAREA' || target?.isContentEditable) return
      // 排除:链接(让默认行为触发跳转)
      if (target?.closest('a')) return
      // 排除:Disagree 按钮(让默认行为触发取消)
      if (target?.closest('[data-testid="agreement-notice-disagree"]')) return
      e.preventDefault()
      e.stopPropagation()
      onAgree()
    }
    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open, onAgree])

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent
        className={cn(
          // 2026-07-28 根治协议弹窗位置错位:移除 className 中的 `login-form-scope`
          //   该类通过 packages/ui-react/src/styles/login-form.css 第 65 行
          //   `.login-form-scope:not([role="dialog"]):not([role="alertdialog"]) { position: relative; isolation: isolate }`
          //   规则(在 :not 排除 Dialog 之前的旧版本 .login-form-scope { position: relative })
          //   强制 position:relative,会通过 CSS cascade(同特异性,login-form.css 后
          //   于 tailwind utility 加载)覆盖 .fixed { position: fixed },导致 fixed
          //   定位失效 + 弹窗被推到视口中心偏下 406px(实测 deltaY=406)。
          //   该规则本意是给 LoginForm 容器(普通 div)创建 stacking context,不该
          //   污染 Radix DialogContent(已经在 login-form.css 加 :not([role="dialog"])
          //   兜底,这里再移除是双保险)。
          //   AgreementNoticeDialog 内部无 Tabs/复选框/协议文本,完全不依赖
          //   .login-form-scope 的任何样式,安全移除。
          'w-[calc(100%-2rem)] max-w-[420px] gap-0 p-3 min-[640px]:rounded-xl',
          'border border-line-container-strong bg-card shadow-elevation-lg',
        )}
      >
        <div className="flex flex-col items-center text-center">
          <div
            className={cn(
              'mb-4 flex h-12 w-12 items-center justify-center rounded-lg',
              'bg-primary/10 text-primary ring-1 ring-line-selected',
            )}
          >
            <Shield className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          </div>
          <DialogTitle className="text-base font-semibold leading-none tracking-tight">
            {t('auth.agreementNoticeTitle')}
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {t('auth.agreementNoticeDesc')}
          </DialogDescription>
        </div>

        {/* 两条协议卡片(普通 <a> 不用 next/link,扩展端兼容) */}
        <div className="mt-5 space-y-2">
          <a
            href={termsHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="agreement-notice-terms"
            className={cn(
              'group flex items-center gap-3 rounded-md border border-line-container bg-background',
              'px-3 py-2.5 text-sm transition-all duration-200',
              'hover:border-line-container-strong hover:bg-accent/40',
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="flex-1 truncate text-left font-medium text-foreground">
              {t('auth.termsOfService')}
            </span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </a>
          <a
            href={privacyHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="agreement-notice-privacy"
            className={cn(
              'group flex items-center gap-3 rounded-md border border-line-container bg-background',
              'px-3 py-2.5 text-sm transition-all duration-200',
              'hover:border-line-container-strong hover:bg-accent/40',
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="flex-1 truncate text-left font-medium text-foreground">
              {t('auth.privacyPolicy')}
            </span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </a>
        </div>

        {/* 安全提示条 */}
        <div className="mt-4 flex items-center gap-1.5 rounded-md bg-muted/40 px-2.5 py-1.5 text-size-caption leading-none text-muted-foreground">
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t('auth.agreementNoticeSafe')}</span>
        </div>

        {/* 双按钮 + Enter 键提示 */}
        <div className="mt-5 flex items-center gap-2">
          <Button
            size="lg"
            type="button"
            variant="outline"
            className="flex-1 bg-muted/40 hover:bg-muted px-4"
            onClick={onCancel}
            data-testid="agreement-notice-disagree"
          >
            {t('auth.agreementNoticeDisagree')}
          </Button>
          <Button
            size="lg"
            ref={agreeBtnRef}
            type="button"
            variant="default"
            className="flex-1 gap-1.5 px-4"
            onClick={onAgree}
            data-testid="agreement-notice-agree"
          >
            <CornerDownLeft className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            {t('auth.agreementNoticeAgree')}
          </Button>
        </div>
        <p className="mt-3 text-center text-size-caption leading-none text-muted-foreground">
          {t('auth.agreementNoticeEnterHint')}
        </p>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
