// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
//

import type { Metadata } from 'next'
import { MasterRegistryConsole, type ConsoleView } from '@/components/master/MasterRegistryConsole'

export const metadata: Metadata = {
  title: '我的智能体 · 总管 | 智汇 AI',
  description: '当前账号创建的全部智能体定义；总管可调度、停用和删除。',
  robots: { index: false, follow: false },
}

/**
 * `?view=collab` 是本页的深链入口（2026-12-08）：总管对话面板上的「协作团队」按钮直接指向
 * `/master/agents?view=collab`，打开即落在团队视图。不新开独立路由 —— 独立路由要重编译整棵
 * app 树，开发机上代价过高（实测 4 分钟仍未出首屏），而本页本来就带这套页签。
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const raw = params.view
  const view = (Array.isArray(raw) ? raw[0] : raw) === 'collab' ? 'collab' : 'registry'
  return <MasterRegistryConsole embedded initialView={view as ConsoleView} />
}
