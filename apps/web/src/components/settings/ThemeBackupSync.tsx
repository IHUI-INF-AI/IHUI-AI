// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTheme } from 'next-themes'
import { useTranslations, useLocale } from 'next-intl'
import { useLanguageStore } from '@/stores/language'
import { isSupportedLocale } from '@/lib/locale-cookie'
import { Download, Upload, Sparkles, Loader2 } from 'lucide-react'

import { Card, CardHeader, CardTitle, CardContent, Button } from '@ihui/ui-react'
import { toast } from '@/components/common'

const SIDEBAR_KEY = 'sidebar-collapsed'
const THEME_BACKUP_KEY = 'theme-backup'

interface ThemeConfig {
  theme: string
  sidebar: string
  locale: string
  exportedAt: string
}

/**
 * 主题备份 / 同步 / 过渡：导出当前主题配置为 JSON、导入恢复、切换时平滑过渡。
 */
export function ThemeBackupSync() {
  const t = useTranslations('settings')
  const { theme, setTheme } = useTheme()
  const locale = useLocale()
  const setLocale = useLanguageStore((s) => s.setLocale)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [transitioning, setTransitioning] = React.useState(false)

  const buildConfig = (): ThemeConfig => ({
    theme: theme ?? 'system',
    sidebar: localStorage.getItem(SIDEBAR_KEY) ?? 'false',
    locale,
    exportedAt: new Date().toISOString(),
  })

  const handleExport = () => {
    const config = buildConfig()
    localStorage.setItem(THEME_BACKUP_KEY, JSON.stringify(config))
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `theme-config-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportClick = () => fileRef.current?.click()

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('invalid theme config')
      }
      await smoothApply(parsed as Partial<ThemeConfig>)
    } catch {
      toast.error(t('themeBackup.importFailed'))
    }
    e.target.value = ''
  }

  // 平滑切换：先加过渡遮罩，应用配置后再淡出
  const smoothApply = async (config: Partial<ThemeConfig>) => {
    setTransitioning(true)
    await new Promise((r) => setTimeout(r, 200))

    if (config.theme) {
      setTheme(config.theme)
      localStorage.setItem('theme', config.theme)
    }
    if (config.sidebar !== undefined) {
      localStorage.setItem(SIDEBAR_KEY, config.sidebar)
    }
    // 导入的语言必须落到 store(它才是持久化真值;cookie 由 setLocale 镜像写)。
    // 原来这里只写 document.cookie:重载后 store 仍是旧语言,I18nProvider 挂载时又会
    // 按 store 值把 cookie 覆写回去 ⇒ 备份包里的语言设置静默失效。
    const importedLocale =
      config.locale && config.locale !== locale && isSupportedLocale(config.locale)
        ? config.locale
        : null
    if (importedLocale) setLocale(importedLocale)
    localStorage.setItem(THEME_BACKUP_KEY, JSON.stringify(buildConfig()))

    await new Promise((r) => setTimeout(r, 300))
    setTransitioning(false)
    if (importedLocale) window.location.reload()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4" />
          {t('themeBackup.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="font-[weight:inherit] text-body text-muted-foreground">
          {t('themeBackup.desc')}
        </p>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} className="flex-1">
            <Download className="mr-1.5 h-3.5 w-3.5" />
            {t('themeBackup.export')}
          </Button>
          <Button variant="outline" size="sm" onClick={handleImportClick} className="flex-1">
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {t('themeBackup.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImport}
          />
        </div>

        {/* 过渡遮罩 */}
        {transitioning && (
          <div className="fixed inset-0 z-modal flex items-center justify-center bg-background/60 transition-opacity">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
