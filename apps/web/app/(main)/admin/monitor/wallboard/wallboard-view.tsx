// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​
'use client'

import * as React from 'react'
import { useWallboardModel } from './use-wallboard-model'
import { WallboardProvider } from './wallboard-context'
import { WallboardLayout } from './wallboard-layout'

/**
 * 生产在线端监控大屏(/admin/monitor/panels?view=wallboard)。
 * 数据面:GET /api/admin/ops-wallboard/overview(5s 轮询)+ /ops-wallboard/trend(20s 轮询)。
 * 顶栏右侧的 `headerExtra` 由承载页(监控面板页)注入两种呈现的切换器。
 */
export function WallboardView({ headerExtra }: { headerExtra: React.ReactNode }) {
  const model = useWallboardModel()
  return (
    <WallboardProvider value={model}>
      <WallboardLayout headerExtra={headerExtra} />
    </WallboardProvider>
  )
}
