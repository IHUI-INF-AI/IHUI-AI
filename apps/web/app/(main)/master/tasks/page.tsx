// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { Metadata } from 'next'
import { MasterCockpit } from '@/components/master/MasterCockpit'

export const metadata: Metadata = {
  title: '我的任务 · 总管 | 智汇 AI',
  description: '当前账号发起过的全部任务运行，不按对话或入口裁剪。',
  robots: { index: false, follow: false },
}

/**
 * 旧地址兼容（2026-12-13 收敛）：以前这里是整页 embedded 控制台，
 * 和 `/master?view=tasks` 渲染的是同一份面板、只换外壳（有侧栏 / 无侧栏）。
 * 现在统一回到驾驶舱 + 任务抽屉，老链接和书签继续能用。
 */
export default function Page() {
  return <MasterCockpit initialView="tasks" />
}
