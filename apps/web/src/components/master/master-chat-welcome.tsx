// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import { MasterButton } from './master-button'

/**
 * 总管对话的空态引导（2026-12-10 O76 第三十七刀），从 MasterChatPanel 原样抽出。
 * 每句都要真能落地：第一句是派活的试水，后面补齐了体检 / 扩编 / 变现主线。
 * 按钮只写短标签，点下去把完整那句话填进输入框。
 */
const PROMPT_ITEMS: readonly { labelKey: string; promptKey: string }[] = [
  { labelKey: 'demoLabel', promptKey: 'demoPrompt' },
  { labelKey: 'dispatchLabel', promptKey: 'dispatchPrompt' },
  { labelKey: 'agentsLabel', promptKey: 'agentsPrompt' },
  { labelKey: 'writerLabel', promptKey: 'writerPrompt' },
  { labelKey: 'todayLabel', promptKey: 'todayPrompt' },
  { labelKey: 'reviewLabel', promptKey: 'reviewPrompt' },
  { labelKey: 'healthLabel', promptKey: 'healthPrompt' },
  { labelKey: 'expandLabel', promptKey: 'expandPrompt' },
  { labelKey: 'monetizeLabel', promptKey: 'monetizePrompt' },
]

export interface MasterChatWelcomeProps {
  masterName: string
  onPrompt: (prompt: string) => void
}

export function MasterChatWelcome({ masterName, onPrompt }: MasterChatWelcomeProps) {
  const t = useTranslations('masterChatWelcome')
  return (
    <div className="rounded-xl bg-master-surface px-4 py-3 text-left text-body leading-6 text-master-ink-muted">
      <p>{t('intro')}</p>
      <p className="mt-1.5">{t('named', { name: masterName })}</p>
      <div className="mt-3">
        <p className="text-size-label font-medium text-master-ink">{t('tryLabel')}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PROMPT_ITEMS.map((item) => {
            const prompt = t(item.promptKey)
            return (
              <MasterButton
                size="caption"
                key={item.promptKey}
                type="button"
                onClick={() => onPrompt(prompt)}
                className="border-stroke-default py-1 hover:text-master-ink"
              >
                {t(item.labelKey)}
              </MasterButton>
            )
          })}
        </div>
      </div>
    </div>
  )
}
