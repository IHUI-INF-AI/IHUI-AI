// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * /settings/preferences — 偏好设置(2026-12-17 合并原 /settings/appearance 外观页面)
 *
 * 分区:语言 / 侧边栏 / 侧栏简洁模式 / AI 行为偏好 / 外观与排版 / 无障碍 / 配置管理。
 * 外观控件直接写 useAppearanceStore,由 AppearanceProvider 实时映射到 CSS 变量。
 */

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Monitor, Globe, Languages, Check, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SelectableCard,
  Switch,
} from '@ihui/ui-react'
import { useDesktop } from '@/hooks/use-desktop'
import { clearWebViewCache } from '@/lib/tauri-bridge'
import { useLanguageStore, type Language, type LanguagePreference } from '@/stores/language'
import { PageShell } from '@/components/common'
import { useSidebarCollapsed } from '@/hooks/use-sidebar-collapsed'

/** 长页下方各偏好卡片按需分包:首屏先出语言/侧栏等顶部设置,其余卡片异步补齐。 */
const NavTierCard = dynamic(
  () => import('@/components/settings/nav-tier-card').then((m) => m.NavTierCard),
  { loading: () => null },
)
const SamplingParamsCard = dynamic(
  () => import('@/components/settings/sampling-params-card').then((m) => m.SamplingParamsCard),
  { loading: () => null },
)
const FoldPolicyCard = dynamic(
  () => import('@/components/settings/fold-policy-card').then((m) => m.FoldPolicyCard),
  { loading: () => null },
)
const TitleUpdateCard = dynamic(
  () => import('@/components/settings/title-update-card').then((m) => m.TitleUpdateCard),
  { loading: () => null },
)
const WebSearchCard = dynamic(
  () => import('@/components/settings/web-search-card').then((m) => m.WebSearchCard),
  { loading: () => null },
)
const PredictiveEditCard = dynamic(
  () => import('@/components/settings/predictive-edit-card').then((m) => m.PredictiveEditCard),
  { loading: () => null },
)
const EngineModeCard = dynamic(
  () => import('@/components/settings/engine-mode-card').then((m) => m.EngineModeCard),
  { loading: () => null },
)
const ThemeCard = dynamic(
  () => import('@/components/settings/appearance/theme-card').then((m) => m.ThemeCard),
  { loading: () => null },
)
const PresetCard = dynamic(
  () => import('@/components/settings/appearance/preset-card').then((m) => m.PresetCard),
  { loading: () => null },
)
const CustomThemeCard = dynamic(
  () => import('@/components/settings/appearance/custom-theme-card').then((m) => m.CustomThemeCard),
  { loading: () => null },
)
const TypographyCard = dynamic(
  () => import('@/components/settings/appearance/typography-card').then((m) => m.TypographyCard),
  { loading: () => null },
)
const LayoutCard = dynamic(
  () => import('@/components/settings/appearance/layout-card').then((m) => m.LayoutCard),
  { loading: () => null },
)
const ReadingCard = dynamic(
  () => import('@/components/settings/appearance/reading-card').then((m) => m.ReadingCard),
  { loading: () => null },
)
const AiStyleCard = dynamic(
  () => import('@/components/settings/appearance/ai-style-card').then((m) => m.AiStyleCard),
  { loading: () => null },
)
const ScopeCard = dynamic(
  () => import('@/components/settings/appearance/scope-card').then((m) => m.ScopeCard),
  { loading: () => null },
)
const AccessibilityCard = dynamic(
  () => import('@/components/settings/appearance/misc-cards').then((m) => m.AccessibilityCard),
  { loading: () => null },
)
const DataCard = dynamic(
  () => import('@/components/settings/appearance/misc-cards').then((m) => m.DataCard),
  { loading: () => null },
)

export default function PreferencesPage() {
  const t = useTranslations('settings')
  const t2 = useTranslations('appearanceSettings')
  const preference = useLanguageStore((s) => s.preference)
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  const [cacheCleaning, setCacheCleaning] = React.useState(false)
  const { isDesktop } = useDesktop()

  const switchLocale = (next: string) => {
    const value = next as LanguagePreference
    if (value === preference) return
    // 2026-12-05:原实现只写 cookie + window.location.reload(),绕开了 useLanguageStore —
    // 结果是 localStorage('ihui-language') 不被更新(i18n-provider 与下次冷启动都从它取值),
    // 也不会触发 setLocale 里的账号级上推,服务端永远收不到用户改过语言。
    // 改为走 store:Provider 监听 locale 变化自动换词包、写 cookie、补齐 <html lang>、上推服务端,
    // 不再需要整页重载,也就没有重载带来的白屏与滚动位置丢失。
    if (value === 'system') {
      useLanguageStore.getState().setSystemPreference()
      return
    }
    useLanguageStore.getState().setLocale(value as Language)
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

  // 语言名一律用「该语言自己的写法」——国际化的通行做法:不管当前界面是哪种语言,
  // 用户都能一眼认出自己的母语。原列表只有中简/英两种,与系统实际支持的 5 种对不上,
  // 繁中、日、韩用户在极简设置页里根本选不到(只能在侧边栏那一处切换)。
  const locales = [
    { key: 'system', label: t('themeSystem') },
    { key: 'zh-CN', label: '简体中文' },
    { key: 'zh-TW', label: '繁體中文' },
    { key: 'en', label: 'English' },
    { key: 'ja', label: '日本語' },
    { key: 'ko', label: '한국어' },
  ] as const

  // 区块跳转:合并外观页面后卡片较多,长页需要快速定位;标签复用各卡片既有标题,不新增文案
  const sections = [
    { id: 'pref-language', label: t('language') },
    { id: 'pref-sidebar', label: t('sidebar') },
    { id: 'appearance-theme', label: t2('themeTitle') },
    { id: 'appearance-presets', label: t2('presetsTitle') },
    { id: 'appearance-custom-theme', label: t2('customThemeTitle') },
    { id: 'appearance-typography', label: t2('typographyTitle') },
    { id: 'appearance-layout', label: t2('layoutTitle') },
    { id: 'appearance-reading', label: t2('readingTitle') },
    { id: 'appearance-ai-style', label: t2('aiStyleTitle') },
    { id: 'appearance-scope', label: t2('scopeTitle') },
    { id: 'appearance-accessibility', label: t2('accessibilityTitle') },
  ]

  return (
    <PageShell className="max-w-full mx-auto w-full px-4 py-4 flex h-full flex-col">
      <div className="shrink-0">
        <h1 className="page-title">{t('preferencesTitle')}</h1>
        <p className="page-subtitle">{t('preferencesDesc')}</p>
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto pb-8">
        <div className="mx-auto w-full max-w-4xl space-y-4">
          <nav
            aria-label={t('preferencesTitle')}
            data-testid="preferences-section-nav"
            className="flex flex-wrap gap-2"
          >
            {sections.map((section) => (
              <Button
                key={section.id}
                variant="outline"
                size="xs"
                onClick={() =>
                  document
                    .getElementById(section.id)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="rounded-md border-line-container shadow-none"
              >
                {section.label}
              </Button>
            ))}
          </nav>

          <div id="pref-language" className="scroll-mt-4">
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
                    const active = preference === item.key
                    return (
                      <SelectableCard
                        key={item.key}
                        layout="row"
                        selected={active}
                        onClick={() => switchLocale(item.key)}
                        className="justify-center text-body"
                      >
                        {item.key === 'system' ? (
                          <Monitor className="h-4 w-4" />
                        ) : (
                          <Globe className="h-4 w-4" />
                        )}
                        {item.label}
                        {active && <Check className="h-4 w-4" />}
                      </SelectableCard>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          <div id="pref-sidebar" className="scroll-mt-4">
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
                  <Switch checked={collapsed} onCheckedChange={setCollapsed} className="shrink-0" />
                </div>
              </CardContent>
            </Card>
          </div>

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

          <div id="appearance-theme" className="scroll-mt-4">
            <ThemeCard />
          </div>
          <div id="appearance-presets" className="scroll-mt-4">
            <PresetCard />
          </div>
          <div id="appearance-custom-theme" className="scroll-mt-4">
            <CustomThemeCard />
          </div>
          <div id="appearance-typography" className="scroll-mt-4">
            <TypographyCard />
          </div>
          <div id="appearance-layout" className="scroll-mt-4">
            <LayoutCard />
          </div>
          <div id="appearance-reading" className="scroll-mt-4">
            <ReadingCard />
          </div>
          <div id="appearance-ai-style" className="scroll-mt-4">
            <AiStyleCard />
          </div>
          <div id="appearance-scope" className="scroll-mt-4">
            <ScopeCard />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div id="appearance-accessibility" className="scroll-mt-4">
              <AccessibilityCard />
            </div>
            <DataCard />
          </div>
        </div>
      </div>
    </PageShell>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
