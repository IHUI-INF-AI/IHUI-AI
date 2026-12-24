'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { stripLocalePrefix } from '@/lib/locale-path'
import { matchSectionTitleKey, type SectionTitleRule } from '@/lib/section-title-rules'

/**
 * 模块级浏览器标签页标题：仅当页面未自带 metadata(沿用「工作区」通用标题)时接管，
 * 接管后随子页与语言切换刷新。与 CategoryShell 的 manageDocumentTitle 同一判据。
 */
export function SectionDocumentTitle({ rules }: { rules: readonly SectionTitleRule[] }) {
  const pathname = stripLocalePrefix(usePathname() ?? '/')
  const t = useTranslations()
  const labelKey = matchSectionTitleKey(pathname, rules)
  const label = labelKey ? t(labelKey) : ''
  const ownsTitleRef = React.useRef(false)

  React.useEffect(() => {
    if (!labelKey || !label) return
    if (!ownsTitleRef.current && !document.title.startsWith('工作区')) return
    document.title = `${label} | IHUI AI`
    ownsTitleRef.current = true
  }, [labelKey, label])

  return null
}
