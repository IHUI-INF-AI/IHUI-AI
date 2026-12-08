// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  Wrench,
  AppWindow,
  Newspaper,
  FileText,
  Code,
  Sparkles,
  Trophy,
  BarChart3,
} from 'lucide-react'

import { fetchAiWorld } from './helpers'
import { ItemList } from './ItemList'
import { NewsFeed } from './NewsFeed'
import { CategorySidebar } from './CategorySidebar'
import { HotAppsCard } from './HotAppsCard'
import { RankingTable } from './RankingTable'
import { AuthoritativeBenchmark } from './AuthoritativeBenchmark'
import { BackButton } from '@/components/common'
import { useAiPanelStore } from '@/stores/ai-panel'
import type { ItemKind } from './types'

type TabKey = 'tools' | 'apps' | 'news' | 'papers' | 'projects' | 'rankings' | 'benchmark'

interface TabDef {
  key: TabKey
  label: string
  icon: React.ComponentType<{ className?: string }>
  kind?: ItemKind
  layout: 'grid' | 'list'
  hasSidebar: boolean
}

const TABS: TabDef[] = [
  { key: 'benchmark', label: '模型榜', icon: BarChart3, layout: 'list', hasSidebar: false },
  { key: 'tools', label: '工具榜', icon: Wrench, kind: 'tool', layout: 'grid', hasSidebar: true },
  { key: 'apps', label: '应用集', icon: AppWindow, kind: 'app', layout: 'grid', hasSidebar: true },
  { key: 'news', label: '资讯', icon: Newspaper, kind: 'news', layout: 'list', hasSidebar: false },
  {
    key: 'papers',
    label: '论文',
    icon: FileText,
    kind: 'paper',
    layout: 'list',
    hasSidebar: false,
  },
  {
    key: 'projects',
    label: '项目',
    icon: Code,
    kind: 'project',
    layout: 'list',
    hasSidebar: false,
  },
  { key: 'rankings', label: '模型排行', icon: Trophy, layout: 'list', hasSidebar: false },
]

/** 工具榜/应用集只展示各自有数据的分类，避免「AI 资讯/论文」等空分类混进侧栏 */
const TAB_CATEGORY_SLUGS: Partial<Record<TabKey, string[]>> = {
  tools: ['image', 'video', 'audio', 'code', 'framework', 'platform'],
  apps: ['chat', 'search', 'code', 'productivity', 'image', 'video', 'audio', 'platform'],
}

const HOT_APPS: Array<{ id: string; name: string; href: string; hot?: boolean }> = [
  { id: 'ihui-ai', name: '智汇AI', href: '/chat', hot: true },
  { id: 'chatgpt', name: 'ChatGPT', href: 'https://chatgpt.com' },
  { id: 'claude', name: 'Claude', href: 'https://claude.ai' },
  { id: 'gemini', name: 'Gemini', href: 'https://gemini.google.com' },
  { id: 'deepseek', name: 'DeepSeek', href: 'https://chat.deepseek.com' },
  { id: 'kimi', name: 'Kimi', href: 'https://kimi.moonshot.cn' },
]

// 白名单:仅允许 TABS 已声明的 key,防 XSS
const TAB_KEYS: ReadonlySet<string> = new Set(TABS.map((tab) => tab.key))

export default function AiWorldPage() {
  const t = useTranslations('common.aiWorld')
  const router = useRouter()
  const searchParams = useSearchParams()
  // 首次挂载读 ?tab= query,白名单内则用之,否则默认进入模型榜
  const [activeTab, setActiveTab] = React.useState<TabKey>(() => {
    const q = searchParams?.get('tab')
    return q && TAB_KEYS.has(q) ? (q as TabKey) : 'benchmark'
  })
  const [activeCategory, setActiveCategory] = React.useState<string | null>(null)
  const openPanel = useAiPanelStore((s) => s.openPanel)

  const { data } = useQuery({
    queryKey: ['ai-world'],
    queryFn: fetchAiWorld,
  })

  const categories = data?.categories ?? []
  const allowedCategorySlugs = TAB_CATEGORY_SLUGS[activeTab]
  const visibleCategories = allowedCategorySlugs
    ? categories.filter((category) => allowedCategorySlugs.includes(category.slug))
    : categories
  const hotApps = HOT_APPS.map((app) => ({
    id: app.id,
    name: app.name,
    href: app.href,
    hot: app.hot ?? false,
  }))

  const activeTabDef = TABS.find((tab) => tab.key === activeTab)!

  function handleHotAppNavigate(href: string) {
    if (/^https?:\/\//.test(href)) {
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    router.push(href)
  }

  // 切换 Tab 时重置分类
  React.useEffect(() => {
    setActiveCategory(null)
  }, [activeTab])

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="text-display font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {hotApps.length > 0 && <HotAppsCard hotApps={hotApps} onNavigate={handleHotAppNavigate} />}

      {/* Tab 切换 */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-card p-1">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-body transition-colors ${
                active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          )
        })}
        {/* AI 对话入口:统一调用全局 AISidePanel(与 /chat / plugins / models 等正确范例一致) */}
        <button
          type="button"
          onClick={() => openPanel()}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-cta px-3 py-1.5 text-body text-cta-foreground transition-colors hover:bg-cta/90"
        >
          <Sparkles className="h-4 w-4" />
          <span>AI 对话</span>
        </button>
      </div>

      {/* 主内容区 */}
      {activeTab === 'news' ? (
        <NewsFeed />
      ) : activeTab === 'rankings' ? (
        <RankingTable />
      ) : activeTab === 'benchmark' ? (
        <AuthoritativeBenchmark />
      ) : activeTabDef.hasSidebar ? (
        <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[200px_1fr]">
          <aside className="rounded-lg border bg-card p-2">
            <CategorySidebar
              categories={visibleCategories}
              activeCategory={activeCategory}
              onChange={setActiveCategory}
            />
          </aside>
          <ItemList
            kind={activeTabDef.kind!}
            category={activeCategory ?? undefined}
            layout="grid"
            pageSize={12}
            defaultOrder={activeTabDef.key === 'tools' ? 'trending' : 'latest'}
            emptyHint="该分类暂无数据,等待下次同步"
          />
        </div>
      ) : (
        <ItemList
          kind={activeTabDef.kind!}
          layout="list"
          pageSize={15}
          emptyHint="暂无数据,等待下次同步"
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
