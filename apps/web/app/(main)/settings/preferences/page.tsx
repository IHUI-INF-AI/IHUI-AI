// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useTheme } from 'next-themes'
import { Sun, Moon, Monitor, Globe, Languages, Check, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Card, CardHeader, CardTitle, CardContent, Switch, Button } from '@ihui/ui-react'
import { BackButton } from '@/components/common'
import { Container } from '@/components/layout'
import { useDesktop } from '@/hooks/use-desktop'
import { clearWebViewCache } from '@/lib/tauri-bridge'
import { useLanguageStore, type Language } from '@/stores/language'
import { SamplingParamsCard } from '@/components/settings/sampling-params-card'
import { FoldPolicyCard } from '@/components/settings/fold-policy-card'
import { TitleUpdateCard } from '@/components/settings/title-update-card'
import { WebSearchCard } from '@/components/settings/web-search-card'
import { PredictiveEditCard } from '@/components/settings/predictive-edit-card'
import { EngineModeCard } from '@/components/settings/engine-mode-card'
import { NavTierCard } from '@/components/settings/nav-tier-card'
import { cn } from '@/lib/utils'

const SIDEBAR_KEY = 'sidebar-collapsed'

export default function PreferencesPage() {
  const t = useTranslations('settings')
  const locale = useLocale()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [collapsed, setCollapsed] = React.useState(false)
  const [cacheCleaning, setCacheCleaning] = React.useState(false)
  const { isDesktop } = useDesktop()

  React.useEffect(() => {
    setMounted(true)
    setCollapsed(localStorage.getItem(SIDEBAR_KEY) === 'true')
  }, [])

  const toggleCollapsed = (v: boolean) => {
    setCollapsed(v)
    localStorage.setItem(SIDEBAR_KEY, String(v))
  }

  const switchLocale = (l: string) => {
    if (l === locale) return
    // 2026-12-05:原实现只写 cookie + window.location.reload(),绕开了 useLanguageStore —
    // 结果是 localStorage('ihui-language') 不被更新(i18n-provider 与下次冷启动都从它取值),
    // 也不会触发 setLocale 里的账号级上推,服务端永远收不到用户改过语言。
    // 改为走 store:Provider 监听 locale 变化自动换词包、写 cookie、补齐 <html lang>、上推服务端,
    // 不再需要整页重载,也就没有重载带来的白屏与滚动位置丢失。
    useLanguageStore.getState().setLocale(l as Language)
  }

  const handleClearCache = async () => {
    setCacheCleaning(true)
    try {
      const result = await clearWebViewCache()
      if (result.ok) {
        toast.success(t('cacheCleanSuccess'))
      } else {
        toast.error(t('cacheCleanFailed'))
      }
    } catch {
      toast.error(t('cacheCleanFailed'))
    } finally {
      setCacheCleaning(false)
    }
  }

  const themes = [
    { key: 'light', icon: Sun, label: t('themeLight') },
    { key: 'dark', icon: Moon, label: t('themeDark') },
    { key: 'system', icon: Monitor, label: t('themeSystem') },
  ] as const

  // 语言名一律用「该语言自己的写法」——国际化的通行做法:不管当前界面是哪种语言,
  // 用户都能一眼认出自己的母语。原列表只有中简/英两种,与系统实际支持的 5 种对不上,
  // 繁中、日、韩用户在极简设置页里根本选不到(只能在侧边栏那一处切换)。
  const locales = [
    { key: 'zh-CN', label: '简体中文' },
    { key: 'zh-TW', label: '繁體中文' },
    { key: 'en', label: 'English' },
    { key: 'ja', label: '日本語' },
    { key: 'ko', label: '한국어' },
  ] as const

  return (
    <Container maxWidth="full" padding={false} className="px-4 flex h-full flex-col py-4">
      <BackButton />
      <div className="shrink-0">
        <h1 className="text-display font-bold tracking-tight">{t('preferencesTitle')}</h1>
        <p className="mt-1 text-body text-muted-foreground">{t('preferencesDesc')}</p>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sun className="h-4 w-4" />
              {t('theme')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-2">
              {themes.map((item) => {
                const Icon = item.icon
                const active = mounted && theme === item.key
                return (
                  <button
                    key={item.key}
                    onClick={() => setTheme(item.key)}
                    className={cn(
                      'flex flex-col items-center gap-2 rounded-md border p-3 text-body transition-colors',
                      active
                        ? 'border-brand-accent-deep bg-primary/5 text-primary'
                        : 'hover:bg-accent hover:text-accent-foreground',
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Languages className="h-4 w-4" />
              {t('language')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {locales.map((item) => {
                const active = locale === item.key
                return (
                  <button
                    key={item.key}
                    onClick={() => switchLocale(item.key)}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-md border p-3 text-body transition-colors',
                      active
                        ? 'border-brand-accent-deep bg-primary/5 text-primary'
                        : 'hover:bg-accent hover:text-accent-foreground',
                    )}
                  >
                    <Globe className="h-4 w-4" />
                    {item.label}
                    {active && <Check className="h-4 w-4" />}
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Monitor className="h-4 w-4" />
              {t('sidebar')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 flex-1 text-body text-muted-foreground">
                {collapsed ? t('sidebarCollapsed') : t('sidebarExpanded')}
              </span>
              <Switch checked={collapsed} onCheckedChange={toggleCollapsed} className="shrink-0" />
            </div>
          </CardContent>
        </Card>

        {/* 侧边栏简洁模式(2026-10-20 立):一个总闸 + 四档开关,收起那 60 项目开发者/运维向入口 */}
        <NavTierCard />

        {/* AI 回答偏好(2026-09-14 自聊天输入区高级参数面板迁入统一设置页) */}
        <SamplingParamsCard />

        {/* 中间步骤折叠策略(2026-09-21 自聊天输入区工具栏迁入,D21 显示偏好归位设置页) */}
        <FoldPolicyCard />

        {/* 任务标题实时更新开关(2026-11-16 立):第 3 轮后是否按最新对话重估标题 */}
        <TitleUpdateCard />

        {/* 网页搜索开关(2026-09-21 自聊天输入区工具栏迁入,D22 能力偏好归位设置页) */}
        <WebSearchCard />

        {/* 预测式编辑开关(V3 #82 两把钥匙之"开关"位;2026-11-01 接线) */}
        <PredictiveEditCard />

        {/* agent 执行引擎切换(2026-11-15 接线):本地/云端/自动三态,让用户显式选引擎 */}
        <EngineModeCard />

        {isDesktop && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Trash2 className="h-4 w-4" />
                {t('cacheCleanTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4">
                <span className="min-w-0 flex-1 text-body text-muted-foreground">
                  {t('cacheCleanDesc')}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearCache}
                  disabled={cacheCleaning}
                  className="shrink-0"
                >
                  {t('cacheCleanButton')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Container>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
