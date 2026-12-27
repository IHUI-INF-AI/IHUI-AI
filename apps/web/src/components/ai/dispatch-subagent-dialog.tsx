// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { DispatchForm } from './dispatch-subagent-form'
import { AutoPlanPanel, CustomRolesPanel, EvolutionPanel } from './dispatch-subagent-panels'
import type { DispatchSubagentDialogProps } from './dispatch-subagent-types'

export type { DispatchPreset } from './dispatch-subagent-types'

/**
 * DispatchSubagentDialog - 派发 Subagent 对话框(2026-07-22 立,2026-07-23 超越 v3)。
 *
 * 落地 AGENTS.md §11 多 Subagent 并行开发强制规则的派单格式:
 *   ## 任务目标 / 受影响文件 / 禁止修改 / 验证命令 / 约束边界 / 交付物
 *
 * 超越 v3:
 *  - 4 标签页:派发 / 智能规划 / 自定义角色 / Agent 演化
 *  - 智能规划:LLM 推荐编排模式 + DAG + 预估
 *  - 自定义角色:CRUD + LLM 自动生成(超越固定 5 角色)
 *  - Agent 演化:prompt 版本历史 + LLM 复盘 + 补丁应用
 *
 * UI:
 *  - shadcn Dialog(max-w-2xl,紧凑 text-xs 表单)
 *  - 禁 rounded-full / divide-y / 蓝色发光边框
 */

export function DispatchSubagentDialog({
  open,
  onOpenChange,
  agentId,
  preset,
}: DispatchSubagentDialogProps) {
  const tchat = useTranslations('aiChat')
  const t = useTranslations('dispatchDialog')
  const [activeTab, setActiveTab] = React.useState('dispatch')

  React.useEffect(() => {
    if (open) setActiveTab('dispatch')
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-3 p-3">
        <DialogHeader>
          <DialogTitle className="text-base">{tchat('dispatchSubagent')}</DialogTitle>
        </DialogHeader>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="h-8 w-full">
            <TabsTrigger value="dispatch" className="flex-1 text-label">
              {t('dispatchAction')}
            </TabsTrigger>
            <TabsTrigger value="auto-plan" className="flex-1 text-label">
              {t('autoPlan')}
            </TabsTrigger>
            <TabsTrigger value="roles" className="flex-1 text-label">
              {t('customRolesTab')}
            </TabsTrigger>
            <TabsTrigger value="evolution" className="flex-1 text-label">
              {t('evolutionTab')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="dispatch">
            <DispatchForm onOpenChange={onOpenChange} agentId={agentId} preset={preset} />
          </TabsContent>
          <TabsContent value="auto-plan">
            <AutoPlanPanel />
          </TabsContent>
          <TabsContent value="roles">
            <CustomRolesPanel />
          </TabsContent>
          <TabsContent value="evolution">
            <EvolutionPanel />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

export default DispatchSubagentDialog
