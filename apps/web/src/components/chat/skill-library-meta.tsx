// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { FileText, Globe, Newspaper, Puzzle } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import type { ChatSkillCategory, ChatSkillScenario } from '@ihui/api-client/endpoints/chat-skills'

/** 技能语义图标 —— 全端单一真相源 */
export const SkillIcon = semanticIconComponent('skill')

export const CATEGORY_ICON: Record<ChatSkillCategory, React.ComponentType<{ className?: string }>> = {
  template: FileText,
  slash: SkillIcon,
  'self-media': Newspaper,
  extension: Puzzle,
  mcp: Globe,
  custom: SkillIcon,
}

export const SCENARIO_LABEL_KEY: Record<ChatSkillScenario, string> = {
  writing: 'scenarioWriting',
  coding: 'scenarioCoding',
  media: 'scenarioMedia',
  tool: 'scenarioTool',
  custom: 'scenarioCustom',
}
