// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { ONBOARDING_DEMO_PROMPT, ONBOARDING_DEMO_TITLE } from '@ihui/shared/master'
import { MasterButton } from './master-button'

/**
 * 总管对话的空态引导（2026-12-10 O76 第三十七刀），从 MasterChatPanel 原样抽出。
 *
 * 只写"直接跟我说"等于把冷启动成本全丢给用户，所以给几句能被照抄的开口。
 * 每句都要真能落地：**第一句是派活的试水** —— 此前五句全是「查清单 / 建智能体 /
 * 查账 / 复盘」，没有一句会让总管真的把活交出去，用户也就看不到这个面板最核心的能力。
 * 派活那句刻意选了一个能秒回的小任务（数包），第一次点就有结果，才敢点第二次。
 *
 * 2026-12-15：按钮上挂的是一整句 20+ 字的提示词，380px 宽的右栏里折成五行，
 * 看上去像一堵文字墙，扫读成本比读说明还高。改成分开两件事：
 * 按钮只写短标签（一行两三个，两行放下五句），点下去仍把完整那句话填进输入框。
 */
const PROMPTS: readonly { label: string; prompt: string }[] = [
  { label: ONBOARDING_DEMO_TITLE, prompt: ONBOARDING_DEMO_PROMPT },
  { label: '先派件小事试试', prompt: '派一件小事试试水：数一下项目里有多少个包，把数字报给我' },
  { label: '看看我的智能体', prompt: '看看我现在有哪些智能体' },
  { label: '建一个写手', prompt: '建一个专写小红书文案的智能体' },
  { label: '今天跑了哪些', prompt: '查一下今天跑了哪些任务' },
  { label: '复盘最近七天', prompt: '复盘一下最近七天的运行' },
  // 2026-12-18：体检 / 扩编 / 变现是 12-16/17 上线的主打能力，冷启动引导补齐，
  // 新用户第一眼就能看到「一人公司」这条主线，不必先摸进驾驶舱右栏。
  { label: '全员体检', prompt: '给全部智能体做次体检，把需要处置的先挑出来，并说清各自该怎么处理' },
  { label: '扩编一套班子', prompt: '帮我看看还缺哪些岗位，用扩编补齐一套能干活的一人公司班组' },
  {
    label: '看看变现路径',
    prompt: '盘点一下我现在的产物和智能体，帮我规划怎么变现，给出可落地的第一步',
  },
]

export interface MasterChatWelcomeProps {
  masterName: string
  onPrompt: (prompt: string) => void
}

export function MasterChatWelcome({ masterName, onPrompt }: MasterChatWelcomeProps) {
  return (
    <div className="rounded-xl border border-stroke-default bg-master-surface px-4 py-3 text-left text-body leading-6 text-master-ink-muted">
      <p>你专心做你的，有进展或需要你拿主意的事，我会回来找你。</p>
      <p className="mt-1.5">我现在叫{masterName}，你也可以给我换个名字，以后随时能改。</p>
      <div className="mt-3">
        <p className="text-size-label font-medium text-master-ink">可以这样开口</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PROMPTS.map((item) => (
            <MasterButton
              size="caption"
              key={item.prompt}
              type="button"
              onClick={() => onPrompt(item.prompt)}
              className="border-stroke-default py-1 hover:text-master-ink"
            >
              {item.label}
            </MasterButton>
          ))}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
