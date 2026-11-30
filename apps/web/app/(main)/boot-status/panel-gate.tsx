'use client'

// 开机进度页要独占工作区:桌面端默认会恢复上次打开的 AI 侧栏,
// 侧栏本身是浮动层,会把进度页盖掉一半。这里在页面挂载时收起侧栏;
// 用户仍可从侧栏手柄/快捷键重新打开,只是开机首屏必须是干净的大屏。
import * as React from 'react'
import { useAiPanelStore } from '@/stores/ai-panel'

export function BootStatusPanelGate() {
  const closePanel = useAiPanelStore((s) => s.closePanel)

  // 只在首次进入本页时收起一次，不订阅 open：用户此后主动重新打开侧栏时，
  // 页面不能再抢着关掉它（否则“可从手柄重新打开”只是一句空话）。
  React.useEffect(() => {
    if (useAiPanelStore.getState().open) closePanel()
  }, [closePanel])

  return null
}
