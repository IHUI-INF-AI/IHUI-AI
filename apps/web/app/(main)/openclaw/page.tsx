// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'
import { BackButton } from '@/components/common'
import { Brain, Clock, Radio, Cpu, Mic, PenTool, Globe } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

import {
  MemoryPanel,
  SkillsPanel,
  AutomationPanel,
  IntegrationsPanel,
  ModelsPanel,
  VoicePanel,
  CanvasPanel,
  BrowserPanel,
} from '@/components/openclaw'

/** 技能语义图标 —— 全端单一真相源 */
const SkillIcon = semanticIconComponent('skill')

export default function OpenClawPage() {
  const t = useTranslations('floatingChat.openclaw')

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <BackButton />
      <div>
        <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">OpenClaw</h1>
        <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <Tabs defaultValue="memory" className="space-y-4">
        <TabsList className="flex w-full flex-wrap gap-1">
          <TabsTrigger value="memory" className="flex items-center gap-1.5">
            <Brain className="h-3.5 w-3.5" />
            {t('tabMemory')}
          </TabsTrigger>
          <TabsTrigger value="skills" className="flex items-center gap-1.5">
            <SkillIcon className="h-3.5 w-3.5" />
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
          <TabsTrigger value="voice" className="flex items-center gap-1.5">
            <Mic className="h-3.5 w-3.5" />
            {t('tabVoice')}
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
        <TabsContent value="voice" className="mt-0">
          <VoicePanel />
        </TabsContent>
        <TabsContent value="canvas" className="mt-0">
          <CanvasPanel />
        </TabsContent>
        <TabsContent value="browser" className="mt-0">
          <BrowserPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
