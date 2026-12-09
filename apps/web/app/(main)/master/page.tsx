import type { Metadata } from 'next'

import { MasterCockpit } from '@/components/master/MasterCockpit'

export const metadata: Metadata = {
  title: 'AI总管 · 驾驶舱 | 智汇 AI',
  description: '一个入口调度、对话、增删、操控全部智能体：左边直接说，中间看人，右边看活。',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <MasterCockpit />
}
