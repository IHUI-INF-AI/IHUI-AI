// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '../../lib/utils'
import { Checkbox } from '../checkbox'
import { TapTarget } from '../tap-target'

export interface AgreementCheckboxProps {
  /** i18n 翻译函数 */
  t: (key: string, params?: Record<string, string | number>) => string
  checked: boolean
  onChange: (v: boolean) => void
  error?: boolean
  /** 用户协议链接,默认 /agreement/user-agreement */
  termsHref?: string
  /** 隐私政策链接,默认 /agreement/privacy-policy */
  privacyHref?: string
  className?: string
}

/**
 * 协议复选框(2026-07-26 抽取到共享包)
 *
 * 视觉规范(对齐 apps/web/src/components/auth/AgreementCheckbox.tsx):
 *   - 16x16 方形 rounded-md 边框,hover 描边加深,勾选用 Check 图标(strokeWidth=3)
 *   - 文字部分:前缀 + 主色链接(用户协议、隐私政策),target="_blank"
 *   - 完整 a11y:共享 Checkbox（Radix role="checkbox" 按钮）+ aria-checked + tabIndex + Enter 提交表单 / Space 切换
 *
 * 共享包关键差异(2026-07-26):**不依赖 next/link**,改用普通 <a> target="_blank"
 * rel="noopener noreferrer",这样能在 extension popup/sidepanel 中工作
 * (next/link 在扩展端会出错)。调用方可通过 termsHref/privacyHref 自定义路径。
 */
export function AgreementCheckbox({
  t,
  checked,
  onChange,
  error,
  termsHref = '/agreement/user-agreement',
  privacyHref = '/agreement/privacy-policy',
  className,
}: AgreementCheckboxProps) {
  const labelId = React.useId()
  return (
    // 2026-12-30 收编到共享 Checkbox（Radix role=checkbox 按钮）：外层 <label> 只做点击代理，
    // 两枚 <a> 是 interactive content 后代，浏览器不会把点击转发给控件；Enter 提交语义由共享控件统一提供。
    <label
      data-testid="agreement-checkbox"
      className={cn(
        'group flex cursor-pointer items-start gap-2 select-none rounded-md',
        className,
      )}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        aria-labelledby={labelId}
        data-testid="agreement-checkbox-box"
        submitFormOnEnter
        className={cn(
          'mt-[calc(var(--spacing-2xs)_-_1px)] cursor-pointer',
          'group-hover:border-line-container-strong',
          error && 'border-line-danger',
          'data-[state=checked]:bg-cta data-[state=checked]:text-cta-foreground',
        )}
      />
      <span id={labelId} className="text-xs leading-5 text-muted-foreground">
        {t('auth.agreePrefix')}
        <TapTarget asChild><a
          href={termsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {t('auth.termsOfService')}
        </a></TapTarget>
        {t('auth.and')}
        <TapTarget asChild><a
          href={privacyHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {t('auth.privacyPolicy')}
        </a></TapTarget>
      </span>
    </label>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
