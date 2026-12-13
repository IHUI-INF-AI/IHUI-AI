// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { Metadata } from 'next'
import { MasterCockpit } from '@/components/master/MasterCockpit'

export const metadata: Metadata = {
  title: '我的智能体 · 总管 | 智汇 AI',
  description: '当前账号创建的全部智能体定义；总管可调度、停用和删除。',
  robots: { index: false, follow: false },
}

/**
 * 旧地址兼容（2026-12-13 收敛）：以前这里是一整页 embedded 控制台，
 * 和 `/master` 驾驶舱渲染的是同一份面板、只换了外壳。现在统一回驾驶舱——
 * 它的左栏本来就是智能体库，用户不用再在两个长得不一样的地方找同一份清单。
 *
 * `?view=collab` 仍按协作团队抽屉打开（全局面板和聊天卡片都在用这条深链）。
 * `?edit=<id>` 目前只落到列表，与收敛前行为一致；要直接开编辑器走卡片上的「编辑」。
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const raw = params.view
  const view = (Array.isArray(raw) ? raw[0] : raw) === 'collab' ? 'collab' : undefined
  return <MasterCockpit initialView={view} />
}
