// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'
import { Brain, Package, Clock, Radio, Cpu, PenTool, Globe } from 'lucide-react'

import { PageShell } from '@/components/common'

/** 七个标签页面板按需分包：首屏只加载当前选中的面板，切标签时才拉对应面板。 */
const MemoryPanel = dynamic(
  () => import('@/components/openclaw/memory-panel').then((m) => m.MemoryPanel),
  { loading: () => null },
)
const SkillsPanel = dynamic(
  () => import('@/components/openclaw/skills-panel').then((m) => m.SkillsPanel),
  { loading: () => null },
)
const AutomationPanel = dynamic(
  () => import('@/components/openclaw/automation-panel').then((m) => m.AutomationPanel),
  { loading: () => null },
)
const IntegrationsPanel = dynamic(
  () => import('@/components/openclaw/integrations-panel').then((m) => m.IntegrationsPanel),
  { loading: () => null },
)
const ModelsPanel = dynamic(
  () => import('@/components/openclaw/models-panel').then((m) => m.ModelsPanel),
  { loading: () => null },
)
const CanvasPanel = dynamic(
  () => import('@/components/openclaw/canvas-panel').then((m) => m.CanvasPanel),
  { loading: () => null },
)
const BrowserPanel = dynamic(
  () => import('@/components/openclaw/browser-panel').then((m) => m.BrowserPanel),
  { loading: () => null },
)

export default function OpenClawPage() {
  const t = useTranslations('floatingChat.openclaw')

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <div>
        <h1 className="page-heading">OpenClaw</h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <Tabs defaultValue="memory" className="space-y-4">
        <TabsList className="flex w-full flex-wrap gap-1">
          <TabsTrigger value="memory" className="flex items-center gap-1.5">
            <Brain className="h-3.5 w-3.5" />
            {t('tabMemory')}
          </TabsTrigger>
          <TabsTrigger value="skills" className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" />
            {t('tabSkills')}
          </TabsTrigger>
          <TabsTrigger value="automation" className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {t('tabAutomation')}
          </TabsTrigger>
          <TabsTrigger value="integrations" className="flex items-center gap-1.5">
            <Radio className="h-3.5 w-3.5" />
            {t('tabIntegrations')}
          </TabsTrigger>
          <TabsTrigger value="models" className="flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5" />
            {t('tabModels')}
          </TabsTrigger>
          <TabsTrigger value="canvas" className="flex items-center gap-1.5">
            <PenTool className="h-3.5 w-3.5" />
            {t('tabCanvas')}
          </TabsTrigger>
          <TabsTrigger value="browser" className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" />
            {t('tabBrowser')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="memory" className="mt-0">
          <MemoryPanel />
        </TabsContent>
        <TabsContent value="skills" className="mt-0">
          <SkillsPanel />
        </TabsContent>
        <TabsContent value="automation" className="mt-0">
          <AutomationPanel />
        </TabsContent>
        <TabsContent value="integrations" className="mt-0">
          <IntegrationsPanel />
        </TabsContent>
        <TabsContent value="models" className="mt-0">
          <ModelsPanel />
        </TabsContent>
        <TabsContent value="canvas" className="mt-0">
          <CanvasPanel />
        </TabsContent>
        <TabsContent value="browser" className="mt-0">
          <BrowserPanel />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
