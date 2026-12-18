// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 各平台凭据配置引导组件
 * 顶部:平台名称 + 首字母图标 + authType 徽章
 * 中部:PlatformCredentialForm 动态表单
 * 底部:外链"详细教程"+ 折叠"常见问题"
 * 接收 platformId + 受控表单值,纯展示组件(无副作用)
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ExternalLink, ChevronDown, HelpCircle, KeyRound, ShieldCheck, Cookie } from 'lucide-react'
import { Badge, Collapsible, CollapsibleTrigger, CollapsibleContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  getPlatformSchema,
  PLATFORM_AUTH_TYPE_LABELS,
  type CredentialAuthType,
} from '@/lib/publish/platform-schemas'
import { PlatformCredentialForm } from './PlatformCredentialForm'
import { PlatformIcon } from './platform-icon'

interface CredentialGuideProps {
  platformId: string
  value: Record<string, string>
  onChange: (value: Record<string, string>) => void
  disabled?: boolean
}

const AUTH_BADGE_STYLE: Readonly<Record<CredentialAuthType, string>> = {
  api_key: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  oauth: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
  browser_cookie: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
  none: 'bg-muted text-muted-foreground',
} as const

const AUTH_ICON: Readonly<Record<CredentialAuthType, React.ComponentType<{ className?: string }>>> =
  {
    api_key: KeyRound,
    oauth: ShieldCheck,
    browser_cookie: Cookie,
    none: HelpCircle,
  } as const

const FAQ_ITEM_KEYS = [
  { qKey: 'q1', aKey: 'a1' },
  { qKey: 'q2', aKey: 'a2' },
  { qKey: 'q3', aKey: 'a3' },
  { qKey: 'q4', aKey: 'a4' },
] as const

export function CredentialGuide({ platformId, value, onChange, disabled }: CredentialGuideProps) {
  const t = useTranslations('publish.credentialGuide')
  const schema = getPlatformSchema(platformId)

  if (!schema) {
    return (
      <p className="font-[weight:inherit] text-label text-muted-foreground">
        {t('unsupported')}
      </p>
    )
  }

  const AuthIcon = AUTH_ICON[schema.authType]

  return (
    <div className="space-y-3">
      {/* 平台头部:图标 + 名称 + authType 徽章 */}
      <div className="flex items-center gap-2">
        <PlatformIcon
          platform={platformId}
          platformName={schema.platformName}
          size={36}
          className="rounded-md"
        />
        <div className="min-w-0 flex-1">
          <div className="text-body font-medium">{schema.platformName}</div>
          <div className="font-[weight:inherit] text-label text-muted-foreground">
            {schema.helpText}
          </div>
        </div>
        <Badge className={cn('shrink-0 border-transparent', AUTH_BADGE_STYLE[schema.authType])}>
          <AuthIcon className="mr-1 h-3 w-3" />
          {PLATFORM_AUTH_TYPE_LABELS[schema.authType]}
        </Badge>
      </div>

      {/* 动态凭据表单(含 BrowserAuthHelper 引导) */}
      <PlatformCredentialForm
        platformId={platformId}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />

      {/* 外链详细教程 */}
      <a
        href={schema.setupGuideUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-line-container bg-background px-2.5 py-1 text-label text-foreground hover:bg-accent"
      >
        <ExternalLink className="h-3 w-3" />
        {t('tutorial')}
      </a>

      {/* 折叠常见问题 */}
      <Collapsible>
        <CollapsibleTrigger className="font-[weight:inherit] flex items-center gap-1 text-label text-muted-foreground hover:text-foreground">
          <HelpCircle className="h-3 w-3" />
          {t('faq')}
          <ChevronDown className="h-3 w-3" />
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-2 pt-2">
          {FAQ_ITEM_KEYS.map((item) => (
            <div key={item.qKey} className="rounded-md bg-muted/50 p-2">
              <div className="text-label font-medium text-foreground">{t(item.qKey)}</div>
              <div className="mt-0.5 text-size-caption leading-relaxed text-muted-foreground">
                {t(item.aKey)}
              </div>
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
