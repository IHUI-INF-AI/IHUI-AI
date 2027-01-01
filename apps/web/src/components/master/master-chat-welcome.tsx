// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import { getMasterStarterPromptItems } from '@ihui/shared'
import { QuickActionButton } from '@ihui/ui-react'

import { MasterCapabilityMapCard } from './MasterCapabilityMapCard'
import { MasterStarterRoleTabs, useMasterStarterRole } from './master-starter-role'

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
 *
 * 2026-12-30：短标签此前仍有 6-8 字（「先派件小事试试」），统一收到 2-3 字
 * （「派一单」「体检」「变现」）；完整提示词放悬停提示与无障碍名称，仍一键发送。
 *
 * 2027-01-01 Y1-Q1-02：示例收敛为共享词库那三句（盯竞品 / 查卡点 / 周复盘），
 * 与驾驶舱首屏、RN/小程序共用同一份 getMasterStarterPromptItems，不再各写 9 条。
 * showStarters=false 时只留欢迎语和能力地图（/master 首屏左侧精简态）。
 */
interface MasterChatWelcomeProps {
  masterName: string
  onPrompt: (prompt: string) => void
  showStarters?: boolean
}

export function MasterChatWelcome({
  masterName,
  onPrompt,
  showStarters = true,
}: MasterChatWelcomeProps) {
  const t = useTranslations('masterChat')
  const rootT = useTranslations()
  const [starterRole, setStarterRole] = useMasterStarterRole()
  const starters = getMasterStarterPromptItems(rootT, { role: starterRole })
  return (
    <div className="rounded-xl bg-master-surface px-4 py-3 text-left text-body leading-6 text-master-ink-muted">
      <p>{t('welcomeLead')}</p>
      <p className="mt-1.5">{t('welcomeName', { name: masterName })}</p>
      {showStarters ? (
        <div className="mt-3" data-testid="master-chat-starters">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <p className="text-size-label font-medium text-master-ink">{t('welcomeTry')}</p>
            <MasterStarterRoleTabs role={starterRole} onChange={setStarterRole} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {starters.map((item) => (
              <QuickActionButton
                key={item.prompt}
                data-tooltip={item.prompt}
                aria-label={item.prompt}
                onClick={() => onPrompt(item.prompt)}
              >
                {item.label}
              </QuickActionButton>
            ))}
          </div>
        </div>
      ) : null}
      <MasterCapabilityMapCard onPrompt={onPrompt} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
