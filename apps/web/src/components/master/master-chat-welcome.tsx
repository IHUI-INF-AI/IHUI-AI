// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import { buildOnboardingDemoPrompt, buildOnboardingDemoTitle } from '@ihui/shared/master'
import { QuickActionButton } from '@ihui/ui-react'

import { MasterCapabilityMapCard } from './MasterCapabilityMapCard'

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
 * （「派一单」「体检」「变现」）；完整提示词放悬停提示与无障碍名称，仍一键预填。
 */
const PROMPTS = [
  { onboarding: true },
  { labelKey: 'welcomeTryLabel', promptKey: 'welcomeTryPrompt' },
  { labelKey: 'welcomeAgentsLabel', promptKey: 'welcomeAgentsPrompt' },
  { labelKey: 'welcomeWriterLabel', promptKey: 'welcomeWriterPrompt' },
  { labelKey: 'welcomeTodayLabel', promptKey: 'welcomeTodayPrompt' },
  { labelKey: 'welcomeReviewLabel', promptKey: 'welcomeReviewPrompt' },
  // 2026-12-18：体检 / 扩编 / 变现是 12-16/17 上线的主打能力，冷启动引导补齐，
  // 新用户第一眼就能看到「一人公司」这条主线，不必先摸进驾驶舱右栏。
  { labelKey: 'welcomeHealthLabel', promptKey: 'welcomeHealthPrompt' },
  { labelKey: 'welcomeExpandLabel', promptKey: 'welcomeExpandPrompt' },
  { labelKey: 'welcomeMonetizeLabel', promptKey: 'welcomeMonetizePrompt' },
] as const

interface MasterChatWelcomeProps {
  masterName: string
  onPrompt: (prompt: string) => void
}

export function MasterChatWelcome({ masterName, onPrompt }: MasterChatWelcomeProps) {
  const t = useTranslations('masterChat')
  const rootT = useTranslations()
  const onboardingTitle = buildOnboardingDemoTitle(rootT)
  const onboardingPrompt = buildOnboardingDemoPrompt(rootT)
  return (
    <div className="rounded-xl bg-master-surface px-4 py-3 text-left text-body leading-6 text-master-ink-muted">
      <p>{t('welcomeLead')}</p>
      <p className="mt-1.5">{t('welcomeName', { name: masterName })}</p>
      <div className="mt-3">
        <p className="text-size-label font-medium text-master-ink">{t('welcomeTry')}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PROMPTS.map((item) => {
            const onboarding = 'onboarding' in item
            const label = onboarding ? t('welcomeOnboardingLabel') : t(item.labelKey)
            const prompt = onboarding ? onboardingPrompt : t(item.promptKey)
            const tooltip = onboarding ? onboardingTitle : prompt
            return (
              <QuickActionButton
                key={prompt}
                data-tooltip={tooltip}
                aria-label={prompt}
                onClick={() => onPrompt(prompt)}
              >
                {label}
              </QuickActionButton>
            )
          })}
        </div>
      </div>
      <MasterCapabilityMapCard onPrompt={onPrompt} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
